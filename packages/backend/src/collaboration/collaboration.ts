import {
    awarenessStateSchema,
    GLOBAL_PRESENCE_DOCUMENT,
    type AwarenessState,
    type UserDb,
    SOCKET_ERROR_UNBOUND_CONNECTION,
    SOCKET_ERROR_UNSUPPORTED_MESSAGE,
} from "@kittysync/common";
import { NotAuthenticated, DocumentNotFound, UpdateForbidden } from "./errors.ts";
import type { fetchPayload, storePayload } from "@hocuspocus/server";
import { Redis as HocusRedis } from "@hocuspocus/extension-redis";
import { getDocuments } from "../documents/get.handler.ts";
import { Database } from "@hocuspocus/extension-database";
import type { AgentHandler } from "../agent/handler.ts";
import { store as dbStore } from "./database/store.ts";
import { fetch as dbFetch } from "./database/fetch.ts";
import { Logger } from "@hocuspocus/extension-logger";
import { configuration } from "../configuration.ts";
import { type WebSocket } from "@fastify/websocket";
import { Hocuspocus } from "@hocuspocus/server";
import { authenticationHook } from "../util.ts";
import type { DatabaseClient } from "../app.ts";
import type { Queue } from "bullmq";
import Fastify from "fastify";
import * as z from "zod";
import * as Y from "yjs";

/** The amount of time of inactivity for AI jobs to be scheduled */
const IDLE_MS = 10_000;

// Grrrrrrr
// Had to do this to get around some annoying type problems in @hocuspocus/server
// Ideally:
// import { type ClientConnection } from "@hocuspocus/server";
// ... but my LSP was complaining that this was not en exported type.
type ClientConnection = ReturnType<Hocuspocus["handleConnection"]>;

/** Maps sockets to client connections */
const clientConnections: Map<WebSocket, ClientConnection> = new Map<WebSocket, ClientConnection>();

/** Maps documents to their idle timer */
const idleTimers = new Map<string, NodeJS.Timeout>();

export function createHocuspocus(db: DatabaseClient, agents: AgentHandler): Hocuspocus<{ user: UserDb }> {
    return new Hocuspocus<{ user: UserDb }>({
        extensions: [
            new Logger(),
            new HocusRedis(configuration.redis),
            new Database({
                fetch: (payload: fetchPayload<{ user: UserDb }>) => dbFetch(db, payload),
                store: (payload: storePayload<{ user: UserDb }>) => dbStore(db, payload),
            }),
        ],

        async onAuthenticate({ context, documentName }) {
            // This shouldn't  necessarily need to  be verified, since it should have been verified by
            // the authentication hook on the endpoint to open the websocket connection
            if (context.user === undefined) {
                throw new NotAuthenticated();
            }

            // If the document name is the global presence document, this should be handled
            // separately, since the document does not actually exist on the database
            if (documentName !== GLOBAL_PRESENCE_DOCUMENT) {
                // If this fails, a ZodError is thrown, and exposed to hocuspocus,
                // which does not proceed once an error is received.
                const docId = z.uuid().safeParse(documentName);
                if (!docId.success) throw new DocumentNotFound();
                const docs = await getDocuments(db, docId.data);
                if (docs.length === 0) {
                    throw new DocumentNotFound();
                }
            }
        },

        // This function must be async, but eslint complains there is no await!
        // eslint-disable-next-line @typescript-eslint/require-await
        async beforeHandleAwareness({ context, states, awareness, removedClients, connection }) {
            // If this state update came from a server rather than straight from a client, we can skip validation!
            // This removes the possiblity that context is undefined, since it will always be defined on client connections.
            // We can skip the validation when this update comes from a server because the originating server will have performed the
            // validation with the required client context present, so we can trust it is valid.
            if (connection === undefined) {
                return;
            }

            if (context!.user === undefined) {
                throw new NotAuthenticated();
            }

            // states contains the new states being pushed to the document's awareness by a
            // single client. Here, we verify that all of the pushed states are valid against the
            // expected schema, and replace the user value with the server-supplied context, rather
            // than trusting the client.
            for (const k of states.keys()) {
                let state: AwarenessState;
                try {
                    state = awarenessStateSchema.parse(states.get(k));
                } catch {
                    states.delete(k);
                    continue;
                }

                state.user = context!.user;
                states.set(k, state);

                // Ensure that the current user is consistent with the current state.
                // Prevents client ID's from being hijacked.
                const currentState = awareness.getStates().get(k) as AwarenessState;
                if (currentState !== undefined && currentState.user.id !== context!.user.id) {
                    states.delete(k);
                }
            }

            // Check if the update attempts to remove any clients which are not owned
            // by the current user.
            for (const id of removedClients) {
                const state = awareness.getStates().get(id) as AwarenessState;
                if (state === undefined) continue;
                if (state.user.id !== context!.user.id) {
                    throw new UpdateForbidden();
                }
            }
        },

        // eslint-disable-next-line @typescript-eslint/require-await
        async onChange({ documentName, document }) {
            // todo: don't schedule agent jobs if the change was made by an agent

            clearTimeout(idleTimers.get(documentName));
            idleTimers.set(
                documentName,
                setTimeout(() => {
                    void agents.addJob(documentName, document);
                    idleTimers.delete(documentName);
                }, IDLE_MS),
            );
        },

        // eslint-disable-next-line @typescript-eslint/require-await
        async afterUnloadDocument({ documentName }) {
            idleTimers.delete(documentName);
        },
    });
}

/**
 * Register collaboration plugin
 * @param app Fastify instance
 */
export function register(app: Fastify.FastifyInstance) {
    app.get(
        "/api/collaboration",
        { preHandler: authenticationHook, websocket: true },
        (socket: WebSocket, req: Fastify.FastifyRequest) => {
            socket.binaryType = "arraybuffer";

            // Convert the fastify request to a vanilla request type accepted by Hocuspocus,
            // making sure to include vital information (URL, headers, cookies, etc...)
            const headers = new Headers();
            for (const [name, value] of Object.entries(req.headers)) {
                if (typeof value === "string") headers.set(name, value);
                else if (Array.isArray(value)) headers.set(name, value.join(", "));
            }

            const request = new Request(new URL(req.url, `http://${req.headers.host ?? "localhost"}`), {
                method: req.method,
                headers,
            });

            socket.onmessage = (event) => {
                const conn = clientConnections.get(event.target);

                if (conn !== undefined) {
                    if (event.data instanceof ArrayBuffer) {
                        conn.handleMessage(new Uint8Array(event.data));
                    } else {
                        event.target.close(SOCKET_ERROR_UNSUPPORTED_MESSAGE, "String messages not supported");
                    }
                } else {
                    event.target.close(SOCKET_ERROR_UNBOUND_CONNECTION, "Client connection does not exist!");
                    console.error("Client websocket connection could not be linked to a hocuspocus connection!");
                }
            };

            socket.onclose = (event) => {
                const conn = clientConnections.get(event.target);

                if (conn !== undefined) {
                    conn.handleClose(event);
                    clientConnections.delete(event.target);
                } else {
                    event.target.close(SOCKET_ERROR_UNBOUND_CONNECTION, "Client connection does not exist!");
                    console.error("Client websocket connection could not be linked to a hocuspocus connection!");
                }
            };

            socket.on("pong", () => {
                const conn = clientConnections.get(socket);

                if (conn !== undefined) {
                    conn.touch();
                } else {
                    socket.close(SOCKET_ERROR_UNBOUND_CONNECTION, "Client connection does not exist!");
                    console.error("Client websocket connection could not be linked to a hocuspocus connection!");
                }
            });

            // Pass the raw request to hocuspocus to handle

            const clientConnection: ClientConnection = app.hocuspocus.handleConnection(socket, request, {
                user: req.user!,
            });

            clientConnections.set(socket, clientConnection);

            return;
        },
    );
}
