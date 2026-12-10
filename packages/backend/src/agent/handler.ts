import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { getDocuments } from "../documents/get.handler.ts";
import { type AwarenessState } from "@kittysync/common";
import { extractText, hashContent } from "../util.ts";
import { configuration } from "../configuration.ts";
import type { FastifyInstance } from "fastify";
import { generateText, stepCountIs } from "ai";
import { Job, Queue, Worker } from "bullmq";
import type { Redis } from "ioredis";
import { sql } from "drizzle-orm";
import * as z from "zod";
import * as Y from "yjs";

const QUEUE_NAME = "ai";

const LINKER_SYSTEM_PROMPT = `You are a workspace linker. You find short phrases in a document that refer to
something covered in another document in the workspace, and you link each phrase
to that document.

WHAT TO LINK
- Link the words that NAME the thing being referred to, not the claim being made.
- The quote must be SHORT: 2 to 8 words, never a full sentence.
- Good references: "last week's architecture meeting", "the Redis ADR",
  "our incident postmortem", "the onboarding guide".

EXAMPLE
Sentence: "As we agreed in last week's architecture meeting, we will move session storage to Redis."
- Quote: "last week's architecture meeting"   (correct: names the thing referred to)
- Wrong: the whole sentence
- Wrong: "we will move session storage to Redis"   (that is the claim, not a reference)

WORKFLOW
1. Read the document and note phrases that point to other documents, meetings, decisions or projects.
2. Call searchDocuments once per reference, using that phrase's keywords.
3. Link only if a result clearly matches: the title and snippet must show it is the thing referred to.
   If nothing clearly matches, do not link that phrase.
4. Make all addLink calls together in one step.

RULES
- Zero links is a correct and common outcome. Do not link to reach a number.
- Never link a phrase that is already a link.
- Never link generic terms ("the team", "the system", "performance") or common technical words.
- quote must be copied exactly from the document, and context must be the full sentence containing it.
- Do not search again for topics you have already searched.
- When no clear references remain, stop. Do not output summaries or explanations.`;

export const AGENT_AUDIT_DELAY = 60_000; // 1 minute

export const AGENT_CONTEXT = {
    user: {
        id: "cd11e2b0-7367-4694-97ea-e5f2ba77cdc3",
        color: "#FF5733",
        name: "AI Linker",
    },
} satisfies AwarenessState;

const searchDocumentsSchema = z.object({ keywords: z.array(z.string()) });

const addLinkSchema = z.object({
    documentId: z.uuid(),
    context: z.string(),
    quote: z.string(),
});

export class AgentHandler {
    public readonly model: ReturnType<ReturnType<typeof createOpenAICompatible>>;
    private worker: Worker;
    private queue: Queue;
    private queueRedis: Redis;
    private workerRedis: Redis;

    public constructor(private readonly app: FastifyInstance) {
        this.queueRedis = this.app.redis.duplicate();
        this.workerRedis = this.app.redis.duplicate();
        this.queue = new Queue(QUEUE_NAME, { connection: this.queueRedis });
        this.worker = new Worker(QUEUE_NAME, this.process, { connection: this.workerRedis });
        void this.queue.setGlobalConcurrency(2);
        this.worker.on("failed", (job, err) => {
            console.error(`Job ${job?.id} failed with error: ${err.message}`);
        });

        this.model = createOpenAICompatible({
            name: "llama-swap",
            baseURL: configuration.ai!.baseUrl,
            apiKey: configuration.ai!.apiKey,
            supportsStructuredOutputs: true,
        })(configuration.ai!.model);
    }

    private process: (job: Job) => Promise<void> = async (job: Job) => {
        const { name, snapshot } = job.data as {
            name: string;
            snapshot: string;
        };

        await generateText({
            model: this.model,
            system: LINKER_SYSTEM_PROMPT,
            prompt: `<document>${snapshot}</document>`,
            maxOutputTokens: 4000,
            maxRetries: 0,
            timeout: { totalMs: 90_000 },
            temperature: 0.2,
            stopWhen: stepCountIs(10),
            tools: {
                searchDocuments: {
                    description:
                        "Search for documents in the workspace using keywords. " +
                        "This will return a list of documents with their ID, title, and a snippet of the content that matches the keywords.",
                    inputSchema: searchDocumentsSchema,
                    execute: async ({ keywords }: z.infer<typeof searchDocumentsSchema>) => {
                        const results = await this.search(keywords, name);
                        return results.map((r) => ({
                            id: r.id,
                            title: r.title,
                            snippet: r.snippet,
                        }));
                    },
                },
                addLink: {
                    description:
                        "Link a short phrase (2-8 words) to another document. " +
                        "Provide the document ID of the linked (destination) document. " +
                        "Provide the quote in the current document that should be linked to the destination document. " +
                        "Provide the context surrounding the quote for clarity. " +
                        "Both the quote and context must be an exact match to a portion of the current document.",
                    inputSchema: addLinkSchema,
                    execute: async ({ documentId, context, quote }: z.infer<typeof addLinkSchema>) => {
                        if (quote.trim().split(/\s+/).length > 8)
                            return {
                                success: false,
                                message: "Quote too long. Use at most 8 words that name the thing referred to.",
                            };

                        const rows = await getDocuments(this.app.db, documentId);
                        if (rows.length === 0) return { success: false, message: "Destination document not found." };

                        const applied = await this.addLink(name, context, quote, `/app/documents/${documentId}`);
                        if (!applied)
                            return {
                                success: false,
                                message: "No unique match found for the quote and/or context in the current document.",
                            };
                        return { success: true, message: "Link added successfully." };
                    },
                },
            },
        });
    };

    public async addJob(name: string, document: Y.Doc): Promise<void> {
        const snapshot = extractText(document).slice(0, 200_000);
        if (snapshot.trim().length === 0) return;
        const hash = hashContent(snapshot);

        await this.queue.add(
            "audit",
            { name, hash, snapshot },
            {
                attempts: 3,
                deduplication: { id: name },
                backoff: { type: "exponential", delay: 5000 },
            },
        );
    }

    private async addLink(name: string, context: string, quote: string, href: string): Promise<boolean> {
        const connection = await this.app.hocuspocus.openDirectConnection(name, AGENT_CONTEXT);
        let applied = false;

        try {
            await connection.transact((doc) => {
                const walker = doc.getXmlFragment("content").createTreeWalker(() => true);

                // Collect all unlinked quote positions
                const candidates: { text: Y.XmlText; index: number }[] = [];

                for (const node of walker) {
                    if (!(node instanceof Y.XmlText)) continue;
                    if ((node.parent as Y.XmlElement | null)?.nodeName === "codeBlock") continue;

                    const { plain } = flatten(node);
                    const from = plain.indexOf(context);
                    if (from === -1) continue;

                    candidates.push({ text: node, index: from + context.indexOf(quote) });
                }

                // If there's exactly one candidate, apply the link
                if (candidates.length === 1) {
                    candidates[0].text.format(candidates[0].index, quote.length, { link: { href } });
                    applied = true;
                }
            });
        } finally {
            await connection.disconnect();
        }

        return applied;
    }

    private async search(keywords: string[], exclude: string) {
        const keywordsStr = keywords
            .map((k) => k.replace(/[^a-zA-Z0-9 ]/g, "").trim())
            .filter(Boolean)
            .join(" or ");

        const result = await this.app.db.execute(sql`
            SELECT id, title,
                ts_rank(tsv, q) AS rank,
                ts_headline('english', body, q, 'MaxFragments=1, MaxWords=30') AS snippet
            FROM documents,
                websearch_to_tsquery('english', ${keywordsStr}) q
            WHERE tsv @@ q
            AND id <> ${exclude}
            ORDER BY rank DESC
            LIMIT 6
        `);

        return result.rows as { id: string; title: string; rank: number; snippet: string }[];
    }

    public async close(): Promise<void> {
        await this.worker.close();
        await this.queue.close();
        await this.workerRedis.quit();
        await this.queueRedis.quit();
    }
}

function flatten(text: Y.XmlText) {
    let plain = "";
    for (const op of text.toDelta() as { insert: unknown; attributes?: Record<string, unknown> }[]) {
        const s = typeof op.insert === "string" ? op.insert : "\uFFFC";
        plain += s;
    }

    return { plain };
}
