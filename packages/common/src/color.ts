export const catppuccinColors = [
    "rosewater",
    "flamingo",
    "pink",
    "mauve",
    "red",
    "maroon",
    "peach",
    "yellow",
    "green",
    "teal",
    "sky",
    "sapphire",
    "blue",
    "lavender",
] as const;

export function getCatppuccinColor(userId: string): (typeof catppuccinColors)[number] {
    let hash = 2166136261;
    for (const character of userId) hash = Math.imul(hash ^ character.charCodeAt(0), 16777619);
    return catppuccinColors[(hash >>> 0) % catppuccinColors.length];
}
