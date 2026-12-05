import { afterEach, describe, expect, it, vi } from "vitest";

async function load(json?: string) {
    vi.resetModules();
    vi.stubGlobal("document", {
        getElementById: (id: string) =>
            json && id === "commitcv-config" ? { textContent: json } : null,
    });
    return import("./config");
}

afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
});

describe("setting", () => {
    it("reads what the server injected", async () => {
        const { setting } = await load('{"VITE_UMAMI_ID":"runtime"}');
        expect(setting("VITE_UMAMI_ID")).toBe("runtime");
    });

    it("prefers the injected value over the build-time one", async () => {
        vi.stubEnv("VITE_UMAMI_ID", "build");
        const { setting } = await load('{"VITE_UMAMI_ID":"runtime"}');
        expect(setting("VITE_UMAMI_ID")).toBe("runtime");
    });

    it("falls back to the build-time value", async () => {
        vi.stubEnv("VITE_UMAMI_ID", "build");
        const { setting } = await load();
        expect(setting("VITE_UMAMI_ID")).toBe("build");
    });

    it("is undefined when neither is set, and survives bad JSON", async () => {
        const { setting } = await load("{not json");
        expect(setting("VITE_TEMPLATE_REPO_URL")).toBeUndefined();
    });
});
