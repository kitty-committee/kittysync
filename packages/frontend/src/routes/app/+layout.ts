import { userDbSchema } from "@kittysync/common";
import type { LayoutLoad } from "./$types";
import { error } from "@sveltejs/kit";

// disable server side rendering for the webapp
export const prerender = false;
export const ssr = false;

export const load: LayoutLoad = async ({ fetch }) => {
    if (window.cookieStore?.get && (await window.cookieStore.get("session")) === null) {
        return { user: undefined };
    }

    const api = await fetch("/api/auth/session?session", { credentials: "include" });

    if (api.status === 401) return { user: undefined };
    if (!api.ok) error(api.status, "Failed to fetch user session");

    const user = userDbSchema.parse(await api.json());

    return { user };
};
