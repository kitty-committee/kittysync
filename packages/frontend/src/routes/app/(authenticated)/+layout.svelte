<script module lang="ts">
    let userCount = $state(0);
    export const getUserCount = () => userCount;
</script>

<script lang="ts">
    import { awarenessStateSchema, GLOBAL_PRESENCE_DOCUMENT } from "@kittysync/common";
    import { HocuspocusProvider } from "@hocuspocus/provider";
    import { onDestroy, onMount } from "svelte";

    let { data, children } = $props();
    let user = $derived(data.user);

    onMount(() => {
        const provider = new HocuspocusProvider({
            url: "/api/collaboration",
            name: GLOBAL_PRESENCE_DOCUMENT,

            onAwarenessUpdate({ states }) {
                userCount = new Set(
                    Object.values(states).map((state) => {
                        return awarenessStateSchema.safeParse(state).data?.user.id;
                    }),
                ).size;
            },

            onDisconnect() {
                userCount = -1;
            },
        });

        provider.on("open", () => {
            const awareness = provider.awareness;
            if (awareness != null) {
                const localState = awareness.getLocalState();
                if (localState != null && awarenessStateSchema.safeParse(localState).success) {
                    awareness.setLocalState(localState);
                }
            }
        });

        provider.attach();
        provider.setAwarenessField("user", user);

        onDestroy(() => {
            provider.destroy();
        });
    });
</script>

{@render children()}
