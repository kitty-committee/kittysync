import type { LayoutLoad } from "./$types";
import { goto } from "$app/navigation";
import { resolve } from "$app/paths";

export const load: LayoutLoad = async ({ parent }) => {
    const { user } = await parent();
    if (user) goto(resolve("/app/(authenticated)/documents"));

    return { user };
};
