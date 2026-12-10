import { type FastifyInstance, type FastifyReply, type FastifyRequest } from "fastify";
import { pollOptionTable, pollTable } from "../db/schema.ts";
import { z } from "zod/v3";
import "dotenv/config";

const postPollBodySchema = z.object({
    documentId: z.string().uuid(),
    pollQuestion: z.string().trim().min(1).max(255),
    pollOptions: z.array(z.string().trim().min(1).max(255)).min(2),
});

export async function insertPoll(
    db: FastifyInstance["db"],
    documentId: string,
    pollQuestion: string,
    pollOptions: string[],
) {
    return db.transaction(async (tx) => {
        const [poll] = await tx.insert(pollTable).values({ documentId, pollQuestion }).returning();

        const optionsToInsert = pollOptions.map((optionText, index) => ({
            pollId: poll.id,
            optionText,
            optionId: String(index + 1),
        }));

        const options = await tx.insert(pollOptionTable).values(optionsToInsert).returning();

        return { poll, options };
    });
}

export async function postPollHandler(request: FastifyRequest, reply: FastifyReply) {
    if (!request.user) {
        reply.code(401).send({ error: "Unauthorized" });
        return;
    }

    const body = postPollBodySchema.safeParse(request.body);
    if (!body.success) {
        reply.code(400).send({ error: "Invalid poll details.", issues: body.error.issues });
        return;
    }

    try {
        const { documentId, pollQuestion, pollOptions } = body.data;
        const { poll, options } = await insertPoll(request.server.db, documentId, pollQuestion, pollOptions);
        reply.header("Location", `/api/polls/${poll.id}`).code(201).send({ poll, options });
    } catch (error) {
        console.error("Error inserting poll:", error);
        reply.code(500).send({ error: "Internal Server Error" });
    }
}
