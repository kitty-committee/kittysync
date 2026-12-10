export { default as PrimaryButton } from "./PrimaryButton.svelte";
import type { KittySyncFeatures } from "@kittysync/common";
import { browser } from "$app/env";
import { onMount } from "svelte";
let navbarHeight = $state(0);

export function getNavbarHeight() {
    onMount(() => {
        const header = document.querySelector<HTMLElement>(".site-header");
        if (!header) return;

        navbarHeight = header.clientHeight ?? 0;
        const observer = new ResizeObserver(() => {
            navbarHeight = header.clientHeight ?? 0;
        });

        observer.observe(header);

        return () => {
            observer.disconnect();
        };
    });

    return navbarHeight;
}

let features: KittySyncFeatures = $state({ ai: false });

if (browser) {
    fetch("/api/features")
        .then((r) => r.json())
        .then((data: KittySyncFeatures) => {
            features = data;
        })
        .catch(() => {
            features = { ai: false };
        });
}

export const getFeatures = () => features;
