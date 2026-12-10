import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { pollOptionTable, pollTable, pollVoteTable } from "../db/schema.ts";
import { POLL_UPDATE_CHANNEL } from "./poll-updates.ts";
import { getPolls } from "./get.handlers.ts";
import { and, eq } from "drizzle-orm";
import { z } from "zod/v3";

const paramsSchema = z.object({
    pollId: z.string().uuid(),
});

const bodySchema = z.object({
    optionId: z.string().min(1).max(255),
});

type VoteRequest = FastifyRequest<{
    Params: { pollId: string };
    Body: { optionId: string };
}>;

export async function votePoll(db: FastifyInstance["db"], pollId: string, optionId: string, userId: string) {
    const [vote] = await db
        .insert(pollVoteTable)
        .values({ pollId, optionId, userId })
        .onConflictDoUpdate({
            target: [pollVoteTable.pollId, pollVoteTable.userId],
            set: { optionId },
        })
        .returning();

    return vote;
}

export async function votePollHandler(request: VoteRequest, reply: FastifyReply) {
    if (!request.user) {
        return reply.code(401).send({ error: "Unauthorized" });
    }

    const params = paramsSchema.safeParse(request.params);
    const body = bodySchema.safeParse(request.body);

    if (!params.success || !body.success) {
        return reply.code(400).send({ error: "Invalid poll ID or option ID." });
    }

    const { pollId } = params.data;
    const { optionId } = body.data;
    const { db, redis } = request.server;

    try {
        const [poll] = await db
            .select({ id: pollTable.id, documentId: pollTable.documentId })
            .from(pollTable)
            .where(eq(pollTable.id, pollId))
            .limit(1);

        if (!poll) {
            return reply.code(404).send({ error: "Poll not found." });
        }

        const [option] = await db
            .select({ optionId: pollOptionTable.optionId })
            .from(pollOptionTable)
            .where(and(eq(pollOptionTable.pollId, pollId), eq(pollOptionTable.optionId, optionId)))
            .limit(1);

        if (!option) {
            return reply.code(400).send({ error: "Option does not belong to this poll." });
        }

        const vote = await votePoll(db, pollId, optionId, request.user.id);
        const [updatedPoll] = await getPolls(db, { by: "poll", id: pollId });
        let realtimeUpdateSent = true;

        try {
            const subscriberCount = await redis.publish(
                POLL_UPDATE_CHANNEL,
                JSON.stringify({
                    type: "poll-updated",
                    documentId: poll.documentId,
                    pollId,
                    poll: updatedPoll,
                }),
            );

            if (subscriberCount === 0) {
                realtimeUpdateSent = false;
                request.log.error({ pollId }, "Poll vote saved, but no realtime subscribers received the update");
            }
        } catch (error) {
            realtimeUpdateSent = false;
            request.log.error({ err: error, pollId }, "Poll vote saved, but publishing the realtime update failed");
        }

        return reply.code(200).send({ vote, poll: updatedPoll, realtimeUpdateSent });
    } catch (error) {
        console.error("Error voting on poll:", error);
        return reply.code(500).send({ error: "Internal Server Error" });
    }
}
