import * as z from "zod";

export const userCredentialsSchema = z.object({
    name: z.string().trim().min(5).max(255),
    password: z.string().trim().min(5).max(255),
});

export type UserCredentials = z.infer<typeof userCredentialsSchema>;

export const userDbSchema = z.object({
    id: z.uuidv4(),
    name: z.string().trim().min(5).max(255),
    color: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
});

export type UserDb = z.infer<typeof userDbSchema>;

export const userSearchSchema = z.object({
    username: z.string().trim(),
});

export type UserSearch = z.infer<typeof userSearchSchema>;

export const pollResultSchema = z.object({
    id: z.uuidv4(),
    documentId: z.uuidv4(),
    pollQuestion: z.string(),
    myOptionId: z.string().nullable().optional(),
    options: z.array(
        z.object({
            pollId: z.uuidv4(),
            optionId: z.string(),
            optionText: z.string(),
            totalVotes: z.number(),
        }),
    ),
});

export type PollResult = z.infer<typeof pollResultSchema>;

export const pollUpdateMessageSchema = z.object({
    type: z.literal("poll-updated"),
    documentId: z.uuidv4(),
    pollId: z.uuidv4(),
    poll: pollResultSchema,
});
