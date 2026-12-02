<script lang="ts">
    import { faPaperPlane, faRobot } from "@fortawesome/free-solid-svg-icons";
    import { slide } from "svelte/transition";
    import { getNavbarHeight } from "#lib";
    import { Chat } from "@ai-sdk/svelte";
    import { enhance } from "$app/forms";
    import Fa from "svelte-fa";

    const chat = new Chat({});

    let value = $state("");
    let area = $state<HTMLTextAreaElement>();

    function resize(e: Event) {
        const area = e.target as HTMLTextAreaElement;
        area.style.height = "auto";
        area.style.height = area.scrollHeight + 5 + "px";
        area.style.maxHeight = 50 + "vh";
    }

    let { visible = $bindable() }: { visible: boolean } = $props();
</script>

<div class="align-vertical-right-row">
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
                                    <div>{part.text}</div>
                                {/if}
                            {/each}
                            {#if i % 2 == 0}
                                <span class="author">You</span>
                            {:else}
                                <span class="author"><Fa icon={faRobot} /> Agent</span>
                            {/if}
                        </div>
                    {/each}
                </div>
                <form
                    class="align-vertical-center-row form"
                    method="POST"
                    use:enhance={async ({ cancel }) => {
                        cancel();
                        if (chat.status != "ready") {
                            return;
                        }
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
                        oninput={resize}></textarea>
                    <button class="user-input-button" type="submit" disabled={chat.status != "ready"}
                        ><Fa icon={faPaperPlane} />
                    </button>
                </form>
            </div>
        </div>
    {/if}
</div>

<style>
    .chatbox-panel {
        border-left: 1px solid var(--text);
        background-color: var(--base);
        min-width: 300px;
    }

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

    .message > div {
        overflow-wrap: anywhere;
        width: fit-content;
        padding: 5px;
        margin-top: 5px;
        margin-bottom: 5px;
    }

    .message:nth-child(odd) {
        align-items: end;
    }

    .message:nth-child(odd) > div {
        border-radius: 20px 20px 0 20px;
        background-color: var(--lavender);
        color: var(--base);
        text-align: left;
    }

    .message:nth-child(even) {
        align-items: start;
    }

    .message:nth-child(even) > div {
        border-radius: 20px 20px 20px 0;
        background-color: var(--rosewater);
        color: var(--base);
        text-align: right;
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

    .chatbox-container {
        background-color: var(--base);
        position: fixed;
        padding: 10px;
        width: 300px;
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
