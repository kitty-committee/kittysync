<script lang="ts">
    import SiteHeader from "#lib/SiteHeader.svelte";
    import { resolve } from "$app/paths";
    import { page } from "$app/state";
</script>

<svelte:head>
    <title>
        {page.status === 404 ? "404 — Page not found" : `${page.status} — Something went wrong`} | KittySync
    </title>
    <meta name="robots" content="noindex, nofollow" />
</svelte:head>

<SiteHeader />

<main>
    <section class="error-card" aria-labelledby="error-title">
        <p class="status">HTTP {page.status}</p>
        <h1 id="error-title">{page.status === 404 ? "Page not found" : "Something went wrong"}</h1>
        <p class="message">{page.error?.message ?? "Please try again later."}</p>
        <a class="home-link" href={resolve("/")}>Go to homepage</a>
    </section>
</main>

<style>
    main {
        box-sizing: border-box;
        display: grid;
        min-height: calc(100vh - 77px);
        min-height: calc(100svh - 77px);
        place-items: center;
        padding: clamp(2rem, 7vh, 5rem) 1rem;
    }

    .error-card {
        box-sizing: border-box;
        width: min(100%, 38rem);
        padding: clamp(1.75rem, 6vw, 3rem);
        border: 1px solid var(--surface0);
        border-radius: 1rem;
        background: var(--base);
        text-align: center;
    }

    .status {
        margin: 0 0 0.75rem;
        color: var(--text);
        font-size: 0.85rem;
        font-weight: 750;
        letter-spacing: 0.12em;
        text-transform: uppercase;
    }

    h1 {
        margin: 0;
        color: var(--text);
        font-size: clamp(2rem, 7vw, 3rem);
        font-weight: 750;
        letter-spacing: -0.045em;
        line-height: 1.1;
        overflow-wrap: anywhere;
    }

    .message {
        margin: 1.25rem 0 2rem;
        color: var(--text);
        font-size: 1.05rem;
        line-height: 1.7;
        overflow-wrap: anywhere;
    }

    .home-link {
        display: inline-flex;
        min-height: 48px;
        align-items: center;
        justify-content: center;
        padding: 0.7rem 1.2rem;
        border-radius: 0.65rem;
        background: var(--blue);
        color: var(--crust);
        font-size: 1.2rem;
        font-weight: 700;
        text-decoration: none;
        transition:
            background-color 150ms ease,
            transform 150ms ease;
    }

    .home-link:hover {
        transform: translateY(-1px);
        background: var(--mauve);
    }

    .home-link:focus-visible {
        outline: 3px solid var(--text);
        outline-offset: 4px;
    }
</style>
