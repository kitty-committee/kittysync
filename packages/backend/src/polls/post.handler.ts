import { type FastifyReply, type FastifyRequest } from "fastify";
import { pollOptionTable, pollTable } from "../db/schema.ts";
import { db } from "../app.ts";
import "dotenv/config";


export async function insertPoll(documentId: string, pollQuestion: string, pollOptions: string[], createdBy: string) {
    return db.transaction(async (tx) => {
        const [poll] = await tx.insert(pollTable).values({ documentId, pollQuestion, createdBy }).returning();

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
    const { documentId, pollQuestion, pollOptions } = request.body as {
        documentId: string;
        pollQuestion: string;
        pollOptions: string[];
    };

    if (!request.user) {
        reply.code(401).send({ error: "Unauthorized" });
        return;
    }

    try {
        const { poll, options } = await insertPoll(documentId, pollQuestion, pollOptions, request.user.id);
        reply.code(201).send({ poll, options });
    } catch (error) {
        console.error("Error inserting poll:", error);
        reply.code(500).send({ error: "Internal Server Error" });
    }
}
