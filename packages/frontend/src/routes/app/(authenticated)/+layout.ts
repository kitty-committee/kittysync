import type { LayoutLoad } from "./$types";
import { loginRedirect } from "#lib";

export const load: LayoutLoad = async ({ parent, url }) => {
    const { user } = await parent();
    if (!user) await loginRedirect(url.pathname);
    return { user: user! };
};
