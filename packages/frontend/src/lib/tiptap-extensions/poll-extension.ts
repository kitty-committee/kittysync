import type { PollResult } from "../../routes/app/(authenticated)/documents/[id]/editor.svelte.js";
import { mergeAttributes, Node } from "@tiptap/core";

type PollOptions = {
    id: string;
    label: string;
};

type PollExtensionOptions = {
    subscribeToPoll: (pollId: string, listener: (poll: PollResult) => void) => () => void;
    onVote: (pollId: string, optionId: string) => Promise<void>;
};

export const pollNode = Node.create<PollExtensionOptions>({
    name: "poll",
    group: "block",
    atom: true,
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

    addAttributes() {
        return {
            pollId: {
                default: null,
                parseHTML: (element) => element.getAttribute("data-poll-id"),
                renderHTML: (attributes) => {
                    return {
                        "data-poll-id": attributes["pollId"],
                    };
                },
            },
            question: {
                default: "",
                parseHTML: (element) => element.getAttribute("data-question"),
                renderHTML: (attributes) => {
                    return {
                        "data-question": attributes["question"],
                    };
                },
            },
            options: {
                default: [],
                parseHTML: (element) => JSON.parse(element.getAttribute("data-options") ?? "[]") as PollOptions[],
                renderHTML: (attributes) => {
                    return {
                        "data-options": JSON.stringify(attributes["options"]),
                    };
                },
            },
        };
    },

    //review this, it's mostly ai generated, and id like a sane person to look it over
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

            const dom = document.createElement("section");
            dom.className = "poll-node-view";
            dom.dataset["type"] = "poll";
            dom.contentEditable = "false";

            const fieldset = document.createElement("fieldset");
            const legend = document.createElement("legend");
            const status = document.createElement("p");
            status.setAttribute("role", "status");
            const voteError = document.createElement("p");
            voteError.setAttribute("role", "alert");
            const voteButton = document.createElement("button");
            voteButton.type = "button";

            const changeButton = document.createElement("button");
            changeButton.type = "button";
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

                fieldset.hidden = false;
                voteButton.hidden = showingVote;
                changeButton.hidden = !showingVote;
                fieldset.disabled = submittingVote || showingVote;
                voteButton.disabled = selectedOptionId === null || submittingVote;
                voteButton.textContent = submittingVote ? "Saving..." : votedOptionId === null ? "Vote" : "Save change";
                status.textContent = showingVote && votedOption ? `Your vote: ${votedOption.label}` : "";
            };

            const renderOptions = () => {
                legend.textContent = currentNode.attrs["question"] as string;
                fieldset.replaceChildren(legend);

                for (const option of getOptions()) {
                    const label = document.createElement("label");
                    const radio = document.createElement("input");

                    radio.type = "radio";
                    radio.name = radioGroup;
                    radio.value = option.id;
                    radio.checked = selectedOptionId === option.id;
                    radio.addEventListener("change", () => {
                        if (!radio.checked) return;

                        selectedOptionId = option.id;
                        updateControls();
                    });

                    const resultOption = latestPoll?.options.find((result) => result.optionId === option.id);
                    const totalVotes = resultOption?.totalVotes ?? 0;
                    label.append(radio, document.createTextNode(`${option.label} (${totalVotes})`));
                    fieldset.append(label);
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

    parseHTML() {
        return [
            {
                tag: 'section[data-type="poll"]',
            },
        ];
    },

    // eslint-disable-next-line @typescript-eslint/naming-convention
    renderHTML({ node, HTMLAttributes }) {
        const options = node.attrs["options"] as PollOptions[];

        return [
            "section",
            mergeAttributes(HTMLAttributes, { "data-type": "poll" }),
            ["p", {}, node.attrs["question"]],
            ["ul", {}, ...options.map((option) => ["li", {}, option.label])],
        ];
    },
});
