<script lang="ts">
    import {
        faBold,
        faItalic,
        faUnderline,
        faStrikethrough,
        faListOl,
        faListUl,
        faHeading,
        faEye,
        faPen,
        faMessage,
        faArrowLeft,
        faPoll,
    } from "@fortawesome/free-solid-svg-icons";
    import { KittySyncEditor } from "./editor.svelte.js";
    import { getNavbarHeight, getFeatures } from "#lib";
    import SiteHeader from "#lib/SiteHeader.svelte";
    import AiFormatter from "./AiFormatter.svelte";
    import { slide } from "svelte/transition";
    import ChatBox from "./ChatBox.svelte";
    import { goto } from "$app/navigation";
    import { resolve } from "$app/paths";
    import { fetchApi } from "#lib";
    import Fa from "svelte-fa";
    import { z } from "zod";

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

    let { data } = $props();
    let pollFormError = $state<string | null>(null);

    // svelte-ignore state_referenced_locally
    const editor = new KittySyncEditor({ user: data.user, editing: false });

    type PollOptionDraft = {
        key: number;
        label: string;
    };

    let pollDialog = $state<HTMLDialogElement>();
    let pollQuestion = $state("");
    let pollOptionRows = $state<PollOptionDraft[]>([
        { key: 0, label: "" },
        { key: 1, label: "" },
    ]);
    let nextPollOptionKey = 2;

    function attachPollDialog(node: HTMLDialogElement) {
        pollDialog = node;
        return () => {
            if (pollDialog === node) pollDialog = undefined;
        };
    }

    function openPollDialog() {
        pollQuestion = "";
        pollOptionRows = [
            { key: 0, label: "" },
            { key: 1, label: "" },
        ];
        nextPollOptionKey = 2;
        pollFormError = null;
        pollDialog?.showModal();
    }

    function addPollOption() {
        pollOptionRows.push({ key: nextPollOptionKey++, label: "" });
    }

    function removePollOption(key: number) {
        if (pollOptionRows.length <= 2) return;
        pollOptionRows = pollOptionRows.filter((option) => option.key !== key);
    }

    async function submitPoll(event: SubmitEvent) {
        event.preventDefault();

        const inserted = await insertPoll(
            pollQuestion,
            pollOptionRows.map((option) => option.label),
        );

        if (inserted) pollDialog?.close();
    }

    async function rollbackCreatedPoll(pollId: string): Promise<false> {
        try {
            const response = await fetchApi(`polls/${encodeURIComponent(pollId)}`, {
                method: "DELETE",
            });

            if (!response.ok) {
                throw new Error(`Poll cleanup failed (${response.status}).`);
            }

            pollFormError = "The poll couldn't be inserted; the unused poll was removed.";
        } catch (error) {
            console.error("Poll insertion failed and cleanup did not succeed:", error);
            pollFormError = "The poll was created but couldn't be added or removed. Please contact support.";
        }

        return false;
    }

    async function insertPoll(questionInput: string, optionLabels: string[]): Promise<boolean> {
        pollFormError = null;

        if (!editor.ready || !editor.editable) {
            pollFormError = "Wait for the document to load and turn on edit mode.";
            return false;
        }

        const question = questionInput.trim();
        const labels = optionLabels.map((label) => label.trim()).filter(Boolean);

        if (!question) {
            pollFormError = "Enter a question.";
            return false;
        }

        if (labels.length < 2) {
            pollFormError = "Enter at least two non-empty options.";
            return false;
        }

        let created: z.infer<typeof createdPollSchema>;

        try {
            const response = await fetchApi("polls", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    documentId: data.document.id,
                    pollQuestion: question,
                    pollOptions: labels,
                }),
            });

            if (!response.ok) {
                pollFormError = "Failed to create the poll. Please try again.";
                return false;
            }

            created = createdPollSchema.parse(await response.json());
        } catch (error) {
            console.error("Poll creation failed:", error);
            pollFormError = "An unexpected error prevented the poll from being created.";
            return false;
        }

        const pollId = created.poll.id;
        const options = created.options.map((option) => ({
            id: option.optionId,
            label: option.optionText,
        }));

        let inserted: boolean;

        try {
            inserted = editor.editor
                .chain()
                .focus()
                .insertContent({
                    type: "poll",
                    attrs: { pollId, question, options },
                })
                .run();
        } catch (error) {
            console.error("Poll insertion failed:", error);
            return rollbackCreatedPoll(pollId);
        }

        if (!inserted) {
            pollFormError = "The poll couldn't be inserted at the current cursor position.";
            return rollbackCreatedPoll(pollId);
        }

        return true;
    }

    let chatVisible = $state(false);

    function handleOffline() {
        editor.connected = false;
    }

    function handleOnline() {
        editor.triggerReconnect();
    }
</script>

<svelte:window on:offline={handleOffline} on:online={handleOnline} />
<svelte:head>
    <title>{data.document.title} - KittySync Editor</title>
</svelte:head>

{#snippet actions()}
    <div class="editor-header-actions">
        <!-- connection status box -->
        <div class="connection-status">
            <div>
                {#if editor.connected}
                    <h3>Status: Connected</h3>
                {:else}
                    <h3>Status: Disconnected</h3>
                {/if}
            </div>
            <div>
                <ul class="connected-users">
                    <div class="vertical-flex">
                        {#each editor.peers as user (user.clientId)}
                            <li>{user.name}</li>
                        {:else}
                            <li>No users connected</li>
                        {/each}
                    </div>
                </ul>
            </div>
        </div>
    </div>
{/snippet}

{#snippet toolbar()}
    <div class="align-vertical-center-row wrap editor-toolbar">
        <button
            class="editor-button"
            title="Return to Documents"
            aria-label="Return to Documents"
            onclick={() => {
                goto(resolve("/app/(authenticated)/documents"));
            }}><Fa class="fa-2x" icon={faArrowLeft} /></button>
        <button
            class="editor-button"
            title="Change Between Edit and View Mode"
            aria-label="Toggle Edit Mode"
            aria-pressed={editor.editable}
            onclick={() => (editor.editable = !editor.editable)}
            disabled={!editor.ready}>
            <Fa icon={editor.editable ? faEye : faPen} />
        </button>
        {#if editor.editable}
            <button
                transition:slide={{ axis: "x" }}
                class="editor-button"
                title="Bold"
                aria-label="Toggle Bold"
                onclick={() => {
                    editor.editor.chain().focus().toggleBold().run();
                }}
                disabled={!editor.ready}><Fa icon={faBold} /></button>
            <button
                transition:slide={{ axis: "x" }}
                class="editor-button"
                title="Italic"
                aria-label="Toggle Italic"
                onclick={() => {
                    editor.editor.chain().focus().toggleItalic().run();
                }}
                disabled={!editor.ready}><Fa icon={faItalic} /></button>
            <button
                transition:slide={{ axis: "x" }}
                class="editor-button"
                title="Underline"
                aria-label="Toggle Underline"
                onclick={() => {
                    editor.editor.chain().focus().toggleUnderline().run();
                }}
                disabled={!editor.ready}><Fa icon={faUnderline} /></button>
            <button
                transition:slide={{ axis: "x" }}
                class="editor-button"
                title="Strikethrough"
                aria-label="Toggle Strikethrough"
                onclick={() => {
                    editor.editor.chain().focus().toggleStrike().run();
                }}
                disabled={!editor.ready}><Fa icon={faStrikethrough} /></button>
            <button
                transition:slide={{ axis: "x" }}
                class="editor-button"
                title="Ordered List"
                aria-label="Toggle Ordered List"
                onclick={() => {
                    editor.editor.chain().focus().toggleOrderedList().run();
                }}
                disabled={!editor.ready}><Fa icon={faListOl} /></button>
            <button
                transition:slide={{ axis: "x" }}
                class="editor-button"
                title="Unordered List"
                aria-label="Toggle Unordered List"
                onclick={() => {
                    editor.editor.chain().focus().toggleBulletList().run();
                }}
                disabled={!editor.ready}><Fa icon={faListUl} /></button>
            <button
                transition:slide={{ axis: "x" }}
                class="editor-button"
                title="Heading 1"
                aria-label="Toggle Heading 1"
                onclick={() => {
                    editor.editor.chain().focus().toggleHeading({ level: 1 }).run();
                }}
                disabled={!editor.ready}><Fa icon={faHeading} />1</button>
            <button
                transition:slide={{ axis: "x" }}
                class="editor-button"
                title="Heading 2"
                aria-label="Toggle Heading 2"
                onclick={() => {
                    editor.editor.chain().focus().toggleHeading({ level: 2 }).run();
                }}
                disabled={!editor.ready}><Fa icon={faHeading} />2</button>
            <button
                transition:slide={{ axis: "x" }}
                class="editor-button"
                title="Heading 3"
                aria-label="Toggle Heading 3"
                onclick={() => {
                    editor.editor.chain().focus().toggleHeading({ level: 3 }).run();
                }}
                disabled={!editor.ready}><Fa icon={faHeading} />3</button>
            <button
                transition:slide={{ axis: "x" }}
                class="editor-button"
                title="Heading 4"
                aria-label="Toggle Heading 4"
                onclick={() => {
                    editor.editor.chain().focus().toggleHeading({ level: 4 }).run();
                }}
                disabled={!editor.ready}><Fa icon={faHeading} />4</button>
            <button
                transition:slide={{ axis: "x" }}
                class="editor-button"
                title="Heading 5"
                aria-label="Toggle Heading 5"
                onclick={() => {
                    editor.editor.chain().focus().toggleHeading({ level: 5 }).run();
                }}
                disabled={!editor.ready}><Fa icon={faHeading} />5</button>
            <button
                transition:slide={{ axis: "x" }}
                class="editor-button"
                title="Create Poll"
                aria-label="Create Poll"
                onclick={openPollDialog}
                disabled={!editor.ready}>
                <Fa icon={faPoll} />
            </button>
        {/if}
        {#if getFeatures().ai}
            <AiFormatter
                documentId={data.document.id}
                getMarkdown={() => editor.editor.getMarkdown()}
                onFormatted={(markdown) => editor.editor.commands.setContent(markdown, { contentType: "markdown" })}
                formattingActive={editor.formattingInProgress}
                onFormattingChange={(active) => editor.setFormattingInProgress(active)}
                showButton={editor.editable}
                disabled={!editor.ready || !editor.editable} />
            <button
                class="editor-button"
                title="Toggle Agent Chat"
                aria-label="Toggle Agent Chat"
                onclick={() => {
                    chatVisible = !chatVisible;
                }}
                disabled={!editor.ready && !chatVisible}>
                <Fa icon={faMessage} />
            </button>
        {/if}
    </div>
{/snippet}

<SiteHeader title={data.document.title} {actions} {toolbar} />

{#if editor.error}
    <p role="alert">{editor.error}</p>
{/if}
{#if editor.pollConversionError}
    <p role="alert">{editor.pollConversionError}</p>
{/if}

<dialog class="poll-dialog" {@attach attachPollDialog} aria-labelledby="poll-dialog-title">
    <form class="poll-dialog-form" onsubmit={submitPoll}>
        <div class="poll-dialog-heading">
            <h2 id="poll-dialog-title">Create poll</h2>
            <p>Add a question and at least two options for everyone in this document.</p>
        </div>

        <div class="poll-dialog-field">
            <label for="poll-question">Question</label>
            <input id="poll-question" bind:value={pollQuestion} placeholder="What would you like to ask?" required />
        </div>

        <div class="poll-dialog-options">
            <div class="poll-dialog-options-heading">
                <h3>Options</h3>
                <span>At least 2</span>
            </div>
            {#each pollOptionRows as option, i (option.key)}
                <div class="poll-dialog-option">
                    <label class="sr-only" for={`poll-option-${option.key}`}>Option {i + 1}</label>
                    <input
                        id={`poll-option-${option.key}`}
                        bind:value={option.label}
                        placeholder={`Option ${i + 1}`}
                        required />
                    <button
                        class="poll-remove-button"
                        type="button"
                        aria-label={`Remove option ${i + 1}`}
                        onclick={() => removePollOption(option.key)}
                        disabled={pollOptionRows.length <= 2}>Remove</button>
                </div>
            {/each}
        </div>

        <button class="poll-add-button" type="button" onclick={addPollOption}>+ Add option</button>

        {#if pollFormError}
            <p class="poll-dialog-error" role="alert">{pollFormError}</p>
        {/if}

        <div class="poll-dialog-actions">
            <button class="poll-cancel-button" type="button" onclick={() => pollDialog?.close()}>Cancel</button>
            <button class="poll-submit-button" type="submit" disabled={!editor.ready || !editor.editable}>
                Insert poll
            </button>
        </div>
    </form>
</dialog>

<!-- editor -->
<div class="align-vertical-center-row" style:min-height="calc(100vh - {getNavbarHeight()}px)">
    <div style="flex-grow: 1;"></div>
    <!-- document editor container -->
    <div class="align-vertical-center-col document">
        <div
            class="align-vertical-center-col"
            style="max-width: 8.27in; 
                width: 100%; ">
            <!-- editor container -->
            <div class="editor-container">
                <div {@attach editor.attach(data.document.id)} class="view-element"></div>
            </div>
        </div>
    </div>
    <div style="flex-grow: 1;"></div>
    {#if getFeatures().ai}
        {#key data.document.id}
            <ChatBox
                bind:visible={chatVisible}
                documentId={data.document.id}
                getMarkdown={() => editor.editor.getMarkdown()} />
        {/key}
    {/if}
</div>

<style>
    .editor-container {
        margin: 10px;
        max-width: 8.27in;
        width: 100%;
    }

    .editor-button {
        min-width: 35px;
        min-height: 35px;
        max-width: 35px;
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

    .poll-dialog {
        box-sizing: border-box;
        width: min(480px, calc(100vw - 32px));
        max-width: unset;
        padding: 0;
        border: 1px solid var(--overlay0);
        border-radius: 12px;
        background-color: var(--base);
        color: var(--text);
        box-shadow: 0 16px 48px rgb(0 0 0 / 25%);
    }

    .poll-dialog::backdrop {
        background-color: rgb(0 0 0 / 55%);
        backdrop-filter: blur(3px);
    }

    .poll-dialog-form {
        display: flex;
        flex-direction: column;
        gap: 20px;
        padding: 24px;
    }

    .poll-dialog-heading h2 {
        margin: 0 0 6px;
        font-size: 1.25rem;
    }

    .poll-dialog-heading p {
        margin: 0;
        color: var(--subtext0);
        font-size: 0.9rem;
        line-height: 1.5;
    }

    .poll-dialog-field {
        display: flex;
        flex-direction: column;
        gap: 6px;
    }

    .poll-dialog-field label,
    .poll-dialog-options-heading h3 {
        margin: 0;
        font-size: 0.875rem;
        font-weight: 600;
    }

    .poll-dialog input {
        box-sizing: border-box;
        min-width: 0;
        width: 100%;
        padding: 10px 12px;
        border: 1px solid var(--overlay0);
        border-radius: 8px;
        background-color: var(--surface0);
        color: var(--text);
        font: inherit;
        outline: none;
        transition: border-color 0.2s ease;
    }

    .poll-dialog input:focus {
        border-color: var(--blue);
    }

    .poll-dialog input::placeholder {
        color: var(--subtext0);
    }

    .poll-dialog-options {
        display: flex;
        flex-direction: column;
        gap: 10px;
    }

    .poll-dialog-options-heading {
        display: flex;
        align-items: center;
        justify-content: space-between;
    }

    .poll-dialog-options-heading span {
        color: var(--subtext0);
        font-size: 0.8rem;
    }

    .poll-dialog-option {
        display: flex;
        align-items: center;
        gap: 8px;
    }

    .sr-only {
        position: absolute;
        width: 1px;
        height: 1px;
        overflow: hidden;
        clip: rect(0, 0, 0, 0);
        white-space: nowrap;
        clip-path: inset(50%);
    }

    .poll-remove-button,
    .poll-cancel-button,
    .poll-add-button {
        padding: 9px 12px;
        border: 1px solid var(--overlay0);
        border-radius: 8px;
        background-color: var(--surface0);
        color: var(--text);
        font: inherit;
        cursor: pointer;
        transition:
            background-color 0.15s ease,
            border-color 0.15s ease,
            opacity 0.15s ease;
    }

    .poll-remove-button:hover:not(:disabled),
    .poll-cancel-button:hover,
    .poll-add-button:hover {
        border-color: var(--blue);
        background-color: var(--surface1);
    }

    .poll-remove-button:disabled {
        opacity: 0.5;
        cursor: not-allowed;
    }

    .poll-add-button {
        align-self: flex-start;
        color: var(--blue);
    }

    .poll-dialog-actions {
        display: flex;
        justify-content: flex-end;
        gap: 10px;
        padding-top: 4px;
        border-top: 1px solid var(--surface1);
    }

    .poll-submit-button {
        padding: 10px 18px;
        border: 0;
        border-radius: 8px;
        background-color: var(--blue);
        color: var(--mantle);
        font: inherit;
        font-weight: 600;
        cursor: pointer;
        transition: opacity 0.2s ease;
    }

    .poll-submit-button:hover:not(:disabled) {
        opacity: 0.85;
    }

    .poll-submit-button:disabled {
        opacity: 0.55;
        cursor: not-allowed;
    }

    .poll-dialog-error {
        margin: 0;
        color: var(--red);
        font-size: 0.875rem;
    }

    .view-element {
        height: fit-content;
        min-height: 80vh;
        margin: 0 40px 0 40px;
        border: 1px solid var(--text);
        background-color: var(--base);
        border-radius: 5px;
    }

    @media (max-width: 600px) {
        .view-element {
            margin: 0 10px 0 10px;
        }
    }

    .connection-status {
        margin: 10px;
    }

    .connected-users {
        display: flex;
        align-items: right;
        justify-content: right;
        margin-left: 15px;
    }

    .editor-header-actions {
        display: flex;
        align-items: center;
        gap: 1rem;
        margin-left: auto;
        flex-wrap: wrap;
    }

    .editor-toolbar {
        justify-content: center;
        gap: 0.35rem;
    }

    .connection-status h3 {
        margin: 0;
        font-size: 0.9rem;
    }

    .connection-status {
        display: flex;
        align-items: center;
        gap: 0.75rem;
        margin: 0;
    }

    @media (max-width: 760px) {
        .editor-header-actions {
            margin-left: 0;
        }

        .connection-status {
            flex-wrap: wrap;
        }
    }

    .document {
        min-width: min(400px, 90vw);
        width: calc(100% - 20px);
        padding-top: 10px;
    }

    :global(.poll-node-view) {
        display: flex;
        flex-direction: column;
        gap: 12px;
        max-width: 560px;
        margin: 24px auto;
        padding: 20px;
        border: 1px solid var(--overlay0);
        border-radius: 12px;
        background-color: var(--base);
        color: var(--text);
        box-shadow: 0 2px 8px rgb(0 0 0 / 10%);
    }

    :global(.poll-node-view .poll-options) {
        display: flex;
        flex-direction: column;
        gap: 10px;
        min-width: 0;
        margin: 0;
        padding: 0;
        border: 0;
    }

    :global(.poll-node-view .poll-question) {
        margin: 0 0 4px;
        padding: 0;
        font-size: 1.1rem;
        font-weight: 600;
        line-height: 1.4;
    }

    :global(.poll-node-view .poll-option) {
        display: flex;
        align-items: flex-start;
        gap: 10px;
        padding: 12px;
        border: 1px solid var(--overlay0);
        border-radius: 8px;
        background-color: var(--surface0);
        cursor: pointer;
        transition:
            border-color 0.15s ease,
            background-color 0.15s ease;
    }

    :global(.poll-node-view .poll-option:hover),
    :global(.poll-node-view .poll-option.is-selected) {
        border-color: var(--blue);
        background-color: var(--surface1);
    }

    :global(.poll-node-view .poll-option-input) {
        flex: 0 0 auto;
        width: 16px;
        height: 16px;
        margin: 2px 0 0;
        accent-color: var(--blue);
    }

    :global(.poll-node-view .poll-option-copy) {
        display: flex;
        flex: 1;
        flex-wrap: wrap;
        align-items: baseline;
        justify-content: space-between;
        gap: 4px 10px;
        min-width: 0;
    }

    :global(.poll-node-view .poll-option-name) {
        overflow-wrap: anywhere;
    }

    :global(.poll-node-view .poll-option-votes),
    :global(.poll-node-view .poll-status) {
        color: var(--subtext0);
        font-size: 0.8rem;
    }

    :global(.poll-node-view .poll-option-progress) {
        flex: 0 0 100%;
        height: 5px;
        overflow: hidden;
        border-radius: 999px;
        background-color: var(--surface2);
    }

    :global(.poll-node-view .poll-option-progress-fill) {
        display: block;
        height: 100%;
        border-radius: inherit;
        background-color: var(--blue);
        transition: width 0.2s ease;
    }

    :global(.poll-node-view .poll-status) {
        margin: 0;
    }

    :global(.poll-node-view .poll-error) {
        margin: 0;
        color: var(--red);
        font-size: 0.875rem;
    }

    :global(.poll-node-view .poll-vote-button),
    :global(.poll-node-view .poll-change-button) {
        align-self: flex-start;
        padding: 9px 16px;
        border: 0;
        border-radius: 8px;
        background-color: var(--blue);
        color: var(--mantle);
        font: inherit;
        font-weight: 600;
        cursor: pointer;
        transition: opacity 0.2s ease;
    }

    :global(.poll-node-view .poll-vote-button:hover:not(:disabled)),
    :global(.poll-node-view .poll-change-button:hover) {
        opacity: 0.85;
    }

    :global(.poll-node-view .poll-vote-button:disabled) {
        opacity: 0.55;
        cursor: not-allowed;
    }

    /* Give a remote user a caret */
    :global(.collaboration-carets__caret) {
        border-left: 1px solid #0d0d0d;
        border-right: 1px solid #0d0d0d;
        margin-left: -1px;
        margin-right: -1px;
        pointer-events: none;
        position: relative;
        word-break: normal;
    }

    :global(.ProseMirror) {
        outline: none !important;
        height: fit-content;
        min-height: 80vh;
        padding: 30px;
    }

    /* Render the username above the caret */
    :global(.collaboration-carets__label) {
        border-radius: 3px 3px 3px 0;
        color: var(--mantle);
        font-size: 12px;
        font-style: normal;
        font-weight: 600;
        left: -1px;
        line-height: normal;
        padding: 0.1rem 0.3rem;
        position: absolute;
        top: -1.4em;
        user-select: none;
        white-space: nowrap;
    }

    @media (max-width: 600px) {
        .poll-dialog-form {
            padding: 20px;
        }

        :global(.poll-node-view) {
            margin: 16px 12px;
            padding: 16px;
        }
    }
</style>
