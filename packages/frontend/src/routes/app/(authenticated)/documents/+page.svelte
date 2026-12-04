<script lang="ts">
    import { awarenessStateSchema, GLOBAL_PRESENCE_DOCUMENT } from "@kittysync/common";
    import { HocuspocusProvider } from "@hocuspocus/provider";
    import { invalidate } from "$app/navigation";
    import { onDestroy, onMount } from "svelte";
    import { resolve } from "$app/paths";
    let props = $props();
    let data = $derived(props.data);
    let user = $derived(props.data.user);
    let error = $state<string | null>(null);

    /**
        Create a new document.
        @param event - The submit event from the form.
        will prevent the default form submission and send a POST request to create a new document.

    */
    async function createDocument(event: SubmitEvent) {
        event.preventDefault();

        const form = event.currentTarget as HTMLFormElement;
        const formData = new FormData(form);
        const title = formData.get("title") as string;
        error = null;
        try {
            const response = await fetch("/api/documents", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({ title }),
            });

            if (response.ok) {
                // Document created successfully, reload the page to show the new document
                await invalidate("/api/documents");
            } else {
                console.error("Failed to create document");
                error = "Failed to create document";
            }
        } catch (err) {
            console.error("Error creating document:", err);
            error = "Error creating document" + String(err);
        }
    }

    let userCount = $state(0);

    onMount(() => {
        const provider = new HocuspocusProvider({
            url: "/api/collaboration",
            name: GLOBAL_PRESENCE_DOCUMENT,

            onAwarenessUpdate({ states }) {
                userCount = provider.awareness === null ? -1 : provider.awareness.states.size;
                console.log(provider.awareness!.states);
                console.log(states);
            },

            onDisconnect() {
                userCount = -1;
            },
        });

        provider.on("open", () => {
            const awareness = provider.awareness;
            if (awareness != null) {
                const localState = awareness.getLocalState();
                if (localState != null && awarenessStateSchema.safeParse(localState).success) {
                    awareness.setLocalState(localState);
                }
            }
        });

        provider.attach();
        provider.setAwarenessField("user", user);

        onDestroy(() => {
            provider.destroy();
        });
    });
</script>

<nav>
    <div class="top-bar">
        <div class="vertical-flex" style="padding: 10px auto 10px auto;">
            <div class="horizontal-flex">
                <h1>Available Documents</h1>
            </div>
            <div class="horizontal-flex link-bar">
                <a href={resolve("/app")}>Home</a>
                <p>Online users: {userCount === -1 ? "???" : userCount}</p>
            </div>
        </div>
    </div>
</nav>
<div class="align-vertical-center-col">
    <div class="form-div vertical-flex">
        <form class="vertical-flex" method="POST" onsubmit={createDocument}>
            <input type="text" name="title" placeholder="Document Title" required />
            <button class="button" type="submit">Create Document</button>
        </form>
        <br />

        {error}

        <ul>
            {#each data.summaries as summary (summary.id)}
                <li>
                    <a href={resolve(`/app/(authenticated)/documents/[id]`, { id: summary.id })}> {summary.title}</a>
                </li>
            {/each}
        </ul>
    </div>
</div>

<style>
    .top-bar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 10px 0px 0px 10px;
    }

    .link-bar {
        padding: 10px 5px 10px 5px;
    }

    .horizontal-flex {
        gap: 20px;
    }
    .form-div {
        padding: 30px 20px 20px 40px;
        background-color: var(--base);
        border-width: 1px;
        border-style: solid;
        border-color: var(--text);
        width: 500px;
    }

    .button {
        min-width: 35px;
        min-height: 35px;
        max-width: 130px;
        max-height: 35px;
        border: none;
        font-size: 1em;
        border-radius: 15px;
        white-space: nowrap;
        background-color: transparent;
    }

    .button:hover {
        background-color: var(--surface0);
    }
</style>
