import { type FastifyInstance, type FastifyReply, type FastifyRequest } from "fastify";
import { pollTable, pollOptionTable, pollVoteTable } from "../db/schema.ts";
import { and, asc, count, eq, inArray } from "drizzle-orm";
import { z } from "zod/v3";
import "dotenv/config";

type PollLookup = { by: "document"; id: string } | { by: "poll"; id: string };
type PollPage = { limit: number; offset: number };

// Document poll listings default to 20 results and cap requests at 100.
export const POLL_DEFAULT_PAGE_SIZE = 20;
export const POLL_MAX_PAGE_SIZE = 100;

const pollPageSchema = z.object({
    limit: z.coerce.number().int().min(1).max(POLL_MAX_PAGE_SIZE).default(POLL_DEFAULT_PAGE_SIZE),
    offset: z.coerce.number().int().min(0).max(Number.MAX_SAFE_INTEGER).default(0),
});

export async function getPolls(
    db: FastifyInstance["db"],
    lookup: PollLookup,
    page: PollPage = { limit: POLL_DEFAULT_PAGE_SIZE, offset: 0 },
) {
    const condition = lookup.by === "document" ? eq(pollTable.documentId, lookup.id) : eq(pollTable.id, lookup.id);

    const polls = await db
        .select()
        .from(pollTable)
        .where(condition)
        .orderBy(asc(pollTable.id))
        .limit(page.limit)
        .offset(page.offset);

    if (polls.length === 0) {
        return [];
    }

    const pollIds = polls.map((poll) => poll.id);

    const [options, voteCounts] = await Promise.all([
        db.select().from(pollOptionTable).where(inArray(pollOptionTable.pollId, pollIds)),
        db
            .select({
                pollId: pollVoteTable.pollId,
                optionId: pollVoteTable.optionId,
                totalVotes: count(),
            })
            .from(pollVoteTable)
            .where(inArray(pollVoteTable.pollId, pollIds))
            .groupBy(pollVoteTable.pollId, pollVoteTable.optionId),
    ]);

    return polls.map((poll) => ({
        ...poll,
        options: options
            .filter((option) => option.pollId === poll.id)
            .map((option) => ({
                ...option,
                totalVotes:
                    voteCounts.find((votes) => votes.pollId === poll.id && votes.optionId === option.optionId)
                        ?.totalVotes ?? 0,
            })),
    }));
}

export async function getPollHandler(
    request: FastifyRequest<{
        Params: { id?: string; documentId?: string };
        Querystring: { limit?: string; offset?: string };
    }>,
    reply: FastifyReply,
) {
    const { id, documentId } = request.params;

    if (!request.user) {
        reply.code(401).send({ error: "Unauthorized" });
        return;
    }

    if (id === undefined && documentId === undefined) {
        reply.code(400).send({ error: "Provide a poll ID or document ID." });
        return;
    }

    if (id !== undefined && documentId !== undefined) {
        reply.code(400).send({ error: "Provide either a poll ID or document ID, not both." });
        return;
    }

    const requestedId = id ?? documentId!;
    if (!z.string().uuid().safeParse(requestedId).success) {
        reply.code(400).send({ error: "ID must be a valid UUID." });
        return;
    }

    let page = { limit: 1, offset: 0 };
    if (id === undefined) {
        const parsedPage = pollPageSchema.safeParse(request.query);
        if (!parsedPage.success) {
            reply.code(400).send({ error: "Invalid pagination parameters.", issues: parsedPage.error.issues });
            return;
        }
        page = parsedPage.data;
    }

    try {
        const lookup: PollLookup = id !== undefined ? { by: "poll", id } : { by: "document", id: requestedId };

        const polls = await getPolls(request.server.db, lookup, page);

        if (id !== undefined && polls.length === 0) {
            reply.code(404).send({ error: "Poll not found." });
            return;
        }
        const userVotes =
            polls.length === 0
                ? []
                : await request.server.db
                      .select({
                          pollId: pollVoteTable.pollId,
                          optionId: pollVoteTable.optionId,
                      })
                      .from(pollVoteTable)
                      .where(
                          and(
                              eq(pollVoteTable.userId, request.user.id),
                              inArray(
                                  pollVoteTable.pollId,
                                  polls.map((poll) => poll.id),
                              ),
                          ),
                      );

        const pollsWithMyVote = polls.map((poll) => ({
            ...poll,
            myOptionId: userVotes.find((vote) => vote.pollId === poll.id)?.optionId ?? null,
        }));
        reply.code(200).send(pollsWithMyVote);
    } catch (error) {
        console.error("Error fetching polls:", error);
        reply.code(500).send({ error: "Internal Server Error" });
    }
}
