<script lang="ts">
    import { userCredentialsSchema } from "@kittysync/common";
    import ZodIssues from "#lib/ZodIssues.svelte";
    import { match, resolve } from "$app/paths";
    import { enhance } from "$app/forms";
    import { fetchApi } from "#lib";

    import { goto } from "$app/navigation";
    import * as zod from "zod";

    let issues: zod.z.core.$ZodIssue[] = $state([]);

    let error = $state();
</script>

<div class="align-vertical-center-col">
    <form
        method="POST"
        use:enhance={async ({ formData, cancel }) => {
            cancel();
            error = [];
            issues = [];
            const safeParse = userCredentialsSchema.safeParse(Object.fromEntries(formData.entries()));

            if (!safeParse.success) {
                issues = safeParse.error.issues;
                return;
            }

            const response = await fetchApi("auth/session", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify(safeParse.data),
            });

            if (response.status == 401) {
                error = "Invalid password, please try again.";
            } else if (!response.ok) {
                issues = await response.json();
            } else {
                const returnPage = sessionStorage.getItem("return-page");
                if (returnPage === null) await goto(resolve("/app/(authenticated)/documents"));
                else {
                    const matched = await match(returnPage);
                    sessionStorage.removeItem("return-page");
                    // @ts-expect-error - resolve does't realise that id and params are related https://github.com/sveltejs/kit/issues/17552
                    if (matched) goto(resolve(matched.id, matched.params));
                    else goto(resolve("/app/(authenticated)/documents"));
                }
            }
        }}>
        <div class="form-div vertical-flex">
            <h1>Login</h1>
            <br />
            <p>Please enter your details below to login</p>
            <br />

            <p>Did you mean to sign-up instead? Click <a href={resolve("/app/signup")}>here!</a></p>
            <br />

            <div class="input-container vertical-flex">
                <label for="name">Username</label>
                <input type="text" placeholder="Enter Username" name="name" id="name" required />
            </div>
            <br />
            <div class="input-container vertical-flex">
                <label for="password">Password</label>
                <input type="password" placeholder="Enter Password" name="password" id="password" required />
            </div>
            <br />

            <ZodIssues {issues} />
            {error}
            <button class="button" type="submit">Login</button>
        </div>
    </form>
</div>

<style>
    .form-div {
        padding: 30px 20px 20px 40px;
        background-color: var(--base);
        border-width: 1px;
        border-style: solid;
        border-color: var(--text);
    }

    .input-container {
        width: 200px;
    }

    .button {
        min-width: 35px;
        min-height: 35px;
        max-width: 50px;
        max-height: 35px;
        border: none;
        font-size: 1em;
        border-radius: 100%;
        white-space: nowrap;
        background-color: transparent;
    }

    .button:hover {
        background-color: var(--surface0);
    }
</style>
