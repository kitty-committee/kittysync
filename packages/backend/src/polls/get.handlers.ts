import { pollTable, pollOptionTable, pollVoteTable } from "../db/schema.ts";
import { type FastifyReply, type FastifyRequest } from "fastify";
import { count, eq, inArray } from "drizzle-orm";
import { db } from "../app.ts";
import { z } from "zod/v3";
import "dotenv/config";

type PollLookup = { by: "document"; id: string } | { by: "poll"; id: string };

export async function getPolls(lookup: PollLookup) {
    const condition = lookup.by === "document" ? eq(pollTable.documentId, lookup.id) : eq(pollTable.id, lookup.id);

    const polls = await db.select().from(pollTable).where(condition);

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
    request: FastifyRequest<{ Params: { id?: string; documentId?: string } }>,
    reply: FastifyReply,
) {
    const { id, documentId } = request.params;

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

    try {
        const lookup: PollLookup = id !== undefined ? { by: "poll", id } : { by: "document", id: requestedId };

        const polls = await getPolls(lookup);

        if (id !== undefined && polls.length === 0) {
            reply.code(404).send({ error: "Poll not found." });
            return;
        }

        reply.code(200).send(polls);
    } catch (error) {
        console.error("Error fetching polls:", error);
        reply.code(500).send({ error: "Internal Server Error" });
    }
}
