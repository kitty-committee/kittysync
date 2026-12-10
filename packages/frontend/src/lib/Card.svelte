<script lang="ts">
    import type { Snippet } from 'svelte';

    interface Props {
        title: string;
        badge?: number;
        children?: Snippet;
    }

    let { title, badge, children }: Props = $props();
</script>

<div class="card">
    <h2 class="card-title">
        {title}
        {#if badge !== undefined && badge > 0}
            <span class="badge">{badge}</span>
        {/if}
    </h2>
    {@render children?.()}
</div>

<style>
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
</style>
