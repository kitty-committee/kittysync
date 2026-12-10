<script lang="ts">
    import { resolve } from "$app/paths";
</script>

<svelte:head>
    <title>KittySync Homepage</title>
</svelte:head>

<nav>
    <div class="top-bar">
        <div class="vertical-flex" style="padding: 10px auto 10px auto;">
            <h1>Home Page</h1>
            <div class="horizontal-flex link-bar">
                <a href={resolve("/app/login")}>Login</a>
                <a href={resolve("/app/signup")}>Sign-up</a>
            </div>
        </div>
    </div>
</nav>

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
