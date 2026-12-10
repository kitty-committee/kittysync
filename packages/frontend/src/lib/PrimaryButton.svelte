<script lang="ts">
    import type { Snippet } from 'svelte';
    import type { HTMLButtonAttributes } from 'svelte/elements';

    interface Props extends HTMLButtonAttributes {
        type?: 'button' | 'submit';
        children?: Snippet;
    }

    let { type = 'button', children, ...rest }: Props = $props();
</script>

<button type={type} class="primary-button" {...rest}>
    {@render children?.()}
</button>

<style>
    .primary-button {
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

    .primary-button:hover {
        opacity: 0.85;
    }
</style>
