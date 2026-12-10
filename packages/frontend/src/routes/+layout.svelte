<script lang="ts">
    import favicon from "#lib/assets/favicon.svg";
    import type { LayoutProps } from "./$types";
    import { onMount } from "svelte";
    import "greset/greset.css";
    import "#lib/style.scss";

    let { children }: LayoutProps = $props();

    onMount(() => {
        document.documentElement.setAttribute("data-theme", localStorage.getItem("theme") ?? "macchiato");
    });
</script>

<svelte:head>
    <link rel="icon" href={favicon} />
</svelte:head>

{@render children()}
