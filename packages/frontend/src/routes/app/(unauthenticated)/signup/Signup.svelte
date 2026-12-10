<script lang="ts">
    import { userCredentialsSchema } from "@kittysync/common";
    import PrimaryButton from "#lib/PrimaryButton.svelte";
    import ZodIssues from "#lib/ZodIssues.svelte";
    import { resolve } from "$app/paths";
    import { enhance } from "$app/forms";
    import Card from "#lib/Card.svelte";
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

    let error = $state<string | null>(null);
</script>

<svelte:head>
    <title>Sign-up - KittySync</title>
</svelte:head>

<main class="main-content">
    <Card title="Sign-up">
        <p class="subtitle">Please enter your details below to sign-up</p>

        <p class="link-text">
            Did you mean to login instead? Click <a href={resolve("/app/(unauthenticated)/login")}>here!</a>
        </p>

        <form
            method="POST"
            use:enhance={async ({ formData, cancel }) => {
                cancel();
                error = null;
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
                    await goto(resolve("/app/(unauthenticated)/login"));
                }
            }}>
            <div class="input-group">
                <label for="name">Username</label>
                <input type="text" placeholder="Enter Username" name="name" id="name" required />
            </div>

            <div class="input-group">
                <label for="password">Password</label>
                <input type="password" placeholder="Enter Password" name="password" id="password" required />
            </div>

            <div class="input-group">
                <label for="repeatPassword">Repeat password</label>
                <input
                    type="password"
                    placeholder="Enter Password"
                    name="repeatPassword"
                    id="repeatPassword"
                    required />
            </div>

            <ZodIssues {issues} />
            {#if error}
                <p class="error-message">{error}</p>
            {/if}

            <div class="button-group">
                <PrimaryButton type="button" onclick={() => goto(resolve("/app/(unauthenticated)/login"))}
                    >Cancel</PrimaryButton>
                <PrimaryButton type="submit">Sign Up</PrimaryButton>
            </div>
        </form>
    </Card>
</main>

<style>
    .main-content {
        display: flex;
        flex-direction: column;
        gap: 24px;
        max-width: 440px;
        margin: 48px auto;
        padding: 0 16px;
        width: 100%;
    }

    .subtitle {
        color: var(--subtext0);
        margin: 0 0 12px 0;
        font-size: 0.9rem;
    }

    .link-text {
        margin: 0 0 20px 0;
        font-size: 0.875rem;
    }

    .link-text a {
        font-weight: 500;
    }

    .input-group {
        margin-bottom: 16px;
    }

    .input-group label {
        display: block;
        margin-bottom: 6px;
        font-size: 0.875rem;
        font-weight: 500;
        color: var(--text);
    }

    .input-group input {
        width: 100%;
        padding: 10px 14px;
        border: 1px solid var(--overlay0);
        border-radius: 8px;
        background-color: var(--surface0);
        color: var(--text);
        font-size: 0.9rem;
        outline: none;
        transition: border-color 0.2s ease;
        box-sizing: border-box;
    }

    .input-group input:focus {
        border-color: var(--blue);
    }

    .error-message {
        margin: 12px 0 0 0;
        color: var(--red);
        font-size: 0.875rem;
    }

    .button-group {
        display: flex;
        gap: 10px;
        margin-top: 8px;
    }
</style>
