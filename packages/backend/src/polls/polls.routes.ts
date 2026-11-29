import { votePollHandler } from "./vote.handler.ts";
import { postPollHandler } from "./post.handler.ts";
import { getPollHandler } from "./get.handlers.ts";
import { deletePollHandler } from "./delete.handler.ts";
import { authenticationHook } from "../util.ts";
import Fastify from "fastify";

function routes(app: Fastify.FastifyInstance) {
    app.get<{ Params: { id: string } }>("/polls/:id", { preHandler: authenticationHook }, getPollHandler);

    app.get<{ Params: { documentId: string } }>(
        "/documents/:documentId/polls",
        { preHandler: authenticationHook },
        getPollHandler,
    );

    app.post("/polls", { preHandler: authenticationHook }, postPollHandler);

    app.put<{ Params: { pollId: string }; Body: { optionId: string } }>(
        "/polls/:pollId/vote",
        { preHandler: authenticationHook },
        votePollHandler,
    );

    app.delete<{ Params: { pollId: string } }>(
        "/polls/:pollId",
        { preHandler: authenticationHook },
        deletePollHandler,
    );

}
export async function register(app: Fastify.FastifyInstance) {
    await app.register(routes, { prefix: "/api" });
}
