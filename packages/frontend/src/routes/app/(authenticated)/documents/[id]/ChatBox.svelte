<script lang="ts">
    import { faPaperPlane, faRobot, faRotateRight } from "@fortawesome/free-solid-svg-icons";
    import SvelteMarkdown from "@humanspeak/svelte-markdown";
    import { createDocumentChat } from "./chatbox.svelte.js";
    import { slide } from "svelte/transition";
    import { getNavbarHeight } from "#lib";
    import { enhance } from "$app/forms";
    import Fa from "svelte-fa";

    let value = $state("");
    let area = $state<HTMLTextAreaElement>();

    function resize(e: Event) {
        const area = e.target as HTMLTextAreaElement;
        area.style.height = "auto";
        area.style.height = area.scrollHeight + 5 + "px";
        area.style.maxHeight = 50 + "vh";
    }

    let {
        visible = $bindable(),
        documentId,
        getMarkdown,
    }: {
        visible: boolean;
        documentId: string;
        getMarkdown: () => string;
    } = $props();

    let finishReason = $state<string | undefined>();

    let chat = $derived(
        createDocumentChat(
            documentId,
            () => getMarkdown(),
            (reason) => {
                finishReason = reason;
            },
        ),
    );
</script>

<div>
    <!-- ai chatbox button -->
    {#if visible}
        <div class="chatbox-panel" transition:slide={{ axis: "x" }}>
            <!-- ai chatbox container -->
            <div class="align-vertical-right-col chatbox-container" style:height="calc(100vh - {getNavbarHeight()}px)">
                <!-- ai chatbox -->
                <div class="align-vertical-center-col vertical-scrolling message-chatbox">
                    {#each chat.messages as message, i (i)}
                        <div class="message">
                            {#each message.parts as part, partIndex (partIndex)}
                                {#if part.type === "text"}
                                    <div class="bubble">
                                        <SvelteMarkdown source={part.text} streaming />
                                    </div>
                                {:else if part.type === "reasoning" && chat.status !== "error" && finishReason !== "length"}
                                    <div class="spinner"><span class="loader"></span></div>
                                {/if}
                            {/each}
                            {#if i % 2 == 0}
                                <span class="author">You</span>
                            {:else}
                                <span class="author"><Fa icon={faRobot} /> Agent</span>
                            {/if}
                        </div>
                    {/each}
                    {#if chat.status === "error"}
                        <div class="error">The assistant couldn't complete the response. Please try again.</div>
                        <button
                            style="padding: 0px 0px 2px 2px;"
                            class="user-input-button"
                            type="button"
                            onclick={() => chat.regenerate()}><Fa icon={faRotateRight} /></button>
                    {:else if finishReason === "length"}
                        <div class="status">The response reached its output limit.</div>
                        <button
                            style="padding: 0px 0px 2px 2px;"
                            class="user-input-button"
                            type="button"
                            onclick={() => chat.regenerate()}><Fa icon={faRotateRight} /></button>
                    {/if}
                </div>
                <form
                    class="align-vertical-center-row form"
                    method="POST"
                    use:enhance={async ({ cancel }) => {
                        cancel();
                        if (chat.status === "submitted" || chat.status === "streaming") return;
                        finishReason = undefined;
                        chat.clearError();
                        chat.sendMessage({ text: value });
                        if (area) {
                            area.value = "";
                        }
                        value = "";
                        area!.style.height = "auto";
                    }}>
                    <textarea
                        bind:this={area}
                        class="user-input-message"
                        name="content"
                        id="message-box"
                        bind:value
                        oninput={resize}
                        onkeydown={(event) => {
                            if (event.key === "Enter" && event.ctrlKey && !event.isComposing) {
                                event.preventDefault();
                                event.currentTarget.form?.requestSubmit();
                            }
                        }}>
                    </textarea>
                    <button
                        class="user-input-button"
                        type="submit"
                        disabled={chat.status === "submitted" || chat.status === "streaming"}
                        ><Fa icon={faPaperPlane} />
                    </button>
                </form>
            </div>
        </div>
    {/if}
</div>

<style>
    .user-input-message {
        background-color: transparent;
        border: 1px solid var(--text);
        background-color: var(--crust);
        resize: vertical;
        flex-grow: 1;
        min-height: 50.99px;
        border-radius: 5px;
        color: inherit;
    }

    .user-input-button {
        padding: 5px;
        margin: auto;
        margin-top: 5px;
        margin-bottom: 5px;
        padding-top: 7px;
        padding-left: 3px;
        margin-left: 10px;
        height: 35px;
        width: 35px;
        font-size: 1em;
        border-radius: 100%;
        align-items: center;
        justify-content: center;
        border: none;
        display: flex;
        background-color: var(--lavender);
        color: var(--base);
    }

    .user-input-button:disabled {
        background-color: var(--surface2);
        cursor: default;
    }

    .user-input-button:disabled:hover {
        background-color: var(--surface2);
    }

    .user-input-button:hover {
        background-color: var(--blue);
    }

    .message {
        flex-direction: column;
        display: flex;
        width: 100%;
    }

    .author {
        font-size: 0.75em;
        color: var(--text);
        margin-top: 2px;
    }

    .message > .bubble {
        overflow-wrap: anywhere;
        width: fit-content;
        padding: 5px;
        margin-top: 5px;
        margin-bottom: 5px;
    }

    .message > .spinner {
        width: 20px;
        height: 50px;
        margin-left: 30px;
        display: none;
    }

    .message > .spinner:last-of-type {
        display: flex;
    }

    .message:nth-child(odd) {
        align-items: end;
    }

    .message:nth-child(odd) > .bubble {
        border-radius: 20px 20px 0 20px;
        background-color: var(--lavender);
        color: var(--base);
        text-align: left;
    }

    .message:nth-child(even) {
        align-items: start;
    }

    .message:nth-child(even) > .bubble {
        border-radius: 20px 20px 20px 0;
        background-color: var(--rosewater);
        color: var(--base);
        text-align: left;
    }

    .message-chatbox {
        flex-grow: 1;
        width: 100%;
        gap: 10px;
    }

    .form {
        margin-top: auto;
        align-items: end;
        width: 100%;
    }

    .chatbox-panel {
        min-width: 30vw;
    }

    .chatbox-container {
        border-left: 1px solid var(--text);
        background-color: var(--base);
        position: fixed;
        padding: 10px;
        width: 30vw;
    }
    .loader,
    .loader:before,
    .loader:after {
        border-radius: 50%;
        width: 2.5em;
        height: 2.5em;
        animation-fill-mode: both;
        animation: bblFadInOut 1.8s infinite ease-in-out;
    }
    .loader {
        --color-1: var(--text);
        --size: 1px;

        color: var(--rosewater);
        font-size: calc(7 * var(--size));
        position: relative;
        text-indent: -9999em;
        transform: translateZ(0);
        animation-delay: -0.16s;
    }
    .loader:before,
    .loader:after {
        content: "";
        position: absolute;
        top: 0;
    }
    .loader:before {
        left: -3.5em;
        animation-delay: -0.32s;
    }
    .loader:after {
        left: 3.5em;
    }

    @keyframes bblFadInOut {
        0%,
        80%,
        100% {
            box-shadow: 0 2.5em 0 -1.3em;
        }
        40% {
            box-shadow: 0 2.5em 0 0;
        }
    }

    @media (max-width: 800px) {
        .chatbox-panel {
            position: absolute;
            border: none;
            margin: 0px;
            width: 100%;
            left: 0px;
        }

        .chatbox-container {
            width: 100%;
        }
    }
</style>
