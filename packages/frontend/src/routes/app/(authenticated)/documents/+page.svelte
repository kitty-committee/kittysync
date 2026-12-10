<script lang="ts">
    import { faFile } from "@fortawesome/free-solid-svg-icons";
    import { getUserCount } from "../+layout.svelte";
    import { invalidate } from "$app/navigation";
    import { resolve } from "$app/paths";
    import ThemePicker from "#lib/ThemePicker.svelte";
    import Fa from "svelte-fa";

    let props = $props();
    let data = $derived(props.data);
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
</script>

<nav>
    <div class="top-bar">
        <div class="vertical-flex" style="padding: 10px auto 10px auto;">
            <div class="horizontal-flex">
                <h1>Documents</h1>
            </div>
            <div class="horizontal-flex link-bar">
                <a href={resolve("/app")}>Home</a>
                <p>Online users: {getUserCount() === -1 ? "???" : getUserCount()}</p>
            </div>
        </div>
        <ThemePicker />
    </div>
</nav>

<main class="main-content">
    <div class="card">
        <h2 class="card-title">Create New Document</h2>
        <form class="create-form" method="POST" onsubmit={createDocument}>
            <input type="text" name="title" placeholder="Enter document title..." required />
            <button class="button" type="submit">Create Document</button>
        </form>
        {#if error}
            <p class="error-message">{error}</p>
        {/if}
    </div>

    <div class="card">
        <h2 class="card-title">
            Documents
            {#if data.summaries.length > 0}
                <span class="badge">{data.summaries.length}</span>
            {/if}
        </h2>
        {#if data.summaries.length === 0}
            <p class="empty-state">No documents yet. Create one above!</p>
        {:else}
            <ul class="document-list">
                {#each data.summaries as summary (summary.id)}
                    <li class="document-item">
                        <a href={resolve(`/app/(authenticated)/documents/[id]`, { id: summary.id })}>
                            <span class="document-icon"><Fa icon={faFile} /></span>
                            <span class="document-title">{summary.title}</span>
                        </a>
                    </li>
                {/each}
            </ul>
        {/if}
    </div>
</main>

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

    .main-content {
        display: flex;
        flex-direction: column;
        gap: 24px;
        max-width: 640px;
        margin: 32px auto;
        padding: 0 16px;
        width: 100%;
    }

    .card {
        background-color: var(--base);
        border: 1px solid var(--overlay0);
        border-radius: 12px;
        padding: 24px;
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
    }

    .card-title {
        display: flex;
        align-items: center;
        gap: 10px;
        margin: 0 0 16px 0;
        font-size: 1.25rem;
        font-weight: 600;
        color: var(--text);
    }

    .badge {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-width: 24px;
        height: 24px;
        padding: 0 8px;
        border-radius: 12px;
        background-color: var(--blue);
        color: var(--mantle);
        font-size: 0.75rem;
        font-weight: 700;
    }

    .create-form {
        flex-wrap: wrap;
        display: flex;
        gap: 10px;
    }

    .create-form input[type="text"] {
        flex: 1;
        padding: 10px 14px;
        border: 1px solid var(--overlay0);
        border-radius: 8px;
        background-color: var(--surface0);
        color: var(--text);
        font-size: 0.9rem;
        outline: none;
        transition: border-color 0.2s ease;
    }

    .create-form input[type="text"]:focus {
        border-color: var(--blue);
    }

    .create-form .button {
        padding: 10px 20px;
        border: none;
        border-radius: 8px;
        background-color: var(--blue);
        color: var(--mantle);
        font-weight: 600;
        cursor: pointer;
        transition: opacity 0.2s ease;
        white-space: nowrap;
    }

    .create-form .button:hover {
        opacity: 0.85;
    }

    .error-message {
        margin: 12px 0 0 0;
        color: var(--red);
        font-size: 0.875rem;
    }

    .empty-state {
        color: var(--subtext0);
        text-align: center;
        padding: 20px 0;
        font-size: 0.9rem;
    }

    .document-list {
        list-style: none;
        margin: 0;
        padding: 0;
        display: flex;
        flex-direction: column;
        gap: 6px;
    }

    .document-item a {
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 12px 14px;
        border-radius: 8px;
        text-decoration: none;
        color: var(--text);
        transition: background-color 0.15s ease;
    }

    .document-item a:hover {
        background-color: var(--overlay0);
    }

    .document-icon {
        font-size: 1.2rem;
        flex-shrink: 0;
    }

    .document-title {
        font-size: 0.95rem;
        word-break: break-word;
    }
</style>
