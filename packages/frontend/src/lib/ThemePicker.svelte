<script lang="ts">
    import { onMount } from "svelte";

    type Theme = "latte" | "frappe" | "macchiato" | "mocha";

    const themes: { value: Theme; label: string; emoji: string }[] = [
        { value: "latte", label: "Latte", emoji: "🌻" },
        { value: "frappe", label: "Frappé", emoji: "🪴" },
        { value: "macchiato", label: "Macchiato", emoji: "🌺" },
        { value: "mocha", label: "Mocha", emoji: "🌿" },
    ];

    let currentTheme = $state<Theme>("macchiato");
    let activeIndex = $derived(themes.findIndex((theme) => theme.value === currentTheme));

    onMount(() => {
        const savedTheme = localStorage.getItem("theme");
        const activeTheme =
            themes.find((theme) => theme.value === savedTheme)?.value ??
            themes.find((theme) => theme.value === document.documentElement.dataset["theme"])?.value;

        if (activeTheme) currentTheme = activeTheme;
    });

    function selectTheme(theme: Theme) {
        currentTheme = theme;
        localStorage.setItem("theme", theme);
        document.documentElement.setAttribute("data-theme", theme);
    }
</script>

<div
    class="theme-picker"
    role="group"
    aria-label="Choose a color theme"
    style:--active-offset={`${activeIndex * 40}px`}
>
    <span class="theme-thumb" aria-hidden="true"></span>
    {#each themes as theme (theme.value)}
        <button
            type="button"
            class="theme-button"
            aria-label={`Use ${theme.label} theme`}
            aria-pressed={currentTheme === theme.value}
            title={`${theme.label} theme`}
            onclick={() => selectTheme(theme.value)}
        >
            <span aria-hidden="true">{theme.emoji}</span>
        </button>
    {/each}
</div>

<style>
    .theme-picker {
        position: relative;
        isolation: isolate;
        display: grid;
        grid-template-columns: repeat(4, 40px);
        align-items: center;
        width: fit-content;
        padding: 4px;
        border: 1px solid var(--overlay0);
        border-radius: 12px;
        background-color: var(--surface0);
    }

    .theme-thumb {
        position: absolute;
        z-index: 0;
        top: 5px;
        bottom: 5px;
        left: 5px;
        width: 40px;
        border: 1px solid var(--mauve);
        border-radius: 8px;
        background-color: var(--surface1);
        transition: transform 0.24s cubic-bezier(0.2, 0.8, 0.2, 1);
        transform: translateX(var(--active-offset));
    }

    .theme-button {
        position: relative;
        z-index: 1;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 40px;
        height: 40px;
        border: 0;
        border-radius: 8px;
        background-color: transparent;
        cursor: pointer;
        font-size: 1.25rem;
    }

    .theme-button:hover {
        background-color: color-mix(in srgb, var(--surface1) 60%, transparent);
    }

    .theme-button:focus-visible {
        outline: 2px solid var(--mauve);
        outline-offset: 2px;
    }

    @media (prefers-reduced-motion: reduce) {
        .theme-thumb {
            transition: none;
        }
    }
</style>
