import {
    awarenessStateSchema,
    GLOBAL_PRESENCE_DOCUMENT,
    pollUpdateMessageSchema,
    type AwarenessState,
    type UserDb,
} from "@kittysync/common";
import { NotAuthenticated, DocumentNotFound, UpdateForbidden } from "./collaboration/errors.ts";
import { register as registerDocuments } from "./documents/documents.routes.ts";
import { register as registerHocus } from "./collaboration/collaboration.ts";
import { store as dbStore } from "./collaboration/database/store.ts";
import { fetch as dbFetch } from "./collaboration/database/fetch.ts";
import { register as registerPolls } from "./polls/polls.routes.ts";
import { Redis as HocusRedis } from "@hocuspocus/extension-redis";
import { register as registerAuth } from "./auth/auth.routes.ts";
import { POLL_UPDATE_CHANNEL } from "./polls/poll-updates.ts";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Database } from "@hocuspocus/extension-database";
import { getDocuments } from "./documents/get.handler.ts";
import { Logger } from "@hocuspocus/extension-logger";
import { drizzle } from "drizzle-orm/node-postgres";
import { configuration } from "./configuration.ts";
import { Hocuspocus } from "@hocuspocus/server";
import staticFastify from "@fastify/static";
import fastifyCookie from "@fastify/cookie";
import websocket from "@fastify/websocket";
import { fileURLToPath } from "node:url";
import { Redis } from "ioredis";
import Fastify from "fastify";
import { Pool } from "pg";
import * as z from "zod";

const pool = new Pool(configuration.database);
export const db = drizzle({ client: pool });

/** Creates a Redis client instance */
export function createRedis() {
    return new Redis(6379, configuration.redisHost);
}

/** The global redis client, not to be used with subscriptions */
export const redis = createRedis();

declare module "fastify" {
    interface FastifyRequest {
        user: UserDb | null;
    }
}

/** Creates an instance of the KittySync backend application */
export async function createApp() {
    await migrate(db, { migrationsFolder: fileURLToPath(new URL("../drizzle", import.meta.url)) });

    const app = Fastify({
        logger: true,
    });

    const hocuspocus = new Hocuspocus<{ user: UserDb }>({
        extensions: [
            new Logger(),
            new HocusRedis({
                host: configuration.redisHost,
                port: 6379,
            }),
            new Database({
                fetch: dbFetch,
                store: dbStore,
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
                const docs = await getDocuments(docId.data);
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
    });
    const pollUpdatesSubscriber = createRedis();

    pollUpdatesSubscriber.on("message", (channel, rawMessage) => {
        if (channel !== POLL_UPDATE_CHANNEL) return;

        let message: unknown;
        try {
            message = JSON.parse(rawMessage);
        } catch (error) {
            app.log.error({ err: error }, "Could not parse poll update message");
            return;
        }

        const parsed = pollUpdateMessageSchema.safeParse(message);
        if (!parsed.success) {
            app.log.error({ issues: parsed.error.issues }, "Ignoring invalid poll update message");
            return;
        }

        const document = hocuspocus.documents.get(parsed.data.documentId);

        document?.broadcastStateless(
            JSON.stringify({
                type: parsed.data.type,
                documentId: parsed.data.documentId,
                pollId: parsed.data.pollId,
                poll: parsed.data.poll,
            }),
        );
    });

    await pollUpdatesSubscriber.subscribe(POLL_UPDATE_CHANNEL);

    await app.register(fastifyCookie);
    await app.register(websocket);

    await app.register(staticFastify, {
        root: fileURLToPath(new URL("../public", import.meta.url)),
        index: "index.html",
    });

    app.setNotFoundHandler((request, reply) => {
        if (request.url.startsWith("/api")) return reply.code(404).send();
        return reply.type("text/html").sendFile("404.html");
    });

    // decorate fastify
    app.decorateRequest("user", null);

    // Register auth routes
    await app.register(registerAuth);
    await app.register(registerDocuments);
    await app.register(registerPolls);
    await app.register(registerHocus, { hocuspocus });

    app.addHook("onClose", async () => {
        hocuspocus.closeConnections();
        hocuspocus.flushPendingStores();
        await pollUpdatesSubscriber.quit();
    });

    // return the app instance
    return app;
}
