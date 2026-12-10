<script lang="ts">
    import { faWandMagicSparkles, faRotateRight } from "@fortawesome/free-solid-svg-icons";
    import { onDestroy } from "svelte";
    import Fa from "svelte-fa";

    let {
        documentId,
        getMarkdown,
        onFormatted,
        disabled = false,
    }: {
        documentId: string;
        getMarkdown: () => string;
        onFormatted: (markdown: string) => void;
        disabled?: boolean;
    } = $props();

    let isFormatting = $state(false);
    let destroyed = $state(false);
    onDestroy(() => {
        destroyed = true;
    });

    async function formatDocument() {
        if (isFormatting || disabled) return;

        const originalMarkdown = getMarkdown();
        const requestedDocumentId = documentId;

        if (!originalMarkdown.trim()) {
            alert("There is no document text to format.");
            return;
        }

        isFormatting = true;
        try {
            const response = await fetch(`/api/document/${encodeURIComponent(documentId)}/format`, {
                method: "POST",
                credentials: "same-origin",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ markdown: originalMarkdown }),
            });

            if (!response.ok) {
                throw new Error(`Formatting request failed with status ${response.status}`);
            }

            const result: unknown = await response.json();

            if (
                typeof result !== "object" ||
                result === null ||
                !("markdown" in result) ||
                typeof result.markdown !== "string" ||
                !result.markdown.trim()
            ) {
                throw new Error("Formatting endpoint returned an invalid response");
            }

            // Avoid replacing newer edits made while formatting was in progress.
            if (destroyed || documentId !== requestedDocumentId || getMarkdown() !== originalMarkdown) {
                return;
            }

            onFormatted(result.markdown);
        } catch (cause) {
            if (destroyed) return;
            console.error("Failed to format document:", cause);
            alert("Unable to format the document. Please try again.");
        } finally {
            isFormatting = false;
        }
    }
</script>

<button
    class="editor-button"
    title="Reformat Document"
    type="button"
    onclick={formatDocument}
    disabled={disabled || isFormatting}>
    {#if isFormatting}
        <Fa icon={faRotateRight} />
    {:else}
        <Fa icon={faWandMagicSparkles} />
    {/if}
</button>

<style>
    .editor-button {
        min-width: 35px;
        min-height: 35px;
        max-height: 35px;
        border: none;
        font-size: 1em;
        border-radius: 100%;
        white-space: nowrap;
        background-color: transparent;
    }

    .editor-button:hover {
        background-color: var(--overlay0);
    }

    .editor-button:disabled {
        color: var(--overlay2);
        background-color: transparent;
        cursor: default;
    }

    .editor-button:disabled:hover {
        background-color: transparent;
        cursor: default;
    }
</style>
