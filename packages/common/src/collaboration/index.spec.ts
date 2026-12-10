import { awarenessStateSchema } from "./index.ts";
import { expect, test } from "vitest";

test("preserves formatting in collaboration awareness state", () => {
    const state = awarenessStateSchema.parse({
        formatting: true,
        user: {
            id: "00000000-0000-4000-8000-000000000001",
            name: "test-user",
        },
    });

    expect(state.formatting).toBe(true);
});
