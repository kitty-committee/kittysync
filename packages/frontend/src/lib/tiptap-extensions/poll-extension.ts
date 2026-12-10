import type { PollResult } from "../../routes/app/(authenticated)/documents/[id]/editor.svelte.js";
import { pollBlockNode, pollNodeSchema, parsePollBlock } from "@kittysync/common";
import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import { Plugin } from "@tiptap/pm/state";
import { Extension } from "@tiptap/core";
export { pollBlockNode };

type PollOptions = {
    id: string;
    label: string;
};

type PollExtensionOptions = {
    subscribeToPoll: (pollId: string, listener: (poll: PollResult) => void) => () => void;
    onVote: (pollId: string, optionId: string) => Promise<void>;
};

type PollCandidate = {
    from: number;
    to: number;
    question: string;
    options: string[];
};

type PollInputDetectorOptions = {
    onCreatePoll: (question: string, options: string[]) => Promise<{ pollId: string; options: PollOptions[] }>;
    onDeletePoll: (pollId: string) => Promise<void>;
    onConversionError: (message: string) => void;
};

function findCompletedPoll(doc: ProseMirrorNode, cursorPos: number): PollCandidate | null {
    const $cursor = doc.resolve(cursorPos);

    if ($cursor.depth !== 1 || $cursor.parent.type.name !== "paragraph") return null;
    if ($cursor.parent.textContent !== ":::") return null;

    const closingFrom = $cursor.before(1);
    const blocks: Array<{ node: ProseMirrorNode; from: number; to: number }> = [];

    doc.forEach((node, from) => {
        blocks.push({ node, from, to: from + node.nodeSize });
    });

    const closingIndex = blocks.findIndex((block) => block.from === closingFrom);
    if (closingIndex < 2) return null;

    const closingBlock = blocks[closingIndex];
    if (!closingBlock) return null;

    let headerIndex = closingIndex - 1;
    const options: string[] = [];
    const lastBeforeClosing = blocks[headerIndex];

    if (!lastBeforeClosing) return null;

    if (lastBeforeClosing.node.type.name === "bulletList") {
        let validOptions = true;

        lastBeforeClosing.node.forEach((item) => {
            if (item.type.name !== "listItem" || item.childCount !== 1) {
                validOptions = false;
                return;
            }

            const paragraph = item.firstChild;
            if (!paragraph || paragraph.type.name !== "paragraph") {
                validOptions = false;
                return;
            }

            const option = paragraph.textContent.trim();
            if (!option) {
                validOptions = false;
                return;
            }

            options.push(option);
        });

        if (!validOptions) return null;
        headerIndex -= 1;
    } else {
        while (headerIndex >= 0) {
            const block = blocks[headerIndex];
            if (!block || block.node.type.name !== "paragraph") break;

            const line = block.node.textContent;
            if (!line.startsWith("- ")) break;

            const option = line.slice(2).trim();
            if (!option) return null;

            options.unshift(option);
            headerIndex -= 1;
        }
    }

    if (options.length < 2) return null;

    const headerBlock = blocks[headerIndex];
    if (!headerBlock || headerBlock.node.type.name !== "paragraph") return null;

    const header = headerBlock.node.textContent;
    const opener = ':::poll "';

    if (!header.startsWith(opener) || !header.endsWith('"')) return null;

    const question = header.slice(opener.length, -1).trim();
    if (!question || question.includes('"')) return null;

    return {
        from: headerBlock.from,
        to: closingBlock.to,
        question,
        options,
    };
}

export const pollInputDetector = Extension.create<PollInputDetectorOptions>({
    name: "pollInputDetector",

    addOptions() {
        return {
            onCreatePoll: async () => {
                throw new Error("pollInputDetector requires onCreatePoll to be configured.");
            },
            onDeletePoll: async () => {
                throw new Error("pollInputDetector requires onDeletePoll to be configured.");
            },
            onConversionError: () => {
                throw new Error("pollInputDetector requires onConversionError to be configured.");
            },
        };
    },

    addProseMirrorPlugins() {
        const { onCreatePoll, onDeletePoll, onConversionError } = this.options;
        const editor = this.editor;
        const convertPendingPoll = async (question: string, options: string[], pendingId: string) => {
            let created: Awaited<ReturnType<typeof onCreatePoll>> | undefined;

            try {
                created = await onCreatePoll(question, options);

                if (editor.isDestroyed) {
                    throw new Error("Editor was destroyed while creating the poll.");
                }

                const state = editor.state;
                const matches: Array<{ position: number; node: ProseMirrorNode }> = [];

                state.doc.descendants((node, position) => {
                    if (node.type.name === "pollBlock" && node.attrs["pendingId"] === pendingId) {
                        matches.push({ position, node });
                    }
                });

                if (matches.length !== 1) {
                    throw new Error(`Expected one pending poll block; found ${matches.length}.`);
                }

                const pending = matches[0];
                if (!pending) throw new Error("Pending poll block was not found.");

                const pollType = state.schema.nodes["poll"];
                if (!pollType) throw new Error("The poll node is not registered.");

                const livePoll = pollType.create({
                    pollId: created.pollId,
                    question,
                    options: created.options,
                });

                editor.view.dispatch(
                    state.tr.replaceWith(pending.position, pending.position + pending.node.nodeSize, livePoll),
                );
            } catch (error: unknown) {
                console.error("Failed to create or replace poll:", error);

                if (!created) {
                    onConversionError("Poll creation failed. The poll block was kept in the document.");
                    return;
                }

                try {
                    await onDeletePoll(created.pollId);
                    onConversionError("The poll couldn't be added to the document, so the unused poll was removed.");
                } catch (cleanupError: unknown) {
                    console.error("Failed to clean up the created poll:", cleanupError);
                    onConversionError("The poll was created but couldn't be added or removed. Please contact support.");
                }
            }
        };

        return [
            new Plugin({
                props: {
                    handleTextInput(view, from, to, text) {
                        if (!text.endsWith(":")) return false;

                        const tr = view.state.tr.insertText(text, from, to);
                        const candidate = findCompletedPoll(tr.doc, from + text.length);

                        if (!candidate) return false;

                        const pollBlockType = view.state.schema.nodes["pollBlock"];
                        if (!pollBlockType) {
                            throw new Error("The pollblock node is not registered.");
                        }

                        const pendingId = crypto.randomUUID();

                        tr.replaceWith(
                            candidate.from,
                            candidate.to,
                            pollBlockType.create({
                                question: candidate.question,
                                options: candidate.options,
                                pendingId,
                            }),
                        );

                        view.dispatch(tr);

                        void convertPendingPoll(candidate.question, candidate.options, pendingId);
                        return true;
                    },
                    handlePaste(view, event) {
                        const source = event.clipboardData?.getData("text/plain");
                        if (!source) return false;

                        const candidate = parsePollBlock(source);
                        if (!candidate || candidate.raw.trimEnd() !== source.trim()) return false;

                        const pollBlockType = view.state.schema.nodes["pollBlock"];
                        if (!pollBlockType) throw new Error("The pollblock node is not registered.");

                        const pendingId = crypto.randomUUID();
                        const pendingNode = pollBlockType.create({
                            question: candidate.question,
                            options: candidate.options,
                            pendingId,
                        });

                        view.dispatch(view.state.tr.replaceSelectionWith(pendingNode));
                        void convertPendingPoll(candidate.question, candidate.options, pendingId);

                        return true;
                    },
                },
            }),
        ];
    },
});

export const pollNode = pollNodeSchema.extend<PollExtensionOptions>({
    addOptions() {
        return {
            subscribeToPoll: () => {
                throw new Error("pollNode requires subscribeToPoll to be configured.");
            },
            onVote: async () => {
                throw new Error("pollNode requires onVote to be configured.");
            },
        };
    },

    addNodeView() {
        const { subscribeToPoll, onVote } = this.options;

        return ({ node }) => {
            let currentNode = node;

            const pollId = node.attrs["pollId"];
            if (typeof pollId !== "string") {
                throw new Error("Poll node has no poll ID.");
            }

            let latestPoll: PollResult | undefined;

            let selectedOptionId: string | null = null;
            let votedOptionId: string | null = null;
            let changingVote = false;
            let submittingVote = false;
            let optionLabels: HTMLLabelElement[] = [];

            const dom = document.createElement("section");
            dom.className = "poll-node-view";
            dom.dataset["type"] = "poll";
            dom.contentEditable = "false";

            const fieldset = document.createElement("fieldset");
            fieldset.className = "poll-options";
            const legend = document.createElement("legend");
            legend.className = "poll-question";
            const status = document.createElement("p");
            status.className = "poll-status";
            status.setAttribute("role", "status");
            const voteError = document.createElement("p");
            voteError.className = "poll-error";
            voteError.setAttribute("role", "alert");
            const voteButton = document.createElement("button");
            voteButton.type = "button";
            voteButton.className = "poll-vote-button";

            const changeButton = document.createElement("button");
            changeButton.type = "button";
            changeButton.className = "poll-change-button";
            changeButton.textContent = "Change vote";

            fieldset.append(legend);
            dom.append(fieldset, status, voteError, voteButton, changeButton);

            // This name groups only the radio buttons in this particular view.
            const radioGroup = `poll-options-${crypto.randomUUID()}`;

            const getOptions = () => currentNode.attrs["options"] as PollOptions[];

            const updateControls = () => {
                const options = getOptions();
                const showingVote = votedOptionId !== null && !changingVote;
                const votedOption = options.find((option) => option.id === votedOptionId);
                const totalVotes = (latestPoll?.options ?? []).reduce((total, option) => total + option.totalVotes, 0);

                fieldset.hidden = false;
                voteButton.hidden = showingVote;
                changeButton.hidden = !showingVote;
                fieldset.disabled = submittingVote || showingVote;
                voteButton.disabled = selectedOptionId === null || submittingVote;
                voteButton.textContent = submittingVote ? "Saving..." : votedOptionId === null ? "Vote" : "Save change";
                status.textContent = votedOption
                    ? `${totalVotes} ${totalVotes === 1 ? "vote" : "votes"} - Your vote: ${votedOption.label}`
                    : `${totalVotes} ${totalVotes === 1 ? "vote" : "votes"}`;

                for (const [index, label] of optionLabels.entries()) {
                    label.classList.toggle("is-selected", options[index]?.id === selectedOptionId);
                }
            };

            const renderOptions = () => {
                legend.textContent = currentNode.attrs["question"] as string;
                fieldset.replaceChildren(legend);
                optionLabels = [];

                const totalVotes = (latestPoll?.options ?? []).reduce((total, option) => total + option.totalVotes, 0);

                for (const option of getOptions()) {
                    const label = document.createElement("label");
                    label.className = "poll-option";
                    const radio = document.createElement("input");
                    radio.className = "poll-option-input";

                    radio.type = "radio";
                    radio.name = radioGroup;
                    radio.value = option.id;
                    radio.checked = selectedOptionId === option.id;
                    radio.addEventListener("change", () => {
                        if (!radio.checked) return;

                        selectedOptionId = option.id;
                        updateControls();
                    });

                    const copy = document.createElement("span");
                    copy.className = "poll-option-copy";
                    const optionName = document.createElement("span");
                    optionName.className = "poll-option-name";
                    optionName.textContent = option.label;

                    const resultOption = latestPoll?.options.find((result) => result.optionId === option.id);
                    const optionVotes = resultOption?.totalVotes ?? 0;
                    const percentage = totalVotes > 0 ? (optionVotes / totalVotes) * 100 : 0;
                    const voteCount = document.createElement("span");
                    voteCount.className = "poll-option-votes";
                    voteCount.textContent = `${optionVotes} ${optionVotes === 1 ? "vote" : "votes"}`;

                    const progress = document.createElement("span");
                    progress.className = "poll-option-progress";
                    progress.setAttribute("aria-hidden", "true");
                    const progressFill = document.createElement("span");
                    progressFill.className = "poll-option-progress-fill";
                    progressFill.style.width = `${percentage}%`;
                    progress.append(progressFill);

                    copy.append(optionName, voteCount, progress);
                    label.append(radio, copy);
                    fieldset.append(label);
                    optionLabels.push(label);
                }
            };

            voteButton.addEventListener("click", async () => {
                const optionId = selectedOptionId;
                if (optionId === null || submittingVote) return;

                submittingVote = true;
                voteError.textContent = "";
                updateControls();

                try {
                    await onVote(pollId, optionId);
                    votedOptionId = optionId;
                    changingVote = false;
                } catch (error) {
                    console.error("Vote submission failed:", error);
                    voteError.textContent = "Your vote couldn't be saved. Please try again.";
                } finally {
                    submittingVote = false;
                    updateControls();
                }
            });

            changeButton.addEventListener("click", () => {
                selectedOptionId = votedOptionId;
                changingVote = true;
                renderOptions();
                updateControls();
            });

            const unsubscribe = subscribeToPoll(pollId, (poll) => {
                latestPoll = poll;

                if (poll.myOptionId !== undefined) {
                    votedOptionId = poll.myOptionId;
                    selectedOptionId = poll.myOptionId;
                    changingVote = false;
                }

                renderOptions();
                updateControls();
            });

            renderOptions();
            updateControls();

            return {
                dom,
                destroy() {
                    unsubscribe();
                },

                update(updatedNode) {
                    if (updatedNode.type !== node.type) return false;

                    if (updatedNode.attrs["pollId"] !== currentNode.attrs["pollId"]) {
                        return false;
                    }

                    currentNode = updatedNode;
                    // Keep the remaining option validation, rendering, and return true.

                    const options = getOptions();
                    if (!options.some((option) => option.id === votedOptionId)) {
                        votedOptionId = null;
                    }
                    if (!options.some((option) => option.id === selectedOptionId)) {
                        selectedOptionId = votedOptionId;
                    }

                    renderOptions();
                    updateControls();
                    return true;
                },

                stopEvent(event) {
                    return event.target instanceof Element && dom.contains(event.target);
                },

                ignoreMutation(mutation) {
                    return mutation.type === "selection" || dom.contains(mutation.target);
                },
            };
        };
    },
});
