import { getCatppuccinColor, catppuccinColors, SHARED } from "./index.ts";
import { expect, test } from "vitest";

test("example test", () => {
    expect(SHARED).length.greaterThan(0);
});

test("maps user IDs to a stable Catppuccin color", () => {
    const userId = "00000000-0000-4000-8000-000000000001";
    const color = getCatppuccinColor(userId);

    expect(getCatppuccinColor(userId)).toBe(color);
    expect(catppuccinColors).toContain(color);
});
