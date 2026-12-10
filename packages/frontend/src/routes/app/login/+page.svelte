<script lang="ts">
    import SiteHeader from "#lib/SiteHeader.svelte";
    import { resolve } from "$app/paths";
    import Login from "./Login.svelte";
</script>

{#snippet actions()}
    <a href={resolve("/app")}>Home</a>
{/snippet}

<SiteHeader title="Login" {actions} />
<br />

<Login />
