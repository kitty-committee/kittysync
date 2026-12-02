import { onMount } from "svelte";
let navbarHeight = $state(0);

export function getNavbarHeight() {
    onMount(() => {
        const navbar = document.querySelector("nav");
        if (!navbar) return;

        navbarHeight = navbar.clientHeight ?? 0;
        const observer = new ResizeObserver(() => {
            navbarHeight = navbar.clientHeight ?? 0;
        });

        observer.observe(navbar);

        return () => {
            observer.disconnect();
        };
    });

    return navbarHeight;
}
