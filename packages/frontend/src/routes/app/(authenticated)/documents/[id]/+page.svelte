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
    } from "@fortawesome/free-solid-svg-icons";
    import { KittySyncEditor } from "./editor.svelte.js";
    import { getNavbarHeight, getFeatures } from "#lib";
    import AiFormatter from "./AiFormatter.svelte";
    import { slide } from "svelte/transition";
    import ChatBox from "./ChatBox.svelte";
    import { goto } from "$app/navigation";
    import { resolve } from "$app/paths";
    import Fa from "svelte-fa";

    let { data } = $props();

    // svelte-ignore state_referenced_locally
    const editor = new KittySyncEditor({ user: data.user, editing: false });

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

<!-- top bar -->
<nav>
    <div class="top-bar">
        <div class="horizontal-flex">
            <button
                class="large-editor-button"
                title="Return to Documents"
                aria-label="Return to Documents"
                onclick={() => {
                    goto(resolve("/app/(authenticated)/documents"));
                }}><Fa class="fa-2x" icon={faArrowLeft} /></button>
            <h1>{data.document.title}</h1>
        </div>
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
    <div class="align-vertical-center-row wrap" style="border-top: 1px solid var(--text); padding: 10px 0 10px 0">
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
            {#if getFeatures().ai}
                <AiFormatter
                    documentId={data.document.id}
                    getMarkdown={() => editor.editor.getMarkdown()}
                    onFormatted={(markdown) => editor.editor.commands.setContent(markdown, { contentType: "markdown" })}
                    disabled={!editor.ready || !editor.editable} />
            {/if}
        {/if}
        {#if getFeatures().ai}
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
</nav>

{#if editor.error}
    <p role="alert">{editor.error}</p>
{/if}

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

    .large-editor-button {
        width: 50px;
        height: 50px;
        min-height: 50px;
        min-width: 50px;
        font-size: 2em;
        border-radius: 100%;
        display: flex;
        align-items: center;
        justify-content: center;
        padding-bottom: 5px;
        border: none;
        background-color: transparent;
    }

    .large-editor-button:hover {
        background-color: var(--overlay0);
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
    }

    .top-bar {
        display: flex;
        align-items: center;
        justify-content: space-between;
    }

    .document {
        min-width: min(400px, 90vw);
        width: calc(100% - 20px);
        padding-top: 10px;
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
</style>
