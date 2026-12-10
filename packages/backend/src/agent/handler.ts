import { editorExtensions, pollBlockNode, pollNodeSchema } from "@kittysync/common";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { generateText, type JSONContent } from "@tiptap/core";
import { TiptapTransformer } from "@hocuspocus/transformer";
import { configuration } from "../configuration.ts";
import type { FastifyInstance } from "fastify";
import { Job, Queue, Worker } from "bullmq";
import type { Redis } from "ioredis";
import { createHash } from "crypto";
import * as Y from "yjs";

const QUEUE_NAME = "ai";

export const agentEditorExtensions = [...editorExtensions, pollNodeSchema, pollBlockNode];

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

        this.model = createOpenAICompatible({
            name: "llama-swap",
            baseURL: configuration.ai!.baseUrl,
            apiKey: configuration.ai!.apiKey,
            supportsStructuredOutputs: true,
        })(configuration.ai!.model);
    }

    // eslint-disable-next-line @typescript-eslint/require-await
    private process: (job: Job) => Promise<void> = async (job: Job) => {
        const { name, hash, snapshot } = job.data as {
            name: string;
            hash: string;
            snapshot: string;
        };

        console.log(`Processing job for document: ${name}`);
        console.log(`Hash: ${hash}`);
        console.log(`Snapshot: ${snapshot}`);
    };

    public async addJob(name: string, document: Y.Doc): Promise<void> {
        const snapshot = extractText(document);
        const hash = hashContent(snapshot);
        if (hash === (await this.app.redis.get(`agent:hash:${name}`))) return;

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

    public async close(): Promise<void> {
        await this.worker.close();
        await this.queue.close();
        await this.workerRedis.quit();
        await this.queueRedis.quit();
    }
}

const MAX_CHARS = 30_000;

export function extractText(doc: Y.Doc): string {
    const json = TiptapTransformer.fromYdoc(doc, "content") as JSONContent;
    return generateText(json, agentEditorExtensions, { blockSeparator: "\n\n" }).slice(0, MAX_CHARS);
}

export const hashContent = (text: string) => createHash("sha256").update(text).digest("hex");
