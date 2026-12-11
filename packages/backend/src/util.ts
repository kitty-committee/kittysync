import { generateText, type JSONContent } from "@tiptap/core";
import { TiptapTransformer } from "@hocuspocus/transformer";
import type { FastifyReply, FastifyRequest } from "fastify";
import { documentTextExtensions } from "@kittysync/common";
import { createHash } from "node:crypto";
import * as Y from "yjs";

/**
 * Prehandler for backend routes which enforces an authentication check. If the session token does not exist or cannot be verified, or redis is innaccessible, the response will be hijacked here and not proceed any further.
 */
export async function authenticationHook(request: FastifyRequest, reply: FastifyReply) {
    const token = request.cookies["session"];

    if (token === undefined) return reply.code(401).send();
    else {
        try {
            const user = await request.server.tokenProvider.decode(token);
            if (user === null) return reply.code(401).send();
            else request.user = user;
        } catch (error) {
            console.error(error);
            return reply.code(503).send();
        }
    }
}

export function extractText(doc: Y.Doc): string {
    const json = TiptapTransformer.fromYdoc(doc, "content") as JSONContent;
    return generateText(json, documentTextExtensions, { blockSeparator: "\n\n" });
}

export const hashContent = (text: string) => createHash("sha256").update(text).digest("hex");
