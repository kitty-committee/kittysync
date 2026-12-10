import { agentEditorExtensions, extractText } from "./handler.ts";
import { TiptapTransformer } from "@hocuspocus/transformer";
import { expect, test } from "vitest";

test("extracts text from poll nodes in collaborative documents", () => {
    const doc = TiptapTransformer.toYdoc(
        {
            type: "doc",
            content: [
                {
                    type: "poll",
                    attrs: { pollId: "poll-1", question: "Lunch?", options: [{ id: "1", label: "Pizza" }] },
                },
                { type: "pollBlock", attrs: { question: "Draft poll?", options: ["Yes", "No"] } },
            ],
        },
        "content",
        agentEditorExtensions,
    );

    expect(extractText(doc)).toBe("Lunch?\n- Pizza\n\nDraft poll?\n- Yes\n- No");
});
