import { z } from "zod/v3";

export const POLL_UPDATE_CHANNEL = "kittysync:poll-updates";

export const pollUpdateMessageSchema = z.object({
    type: z.literal("poll-updated"),
    documentId: z.string().uuid(),
    pollId: z.string().uuid(),
});
