import { mergeAttributes, Node } from "@tiptap/core";

type PollOption = {
    id: string;
    label: string;
};

type ParsedPollBlock = {
    raw: string;
    question: string;
    options: string[];
};

function formatPollText(question: unknown, options: string[]): string {
    const lines = [
        ...(typeof question === "string" && question.length > 0 ? [question] : []),
        ...options.map((option) => `- ${option}`),
    ];
    return lines.join("\n");
}

export const pollNodeSchema = Node.create({
    name: "poll",
    group: "block",
    atom: true,

    addAttributes() {
        return {
            pollId: {
                default: null,
                parseHTML: (element) => element.getAttribute("data-poll-id"),
                renderHTML: (attributes) => {
                    const pollId = attributes["pollId"] as unknown;
                    return { "data-poll-id": typeof pollId === "string" ? pollId : null };
                },
            },
            question: {
                default: "",
                parseHTML: (element) => element.getAttribute("data-question"),
                renderHTML: (attributes) => {
                    const question = attributes["question"] as unknown;
                    return { "data-question": typeof question === "string" ? question : "" };
                },
            },
            options: {
                default: [],
                parseHTML: (element) => JSON.parse(element.getAttribute("data-options") ?? "[]") as PollOption[],
                renderHTML: (attributes) => {
                    const options = attributes["options"] as unknown;
                    return { "data-options": JSON.stringify(Array.isArray(options) ? options : []) };
                },
            },
        };
    },

    parseHTML() {
        return [
            {
                tag: 'section[data-type="poll"]',
            },
        ];
    },

    renderText({ node }) {
        const options: string[] = Array.isArray(node.attrs["options"])
            ? node.attrs["options"].flatMap((option: unknown) =>
                  typeof option === "object" && option !== null && "label" in option && typeof option.label === "string"
                      ? [option.label]
                      : [],
              )
            : [];
        return formatPollText(node.attrs["question"], options);
    },

    // eslint-disable-next-line @typescript-eslint/naming-convention
    renderHTML({ node, HTMLAttributes }) {
        const options = node.attrs["options"] as PollOption[];

        return [
            "section",
            mergeAttributes(HTMLAttributes, { "data-type": "poll" }),
            ["p", {}, node.attrs["question"]],
            ["ul", {}, ...options.map((option) => ["li", {}, option.label])],
        ];
    },
});

function readLine(source: string, start: number) {
    const newlineIndex = source.indexOf("\n", start);
    const end = newlineIndex === -1 ? source.length : newlineIndex;
    const textEnd = end > start && source.charCodeAt(end - 1) === 13 ? end - 1 : end;

    return {
        text: source.slice(start, textEnd),
        next: newlineIndex === -1 ? source.length : newlineIndex + 1,
        hasNewline: newlineIndex !== -1,
    };
}

export function parsePollBlock(source: string): ParsedPollBlock | null {
    const header = readLine(source, 0);
    const opener = ':::poll "';

    if (!header.hasNewline || !header.text.startsWith(opener) || !header.text.endsWith('"')) return null;

    const question = header.text.slice(opener.length, -1).trim();
    if (!question || question.includes('"')) return null;

    const options: string[] = [];
    let cursor = header.next;

    while (cursor < source.length) {
        const line = readLine(source, cursor);

        if (line.text === ":::") {
            if (options.length < 2) return null;
            return { raw: source.slice(0, line.next), question, options };
        }

        if (!line.text.trim()) {
            if (!line.hasNewline) return null;
            cursor = line.next;
            continue;
        }

        if (!line.text.startsWith("- ")) return null;

        const option = line.text.slice(2).trim();
        if (!option || !line.hasNewline) return null;

        options.push(option);
        cursor = line.next;
    }

    return null;
}

function isPollOptionList(value: unknown): value is string[] {
    return (
        Array.isArray(value) &&
        value.length >= 2 &&
        value.every((option: unknown) => typeof option === "string" && option.trim().length > 0)
    );
}

function parseOptionsAttribute(element: HTMLElement): string[] {
    const raw = element.getAttribute("data-options");
    if (raw === null) {
        throw new Error("Poll block is missing its options.");
    }

    let parsed: unknown;
    try {
        parsed = JSON.parse(raw);
    } catch {
        throw new Error("Poll block options are not valid JSON.");
    }

    if (!isPollOptionList(parsed)) {
        throw new Error("Poll block options must be a list of at least two non-empty strings.");
    }

    return parsed;
}

export const pollBlockNode = Node.create({
    name: "pollBlock",
    group: "block",
    atom: true,
    markdownTokenName: "pollBlock",
    markdownTokenizer: {
        name: "pollBlock",
        level: "block",
        start: ":::poll",
        tokenize(src) {
            const candidate = parsePollBlock(src);
            if (!candidate) return undefined;

            return {
                type: "pollBlock",
                ...candidate,
            };
        },
    },

    addAttributes() {
        return {
            question: {
                default: "",
                parseHTML: (element) => element.getAttribute("data-question"),
                renderHTML: (attributes) => {
                    const question = attributes["question"] as unknown;
                    return { "data-question": typeof question === "string" ? question : "" };
                },
            },
            options: {
                default: [],
                parseHTML: parseOptionsAttribute,
                renderHTML: (attributes) => {
                    const options = attributes["options"] as unknown;
                    return {
                        "data-options": JSON.stringify(
                            Array.isArray(options)
                                ? options.filter((option: unknown) => typeof option === "string")
                                : [],
                        ),
                    };
                },
            },
            pendingId: {
                default: null,
                rendered: false,
            },
        };
    },

    parseHTML() {
        return [
            {
                tag: 'section[data-type="poll-block"]',
                getAttrs: (element) => {
                    const rawOptions = element.getAttribute("data-options");
                    if (rawOptions === null) return false;

                    try {
                        return isPollOptionList(JSON.parse(rawOptions)) ? {} : false;
                    } catch {
                        return false;
                    }
                },
            },
        ];
    },

    parseMarkdown(token) {
        const question: unknown = token["question"];
        const options: unknown = token["options"];

        if (
            typeof question !== "string" ||
            !Array.isArray(options) ||
            !options.every((option): option is string => typeof option === "string")
        ) {
            throw new Error("Invalid pollBlock Markdown token.");
        }

        return {
            type: "pollBlock",
            attrs: { question, options },
        };
    },

    renderText({ node }) {
        const options: string[] = Array.isArray(node.attrs["options"])
            ? node.attrs["options"].filter((option: unknown): option is string => typeof option === "string")
            : [];
        return formatPollText(node.attrs["question"], options);
    },

    // eslint-disable-next-line @typescript-eslint/naming-convention
    renderHTML({ node, HTMLAttributes }) {
        const options = node.attrs["options"] as string[];

        return [
            "section",
            mergeAttributes(HTMLAttributes, { "data-type": "poll-block" }),
            ["p", {}, node.attrs["question"]],
            ["ul", {}, ...options.map((option) => ["li", {}, option])],
        ];
    },
});
