import { z } from "zod/v3";

export const POLL_UPDATE_CHANNEL = "kittysync:poll-updates";

export const pollUpdateMessageSchema = z.object({
    type: z.literal("poll-updated"),
    documentId: z.string().uuid(),
    pollId: z.string().uuid(),
    poll: z.object({
        id: z.string().uuid(),
        documentId: z.string().uuid(),
        pollQuestion: z.string(),
        options: z.array(
            z.object({
                pollId: z.string().uuid(),
                optionId: z.string(),
                optionText: z.string(),
                totalVotes: z.number(),
            }),
        ),
    }),
});
