<script lang="ts">
    import SiteHeader from "#lib/SiteHeader.svelte";
    import Signup from "./Signup.svelte";
    import { resolve } from "$app/paths";
</script>

{#snippet actions()}
    <a href={resolve("/app")}>Home</a>
{/snippet}

<SiteHeader title="Signup" {actions} />
<br />

<Signup />
