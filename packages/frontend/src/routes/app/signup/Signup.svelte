<script lang="ts">
    import { userCredentialsSchema } from "@kittysync/common";
    import ZodIssues from "#lib/ZodIssues.svelte";
    import { resolve } from "$app/paths";
    import { enhance } from "$app/forms";
    import { fetchApi } from "#lib";

    import { goto } from "$app/navigation";
    import * as zod from "zod";

    let issues: zod.z.core.$ZodIssue[] = $state([]);

    const userSchema = zod
        .object({
            repeatPassword: userCredentialsSchema.shape.password,
        })
        .and(userCredentialsSchema)
        .refine((data) => data.password === data.repeatPassword, {
            message: "Passwords do not match",
            path: ["repeatPassword"],
        })
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        .transform(({ repeatPassword, ...rest }) => rest);

    let error = $state();
</script>

<div class="align-vertical-center-col">
    <form
        method="POST"
        use:enhance={async ({ formData, cancel }) => {
            cancel();
            error = [];
            issues = [];
            const safeParse = userSchema.safeParse(Object.fromEntries(formData.entries()));

            if (!safeParse.success) {
                issues = safeParse.error.issues;
                return;
            }

            const response = await fetchApi("auth/user", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify(safeParse.data),
            });

            if (response.status == 409) {
                error = "Account with that username already created, please use another username.";
            } else if (!response.ok) {
                issues = await response.json();
            } else {
                await goto(resolve("/app/login"));
            }
        }}>
        <div class="form-div vertical-flex">
            <h1>Sign-up</h1>
            <br />
            <p>Please enter your details below to sign-up</p>
            <br />

            <p>Did you mean to login instead? Click <a href={resolve("/app/login")}>here!</a></p>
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

            <div class="input-container vertical-flex">
                <label for="repeatPassword">Repeat password</label>
                <input
                    type="password"
                    placeholder="Enter Password"
                    name="repeatPassword"
                    id="repeatPassword"
                    required />
            </div>
            <br />

            <ZodIssues {issues} />
            {error}
            <button type="button" class="button" onclick={() => goto(resolve("/app/login"))}>Cancel</button>
            <button type="submit" class="button">Sign Up</button>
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
