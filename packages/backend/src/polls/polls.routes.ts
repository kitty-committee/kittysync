import { deletePollHandler } from "./delete.handler.ts";
import { votePollHandler } from "./vote.handler.ts";
import { postPollHandler } from "./post.handler.ts";
import { getPollHandler } from "./get.handlers.ts";
import { authenticationHook } from "../util.ts";
import Fastify from "fastify";

function routes(app: Fastify.FastifyInstance) {
    app.get<{
        Params: { id?: string; documentId?: string };
        Querystring: { limit?: string; offset?: string };
    }>("/polls/:id?", { preHandler: authenticationHook }, getPollHandler);
    app.get<{
        Params: { id?: string; documentId?: string };
        Querystring: { limit?: string; offset?: string };
    }>("/documents/:documentId/polls", { preHandler: authenticationHook }, getPollHandler);

    app.post("/polls", { preHandler: authenticationHook }, postPollHandler);
    app.put<{ Params: { pollId: string }; Body: { optionId: string } }>(
        "/polls/:pollId/vote",
        { preHandler: authenticationHook },
        votePollHandler,
    );
    app.delete<{ Params: { pollId: string } }>("/polls/:pollId", { preHandler: authenticationHook }, deletePollHandler);
}

export function register(app: Fastify.FastifyInstance) {
    app.register(routes, { prefix: "/api" });
}
