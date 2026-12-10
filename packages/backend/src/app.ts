import {
    pollUpdateMessageSchema,
    type UserDb,
    type KittySyncFeatures,
} from "@kittysync/common";
import { createHocuspocus, register as registerHocus } from "./collaboration/collaboration.ts";
import { type TokenProvider, JwtTokenProvider } from "./auth/session/session-tokens.ts";
import { register as registerDocuments } from "./documents/documents.routes.ts";
import { register as registerPolls } from "./polls/polls.routes.ts";
import { register as registerAuth } from "./auth/auth.routes.ts";
import { POLL_UPDATE_CHANNEL } from "./polls/poll-updates.ts";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { formatRoutes } from "./agent/format-routes.ts";
import { drizzle } from "drizzle-orm/node-postgres";
import { chatRoutes } from "./agent/chat-routes.ts";
import { configuration } from "./configuration.ts";
import { AgentHandler } from "./agent/handler.ts";
import { Hocuspocus } from "@hocuspocus/server";
import staticFastify from "@fastify/static";
import fastifyCookie from "@fastify/cookie";
import websocket from "@fastify/websocket";
import { fileURLToPath } from "node:url";
import { Redis } from "ioredis";
import Fastify from "fastify";
import { Pool } from "pg";

export type DatabaseClient = ReturnType<typeof drizzle>;

declare module "fastify" {
    interface FastifyInstance {
        redis: Redis;
        db: DatabaseClient;
        agents: AgentHandler | null;
        tokenProvider: TokenProvider;
        hocuspocus: Hocuspocus<{ user: UserDb }>;
    }

    interface FastifyRequest {
        user: UserDb | null;
    }
}

/** Creates an instance of the KittySync backend application */
export async function createApp() {
    const app = Fastify({
        logger: true,
    });
    const pool = new Pool(configuration.database);
    const db = drizzle({ client: pool });
    await migrate(db, { migrationsFolder: fileURLToPath(new URL("../drizzle", import.meta.url)) });
    app.decorate("db", db);

    const redis = new Redis(6379, configuration.redis.host, { maxRetriesPerRequest: null });
    app.decorate("redis", redis);

    const agents = configuration.ai === null ? null : new AgentHandler(app);
    app.decorate("agents", agents);

    const hocuspocus = createHocuspocus(app);
    app.decorate("hocuspocus", hocuspocus);

    app.decorate("tokenProvider", new JwtTokenProvider());

    const pollUpdatesSubscriber = redis.duplicate();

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
    await app.register(chatRoutes);
    await app.register(formatRoutes);

    await app.register(staticFastify, {
        root: fileURLToPath(new URL("../public", import.meta.url)),
        index: "index.html",
    });

    app.setNotFoundHandler((request, reply) => {
        if (request.url.startsWith("/api")) return reply.code(404).send();
        return reply.type("text/html").sendFile("404.html");
    });

    app.decorateRequest("user", null);

    // Register auth routes
    await app.register(registerAuth);
    await app.register(registerDocuments);
    await app.register(registerPolls);
    await app.register(registerHocus);

    app.get(
        "/api/features",
        () =>
            ({
                ai: configuration.ai !== null,
            }) satisfies KittySyncFeatures,
    );

    app.addHook("onClose", async () => {
        if (agents !== null) await agents.close();
        hocuspocus.closeConnections();
        hocuspocus.flushPendingStores();
        await redis.quit();
        await pool.end();
        await pollUpdatesSubscriber.quit();
    });

    // return the app instance
    return app;
}
