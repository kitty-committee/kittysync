import { expect, test, type BrowserContext, type Locator, type Page, type WebSocketRoute } from "@playwright/test";
import { createDocument, createIdentity, type TestIdentity } from "../../src/layer-2/backend-fixtures.ts";
import { createRandomSource } from "../../src/seeded-random.ts";
import { chaosConfig } from "../../src/config.ts";

const baseUrl = process.env["CHAOS_BASE_URL"] ?? "http://127.0.0.1:5173";

async function addSessionCookie(context: BrowserContext, identity: TestIdentity): Promise<void> {
    await context.addCookies([
        {
            name: "session",
            value: identity.cookie.slice("session=".length),
            url: baseUrl,
            sameSite: "Strict",
        },
    ]);
}

async function openEditor(page: Page, documentId: string): Promise<void> {
    await page.goto("/");
    const sessionStatus = await page.evaluate(async () => {
        const response = await fetch("/api/auth/session?session");
        return response.status;
    });
    if (sessionStatus !== 200) {
        throw new Error(`Browser session cookie was not accepted: HTTP ${sessionStatus}`);
    }

    await page.goto(`/app/documents/${documentId}`);
    const editButton = page.getByTitle("Change Between Edit and View Mode");
    await expect(editButton).toBeEnabled();
    await expect(page.locator(".site-header")).toContainText("Connected");
    await editButton.click();
    await expect(page.locator(".view-element [contenteditable='true']")).toBeVisible();
}

async function readEditorText(editor: Locator): Promise<string> {
    return editor.evaluate((element) => {
        const clone = element.cloneNode(true) as HTMLElement;
        clone.querySelectorAll(".collaboration-carets__caret").forEach((caret) => caret.remove());
        return clone.innerText;
    });
}

test("two browser clients converge through latency and offline edits", async ({ browser }, testInfo) => {
    const seed = chaosConfig.seed;
    await testInfo.attach("chaos-seed.txt", {
        body: `FC_SEED=${seed}\n`,
        contentType: "text/plain",
    });
    console.info(`[chaos] browser FC_SEED=${seed}`);

    const suffix = `${seed}-${process.pid}`;
    const [firstIdentity, secondIdentity] = await Promise.all([
        createIdentity(baseUrl, `chaos-e2e-${suffix}-one`),
        createIdentity(baseUrl, `chaos-e2e-${suffix}-two`),
    ]);
    const documentId = await createDocument(baseUrl, firstIdentity.cookie, "Browser chaos convergence");

    const firstContext = await browser.newContext();
    const secondContext = await browser.newContext();
    const contexts = [
        { context: firstContext, identity: firstIdentity, seedOffset: 11 },
        { context: secondContext, identity: secondIdentity, seedOffset: 23 },
    ];

    try {
        for (const { context, identity } of contexts) {
            await addSessionCookie(context, identity);
        }

        const pages = await Promise.all(contexts.map(({ context }) => context.newPage()));
        let _offlineRoute: WebSocketRoute | undefined;
        let offlineServer: WebSocketRoute | undefined;
        for (const [index, page] of pages.entries()) {
            const client = contexts[index];
            if (client === undefined) throw new Error(`Missing browser context for page ${index}`);
            const random = createRandomSource(seed + client.seedOffset);
            await page.routeWebSocket("**/api/collaboration", (webSocket) => {
                if (index === 0) _offlineRoute = webSocket;
                const server = webSocket.connectToServer();
                if (index === 0) offlineServer = server;
                let closed = false;
                const pendingSends = new Set<ReturnType<typeof setTimeout>>();
                const closePeer = (peer: WebSocketRoute) => (code: number | undefined, reason: string | undefined) => {
                    if (closed) return;
                    closed = true;
                    for (const timeout of pendingSends) clearTimeout(timeout);
                    pendingSends.clear();
                    void peer.close({
                        ...(code === undefined ? {} : { code }),
                        ...(reason === undefined ? {} : { reason }),
                    });
                };
                const sendAfterDelay = (send: () => void, delay: number) => {
                    const timeout = setTimeout(() => {
                        pendingSends.delete(timeout);
                        if (!closed) send();
                    }, delay);
                    pendingSends.add(timeout);
                };

                webSocket.onClose(closePeer(server));
                server.onClose(closePeer(webSocket));
                webSocket.onMessage((message) => {
                    sendAfterDelay(() => server.send(message), random.integer(5, 25));
                });
                server.onMessage((message) => {
                    sendAfterDelay(() => webSocket.send(message), random.integer(5, 25));
                });
            });
        }

        await Promise.all(pages.map((page) => openEditor(page, documentId)));
        const editors = pages.map((page) => page.locator(".view-element [contenteditable='true']"));
        const [firstEditor, secondEditor] = editors;
        if (firstEditor === undefined || secondEditor === undefined) {
            throw new Error("Expected two browser editors");
        }

        await Promise.all([firstEditor.fill("alpha"), secondEditor.fill("beta")]);
        await expect
            .poll(async () => {
                const [firstText, secondText] = await Promise.all([
                    readEditorText(firstEditor),
                    readEditorText(secondEditor),
                ]);
                return {
                    converged: firstText === secondText,
                    hasAlpha: firstText.includes("alpha") && secondText.includes("alpha"),
                    hasBeta: firstText.includes("beta") && secondText.includes("beta"),
                    firstText,
                    secondText,
                };
            })
            .toMatchObject({ converged: true, hasAlpha: true, hasBeta: true });

        // Close the server-side connection to force disconnection before going offline
        if (offlineServer === undefined) throw new Error("First browser WebSocket server was not created");
        await offlineServer.close({ code: 1000, reason: "simulated offline edit" });
        // Now go offline to prevent reconnection and trigger the offline event
        await firstContext.setOffline(true);
        await expect(pages[0].locator(".site-header")).toContainText("Disconnected");
        await Promise.all([
            firstEditor.press("End").then(() => firstEditor.pressSequentially(" offline-only")),
            secondEditor.press("End").then(() => secondEditor.pressSequentially(" online-only")),
        ]);
        await expect(pages[0].locator(".site-header")).toContainText("Disconnected");
        await firstContext.setOffline(false);

        await expect
            .poll(async () => {
                const [firstText, secondText] = await Promise.all([
                    readEditorText(firstEditor),
                    readEditorText(secondEditor),
                ]);
                return (
                    firstText === secondText && firstText.includes("offline-only") && firstText.includes("online-only")
                );
            })
            .toBe(true);
    } finally {
        await Promise.all(contexts.map(({ context }) => context.close()));
    }
});
