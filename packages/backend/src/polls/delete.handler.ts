import type { FastifyReply, FastifyRequest } from "fastify";
import { pollTable } from "../db/schema.ts";
import { eq } from "drizzle-orm";
import { db } from "../app.ts";
import { z } from "zod/v3";

type DeletePollRequest = FastifyRequest<{
    Params: { pollId: string };
}>;

export async function deletePollHandler(request: DeletePollRequest, reply: FastifyReply) {
    if (!request.user) {
        return reply.code(401).send({ error: "Unauthorized" });
    }

    const params = z
        .object({
            pollId: z.string().uuid(),
        })
        .safeParse(request.params);

    if (!params.success) {
        return reply.code(400).send({ error: "Invalid poll ID." });
    }
    try {
        const [deletedPoll] = await db
            .delete(pollTable)
            .where(eq(pollTable.id, params.data.pollId))
            .returning({ id: pollTable.id });

        if (!deletedPoll) {
            return reply.code(404).send({ error: "Poll not found." });
        }

        return reply.code(204).send();
    } catch (error) {
        console.error("Error deleting poll:", error);
        return reply.code(500).send({ error: "Internal server error." });
    }
}
