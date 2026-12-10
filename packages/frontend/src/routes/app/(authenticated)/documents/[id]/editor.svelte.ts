import * as Y from "yjs";

import {
    SOCKET_ERROR_UNBOUND_CONNECTION,
    SOCKET_ERROR_UNSUPPORTED_MESSAGE,
    awarenessStateSchema,
    pollResultSchema,
    pollUpdateMessageSchema,
    getCatppuccinColor,
    editorExtensions,
    type AwarenessState,
    type PollResult,
} from "@kittysync/common";
import {
    HocuspocusProvider,
    WebSocketStatus,
    type onStatusParameters,
    type onAuthenticationFailedParameters,
    type onDisconnectParameters,
} from "@hocuspocus/provider";
import { pollNode, pollBlockNode, pollInputDetector } from "../../../../../lib/tiptap-extensions/poll-extension";
import { CollaborationCaret } from "@tiptap/extension-collaboration-caret";
import { Collaboration } from "@tiptap/extension-collaboration";
import { SvelteMap, SvelteSet } from "svelte/reactivity";
import type { Attachment } from "svelte/attachments";
import { Editor } from "@tiptap/core";
import { untrack } from "svelte";
import { fetchApi } from "#lib";
import { z } from "zod";

export type { PollResult };

export type EditorPeer = {
    clientId: number;
    name: string;
};

const getContrastingTextColor = (colorName: string): string => {
    const color = getComputedStyle(document.documentElement).getPropertyValue(`--${colorName}`).trim();
    const hex = color.match(/^#([\da-f]{6})$/i)?.[1];
    if (!hex) return "var(--mantle)";

    const channels = [0, 2, 4].map((index) => Number.parseInt(hex.slice(index, index + 2), 16) / 255);
    const linear = channels.map((channel) =>
        channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4,
    );
    const luminance = 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];

    return luminance > 0.179 ? "#000" : "#fff";
};

const voteResponseSchema = z.object({
    poll: pollResultSchema,
});

const createdPollSchema = z.object({
    poll: z.object({
        id: z.string().uuid(),
        pollQuestion: z.string(),
    }),
    options: z.array(
        z.object({
            optionId: z.string(),
            optionText: z.string(),
        }),
    ),
});

const pollResponseSchema = z.array(pollResultSchema);

export class KittySyncEditor {
    private _provider: HocuspocusProvider | null;
    public error: string | null = $state(null);
    public peers: EditorPeer[] = $state([]);
    public formattingInProgress = $state(false);
    public connected: boolean = $state(false);
    public loaded: boolean = $state(false);
    public pollResults: Record<string, PollResult> = $state({});
    private pollSubscribers = new SvelteMap<string, Set<(poll: PollResult) => void>>();
    private _editor: Editor | null;
    public editable = $state(false);
    private readonly user: AwarenessState["user"];
    public ready = $derived(this.connected && this.loaded);
    public pollConversionError: string | null = $state(null);

    public constructor(options: { user: AwarenessState["user"]; editing: boolean }) {
        this.editable = options.editing;
        this.user = options.user;
        this._provider = null;
        this._editor = null;

        $effect(() => untrack(() => this._editor)?.setEditable(this.editable));
    }

    public get editor(): Editor {
        if (this._editor === null) throw new Error("Editor has not been attached yet.");
        return this._editor;
    }

    public get provider(): HocuspocusProvider {
        if (this._provider === null) throw new Error("Provider has not been attached yet.");
        return this._provider;
    }

    private onstateless = ({ payload }: { payload: string }) => {
        let message: unknown;
        try {
            message = JSON.parse(payload);
        } catch (error) {
            console.error("Failed to parse stateless message:", error);
            return;
        }

        const parsedMessage = pollUpdateMessageSchema.safeParse(message);
        if (!parsedMessage.success) {
            console.error("Invalid stateless message format:", parsedMessage.error);
            return;
        }

        if (parsedMessage.data.poll.id !== parsedMessage.data.pollId) {
            console.error("Poll update message IDs do not match.");
            return;
        }

        this.publishPoll(parsedMessage.data.poll);
    };

    public subscribeToPoll = (pollId: string, listener: (poll: PollResult) => void): (() => void) => {
        let listeners = this.pollSubscribers.get(pollId);

        if (!listeners) {
            listeners = new SvelteSet();
            this.pollSubscribers.set(pollId, listeners);
        }

        listeners.add(listener);

        const currentPoll = this.pollResults[pollId];
        if (currentPoll) listener(currentPoll);

        return () => {
            listeners.delete(listener);
            if (listeners.size === 0) this.pollSubscribers.delete(pollId);
        };
    };

    private publishPoll = (poll: PollResult) => {
        const existingPoll = this.pollResults[poll.id];
        const publishedPoll =
            existingPoll && poll.myOptionId === undefined ? { ...poll, myOptionId: existingPoll.myOptionId } : poll;
        this.pollResults = { ...this.pollResults, [publishedPoll.id]: publishedPoll };

        for (const listener of this.pollSubscribers.get(publishedPoll.id) ?? []) {
            listener(publishedPoll);
        }
    };

    private createPoll = async (
        documentId: string,
        question: string,
        options: string[],
    ): Promise<{ pollId: string; options: { id: string; label: string }[] }> => {
        const response = await fetchApi("polls", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                documentId,
                pollQuestion: question,
                pollOptions: options,
            }),
        });

        if (!response.ok) {
            throw new Error(`Failed to create poll (${response.status}).`);
        }

        const created = createdPollSchema.parse(await response.json());

        return {
            pollId: created.poll.id,
            options: created.options.map((option) => ({
                id: option.optionId,
                label: option.optionText,
            })),
        };
    };

    private submitPollVote = async (pollId: string, optionId: string): Promise<void> => {
        const response = await fetchApi(`polls/${encodeURIComponent(pollId)}/vote`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ optionId }),
        });

        if (!response.ok) {
            throw new Error(`Failed to submit vote (${response.status}).`);
        }

        const result = voteResponseSchema.parse(await response.json());
        this.publishPoll({ ...result.poll, myOptionId: optionId });
    };

    private deletePoll = async (pollId: string): Promise<void> => {
        const response = await fetchApi(`polls/${encodeURIComponent(pollId)}`, {
            method: "DELETE",
        });

        if (!response.ok) {
            throw new Error(`Failed to clean up poll (${response.status}).`);
        }
    };

    private refreshDocumentPolls = async (documentId: string) => {
        let offset = 0;
        const limit = 100;

        while (true) {
            const response = await fetchApi(
                `documents/${encodeURIComponent(documentId)}/polls?limit=${limit}&offset=${offset}`,
            );

            if (!response.ok) {
                throw new Error(`Failed to load document polls (${response.status}).`);
            }

            const polls = pollResponseSchema.parse(await response.json());
            for (const poll of polls) {
                this.publishPoll(poll);
            }

            if (polls.length < limit) break;
            offset += limit;
        }
    };

    public attach = (document: string): Attachment => {
        return (element: Element) =>
            untrack(() => {
                const ydoc = new Y.Doc();
                const provider = this.createProvider(document, ydoc);
                const editor = this.createEditor(element, ydoc, document);

                // do not add listeners on the provider or editor here,
                // do them in their coresponding create functions
                window.addEventListener("pageshow", this.onpageshow);

                return () => {
                    // unsubscribe from events
                    window.removeEventListener("pageshow", this.onpageshow);
                    provider.off("stateless", this.onstateless);

                    // destroy resources
                    provider.destroy();
                    editor.destroy();
                    ydoc.destroy();

                    // reset state
                    this.connected = false;
                    this._provider = null;
                    this.loaded = false;
                    this._editor = null;
                    this.peers = [];
                    this.formattingInProgress = false;
                };
            });
    };

    private createEditor = (element: Element, ydoc: Y.Doc, documentID: string): Editor => {
        this._editor = new Editor({
            editable: this.editable,
            element: element,
            extensions: [
                ...editorExtensions,
                Collaboration.configure({ document: ydoc, field: "content" }),
                pollNode.configure({
                    subscribeToPoll: this.subscribeToPoll,
                    onVote: this.submitPollVote,
                }),
                pollBlockNode,
                pollInputDetector.configure({
                    onCreatePoll: (question, options) => {
                        this.pollConversionError = null;
                        return this.createPoll(documentID, question, options);
                    },
                    onDeletePoll: this.deletePoll,
                    onConversionError: (message) => {
                        this.pollConversionError = message;
                    },
                }),
                CollaborationCaret.configure({
                    provider: this.provider,
                    user: this.user,
                    render: (user) => {
                        const colorName = getCatppuccinColor(user["id"]);
                        const color = `var(--${colorName})`;
                        const caret = document.createElement("span");
                        caret.classList.add("collaboration-carets__caret");
                        caret.style.borderColor = color;
                        caret.style.filter = `drop-shadow(0 0 1px ${getContrastingTextColor("mantle")})`;

                        const label = document.createElement("div");
                        label.classList.add("collaboration-carets__label");
                        label.style.backgroundColor = color;
                        label.style.color = getContrastingTextColor(colorName);
                        label.textContent = user["name"];
                        caret.append(label);
                        return caret;
                    },
                    selectionRender: (user) => ({
                        nodeName: "span",
                        class: "collaboration-carets__selection",
                        "data-user": user["name"],
                        style: `background-color: color-mix(in srgb, var(--${getCatppuccinColor(user["id"])}) 35%, transparent)`,
                    }),
                }),
            ],
        });

        return this._editor;
    };

    private createProvider = (document: string, ydoc: Y.Doc): HocuspocusProvider => {
        let initialSyncComplete = false;

        const loadPolls = () => {
            void this.refreshDocumentPolls(document).catch((error: unknown) => {
                console.error("Failed to load document poll results:", error);
            });
        };

        this._provider = new HocuspocusProvider({
            document: ydoc,
            name: document,
            url: "/api/collaboration",
            onStatus: (event) => {
                const wasConnected = this.connected;
                this.onstatus(event);

                if (!wasConnected && this.loaded && event.status === "connected") {
                    loadPolls();
                }
            },
            onSynced: () => {
                this.onsynced();

                if (!initialSyncComplete) {
                    initialSyncComplete = true;
                    loadPolls();
                }
            },
            onAuthenticationFailed: this.onfail,
            onDisconnect: this.ondisconnect,
        });

        this._provider.on("awarenessChange", this.updatePeers);
        this._provider.on("open", this.republishPresence);
        this._provider.on("stateless", this.onstateless);
        return this._provider;
    };

    private onsynced = () => {
        this.loaded = true;
    };

    private ondisconnect = ({ event }: onDisconnectParameters) => {
        if (event.code === SOCKET_ERROR_UNBOUND_CONNECTION)
            this.error = "Unable to connect to the document. Please try again.";
        else if (event.code === SOCKET_ERROR_UNSUPPORTED_MESSAGE)
            this.error = "Unable to sync the document. Please try again.";
    };

    private onfail = ({ reason }: onAuthenticationFailedParameters) => {
        this.error = reason;
    };

    private onstatus = ({ status }: onStatusParameters) => {
        this.connected = status === "connected";
        if (this.connected) this.error = null;
    };

    private onpageshow = (event: PageTransitionEvent) => {
        if (event.persisted) this.reconnect();
    };

    private reconnect = () => {
        const socket = this.provider.configuration.websocketProvider;

        const reconnectWhenDisconnected = ({ status }: { status: WebSocketStatus }) => {
            if (status !== WebSocketStatus.Disconnected) return;

            socket.off("status", reconnectWhenDisconnected);
            void socket.connect();
        };

        socket.on("status", reconnectWhenDisconnected);
        socket.disconnect();

        if (socket.status === WebSocketStatus.Disconnected) {
            socket.off("status", reconnectWhenDisconnected);
            void socket.connect();
        }
    };

    public triggerReconnect = () => {
        if (this._provider === null) return;
        const socket = this.provider.configuration.websocketProvider;
        if (socket.status === WebSocketStatus.Connected) {
            this.connected = true;
            this.error = null;
            return;
        }
        void socket.connect();
    };

    private updatePeers = () => {
        if (this.provider.awareness == null) {
            console.error("Provider awareness is not available.");
            return;
        }

        const peers: EditorPeer[] = [];
        let formattingInProgress = false;

        for (const [clientId, s] of this.provider.awareness.getStates()) {
            if (typeof s !== "object" || s === null || !("user" in s) || s["user"] == null) {
                continue;
            }

            let state: AwarenessState;
            try {
                state = awarenessStateSchema.parse(s);
            } catch (error) {
                console.error("Failed to parse awareness state:", error);
                continue;
            }

            if (state.formatting === true) formattingInProgress = true;
            if (!peers.some((p) => p.name == state.user.name)) peers.push({ clientId, name: state.user.name });
        }

        this.peers = peers;
        this.formattingInProgress = formattingInProgress;
    };

    public setFormattingInProgress = (formatting: boolean) => {
        const awareness = this._provider?.awareness;
        if (!awareness) {
            console.error("Provider awareness is not available.");
            return;
        }

        awareness.setLocalStateField("formatting", formatting);
    };

    private republishPresence = () => {
        const awareness = this.provider.awareness;
        if (!awareness) return;

        const state = awareness.getLocalState();
        if (state !== null && awarenessStateSchema.safeParse(state).success) awareness.setLocalState(state);
        else awareness.setLocalState({ user: this.user });
    };
}
