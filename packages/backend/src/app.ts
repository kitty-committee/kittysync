import { createHocuspocus, register as registerHocus } from "./collaboration/collaboration.ts";
import { type TokenProvider, JwtTokenProvider } from "./auth/session/session-tokens.ts";
import { register as registerDocuments } from "./documents/documents.routes.ts";
import type { KittySyncFeatures, UserDb } from "@kittysync/common";
import { register as registerAuth } from "./auth/auth.routes.ts";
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
    });

    // return the app instance
    return app;
}
