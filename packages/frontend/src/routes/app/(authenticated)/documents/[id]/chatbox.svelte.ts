import { DefaultChatTransport } from "ai";
import { Chat } from "@ai-sdk/svelte";

export function createDocumentChat(
    documentId: string,
    getMarkdown: () => string,
    onFinish?: (finishReason?: string) => void,
) {
    return new Chat({
        transport: new DefaultChatTransport({
            api: `/api/documents/${encodeURIComponent(documentId)}/chat`,
            credentials: "same-origin",
            prepareSendMessagesRequest: ({ messages }) => ({
                body: {
                    messages: messages.slice(-10),
                    documentMarkdown: getMarkdown(),
                },
            }),
        }),
        onFinish: ({ finishReason }) => onFinish?.(finishReason),
    });
}

// chat.sendMessage({ text }), chat.messages, chat.status, chat.stop(), chat.error
