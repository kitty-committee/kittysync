import type { Redis } from "ioredis";
import { Worker } from "bullmq";

export function createWorker(connection: Redis): Worker {
    return new Worker("kittysync-ai", async (_job) => {}, { connection });
}
