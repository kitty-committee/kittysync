<script lang="ts">
    import { faWandMagicSparkles, faRotateRight } from "@fortawesome/free-solid-svg-icons";
    import { onDestroy } from "svelte";
    import Fa from "svelte-fa";

    let {
        documentId,
        getMarkdown,
        onFormatted,
        disabled = false,
        showButton = true,
        formattingActive,
        onFormattingChange,
    }: {
        documentId: string;
        getMarkdown: () => string;
        onFormatted: (markdown: string) => void;
        disabled?: boolean;
        showButton?: boolean;
        formattingActive: boolean;
        onFormattingChange: (active: boolean) => void;
    } = $props();

    let isFormatting = $state(false);
    let destroyed = $state(false);
    onDestroy(() => {
        destroyed = true;
    });

    async function formatDocument() {
        if (!confirm("Are you sure you want to reformat the document? This will overwrite the current text.")) return;
        if (isFormatting || disabled) return;

        const originalMarkdown = getMarkdown();
        const requestedDocumentId = documentId;

        if (!originalMarkdown.trim()) {
            alert("There is no document text to format.");
            return;
        }

        isFormatting = true;
        try {
            onFormattingChange(true);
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
            onFormattingChange(false);
        }
    }
</script>

{#if showButton}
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
{/if}

{#if formattingActive}
    <div class="formatting-overlay" role="status">
        <div class="formatting-status">
            <span class="wand-track" aria-hidden="true">
                <span class="wand-path">
                    <span class="wand-icon"><Fa icon={faWandMagicSparkles} /></span>
                </span>
            </span>
            <span class="formatting-message">✨ Agent is formatting document</span>
        </div>
    </div>
{/if}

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

    .formatting-overlay {
        position: fixed;
        inset: 0;
        z-index: 10000;
        display: grid;
        place-items: center;
        background: rgb(17 17 27 / 88%);
        color: var(--text);
    }

    .formatting-status {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 1.5rem;
        font-size: 1.125rem;
        font-weight: 600;
        text-align: center;
    }

    .wand-track {
        position: relative;
        display: grid;
        width: 14rem;
        height: 7rem;
        place-items: center;
    }

    .wand-path {
        position: absolute;
        left: 50%;
        top: 50%;
        width: 0;
        height: 0;
        offset-path: path("M 0 0 C 0 -38 56 -38 56 0 C 56 38 0 38 0 0 C 0 -38 -56 -38 -56 0 C -56 38 0 38 0 0");
        offset-anchor: 0 0;
        offset-rotate: 0deg;
        animation: figure-eight 3.8s ease-in-out infinite;
    }

    .wand-icon {
        position: absolute;
        left: 0;
        top: 0;
        transform: translate(-50%, -50%);
        color: var(--yellow);
        font-size: 4rem;
    }

    @keyframes figure-eight {
        from {
            offset-distance: 0%;
        }

        to {
            offset-distance: 100%;
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .wand-path {
            animation: none;
        }
    }
</style>
