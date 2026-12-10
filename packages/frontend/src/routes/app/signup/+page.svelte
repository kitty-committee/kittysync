<script lang="ts">
    import Signup from "./Signup.svelte";
    import { resolve } from "$app/paths";
</script>

<nav>
    <div class="top-bar">
        <div class="vertical-flex" style="padding: 10px auto 10px auto;">
            <h1>Signup</h1>
            <div class="horizontal-flex link-bar">
                <a href={resolve("/app")}>Home</a>
            </div>
        </div>
    </div>
</nav>

<br />

<Signup />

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
</style>
