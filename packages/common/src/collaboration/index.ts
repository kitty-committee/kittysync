import { pollBlockNode, pollNodeSchema } from "./poll-extensions.ts";

export * from "./errors.ts";
export * from "./poll-extensions.ts";

import { userDbSchema } from "../validation.ts";
import type { Extensions } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { Markdown } from "@tiptap/markdown";
import * as z from "zod";

export const YJS_SHARED_TEXT = "shared-text";
export const GLOBAL_PRESENCE_DOCUMENT = "global:presence";

export const awarenessEditorStateSchema = z.object({
    inEditMode: z.boolean(),
});

export const awarenessStateSchema = z.object({
    cursor: z.any().optional(), // handled by tiptap
    formatting: z.boolean().optional(),
    user: userDbSchema,
});

export const editorExtensions: Extensions = [StarterKit.configure({ undoRedo: false }), Markdown];
export const documentTextExtensions: Extensions = [...editorExtensions, pollNodeSchema, pollBlockNode];

export interface DocumentDb {
    id: string;
    title: string;
    authorId: string;
}

export type AwarenessState = z.infer<typeof awarenessStateSchema>;
export type AwarenessEditorState = z.infer<typeof awarenessEditorStateSchema>;
