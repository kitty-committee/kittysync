import type { DocumentDb } from "@kittysync/common";
import type { PageLoad } from "./$types";
import { error } from "@sveltejs/kit";
import { fetchApi } from "#lib";

export const load: PageLoad = async ({ params, fetch }) => {
    const response = await fetchApi(fetch, `documents/${params.id}`);
    switch (response.status) {
        case 200:
            break;
        case 404:
            throw error(404, "Document not found");
        case 422:
            throw error(422, "Invalid document ID");
        default:
            throw error(500, "Failed to fetch document");
    }

    const data = (await response.json()) as DocumentDb[];
    if (data.length != 1) {
        error(500, "Failed to fetch document");
    }

    return {
        document: data[0],
    };
};
