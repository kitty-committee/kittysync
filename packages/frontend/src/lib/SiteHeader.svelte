<script lang="ts">
    import logo from "#lib/assets/favicon.svg";
    import type { Snippet } from "svelte";

    type Props = {
        title?: string;
        actions?: Snippet;
        toolbar?: Snippet;
    };

    let { title, actions, toolbar }: Props = $props();
</script>

<header class="site-header">
    <div class="header-inner">
        <div class="brand-title-group">
            <h1 class="page-title">
                <img class="brand-logo" src={logo} alt="" width="32" height="32" />
                KittySync {#if title}
                    - {title}{/if}
            </h1>
        </div>
        <div class="actions">
            {@render actions?.()}
        </div>
    </div>
    {#if toolbar}
        <div class="toolbar">
            <div class="toolbar-inner">
                {@render toolbar()}
            </div>
        </div>
    {/if}
</header>

<style>
    .site-header {
        position: sticky;
        z-index: 100;
        top: 0;
        width: 100%;
        border-bottom: 1px solid var(--surface0);
        background-color: var(--base);
    }

    .header-inner {
        box-sizing: border-box;
        display: flex;
        align-items: center;
        gap: 1rem;
        width: min(1160px, calc(100% - 3rem));
        min-height: 76px;
        margin: 0 auto;
    }

    .brand-title-group {
        display: flex;
        flex: 0 1 auto;
        align-items: center;
        gap: 0.75rem;
        min-width: 0;
    }

    .page-title {
        min-width: 0;
        margin: 0;
        color: var(--text);
        font-size: 1.15rem;
        font-weight: 700;
        display: flex;
        align-items: center;
        overflow-wrap: anywhere;
    }

    .brand-logo {
        width: 32px;
        height: 32px;
        margin-right: 0.5rem;
        object-fit: contain;
        vertical-align: middle;
    }

    .actions {
        display: flex;
        flex: 1 1 auto;
        align-items: center;
        justify-content: flex-end;
        gap: 1rem;
        min-width: 0;
        flex-wrap: wrap;
    }

    .actions :global(a) {
        color: var(--text);
        font-weight: 600;
        text-decoration: none;
    }

    .actions :global(a:hover) {
        color: var(--blue);
    }

    .actions :global(h1) {
        margin: 0;
        color: var(--text);
        font-size: 1.15rem;
        font-weight: 700;
        line-height: 1.2;
    }

    .actions :global(p) {
        margin: 0;
        color: var(--subtext0);
    }

    .actions :global(.primary-action) {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-height: 42px;
        padding: 0.55rem 0.9rem;
        border: 1px solid transparent;
        border-radius: 0.65rem;
        background: var(--blue);
        color: var(--crust);
        font-weight: 700;
        text-decoration: none;
        transition:
            background-color 150ms ease,
            transform 150ms ease;
    }

    .actions :global(.primary-action:hover) {
        background: var(--mauve);
        color: var(--crust);
        transform: translateY(-1px);
    }

    .toolbar {
        border-top: 1px solid var(--surface0);
    }

    .toolbar-inner {
        box-sizing: border-box;
        width: min(1160px, calc(100% - 3rem));
        margin: 0 auto;
        padding: 0.5rem 0;
    }

    :global(.site-header a:focus-visible),
    :global(.site-header button:focus-visible) {
        outline: 3px solid var(--peach);
        outline-offset: 3px;
        border-radius: 0.25rem;
    }

    @media (max-width: 760px) {
        .header-inner {
            width: calc(100% - 2rem);
            padding: 0.75rem 0;
            flex-wrap: wrap;
        }

        .actions {
            flex-basis: 100%;
            justify-content: flex-start;
        }

        .toolbar-inner {
            width: calc(100% - 2rem);
        }
    }

    @media (max-width: 480px) {
        .header-inner {
            gap: 0.75rem;
        }

        .actions {
            gap: 0.75rem;
        }
    }
</style>
