import { type FastifyReply, type FastifyRequest } from "fastify";
import { configuration } from "../../configuration.ts";

export function deleteSessionHandler(_request: FastifyRequest, reply: FastifyReply) {
    reply.clearCookie("session", {
        domain: configuration.appDomain,
        path: "/",
    });
    reply.code(204).send();
}
