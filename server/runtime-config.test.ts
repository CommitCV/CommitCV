import { describe, expect, it } from "vitest";
import { createApp } from "./app.ts";
import { injectRuntimeConfig } from "./runtime-config.ts";

const html = "<html><head><title>x</title></head><body></body></html>";

function config(page: string): Record<string, string> {
    const match = page.match(
        /<script type="application\/json" id="commitcv-config">(.*?)<\/script>/,
    );
    return JSON.parse(match![1]);
}

describe("injectRuntimeConfig", () => {
    it("writes the allowlisted settings into the head", () => {
        const page = injectRuntimeConfig(html, {
            VITE_TEMPLATE_REPO_URL: "https://github.com/CommitCV/resume",
            VITE_GITHUB_BOT_ID: "42",
        });
        expect(page.indexOf("commitcv-config")).toBeLessThan(
            page.indexOf("</head>"),
        );
        expect(config(page)).toEqual({
            VITE_TEMPLATE_REPO_URL: "https://github.com/CommitCV/resume",
            VITE_GITHUB_BOT_ID: "42",
        });
    });

    it("never exposes anything outside the allowlist", () => {
        const page = injectRuntimeConfig(html, {
            SESSION_SECRET: "hunter2",
            OAUTH_GITHUB_CLIENT_SECRET: "shh",
            VITE_UMAMI_ID: "abc",
        });
        expect(page).not.toContain("hunter2");
        expect(page).not.toContain("shh");
        expect(config(page)).toEqual({ VITE_UMAMI_ID: "abc" });
    });

    it("cannot be broken out of the script tag", () => {
        const page = injectRuntimeConfig(html, {
            VITE_UMAMI_DOMAINS: "</script><script>alert(1)</script>",
        });
        expect(page).not.toContain("<script>alert");
        expect(config(page).VITE_UMAMI_DOMAINS).toBe(
            "</script><script>alert(1)</script>",
        );
    });

    it("omits unset and empty values", () => {
        expect(
            config(injectRuntimeConfig(html, { VITE_UMAMI_URL: "" })),
        ).toEqual({});
    });
});

describe("the served page", () => {
    const server = createApp({ distDir: "./server/test-dist" });

    it.each(["/", "/index.html", "/editor"])(
        "%s carries the config",
        async (path) => {
            process.env.VITE_TEMPLATE_REPO_URL = "https://example.test/tpl";
            try {
                const body = await (await server.request(path)).text();
                expect(body).toContain("index-html");
                expect(config(body).VITE_TEMPLATE_REPO_URL).toBe(
                    "https://example.test/tpl",
                );
            } finally {
                delete process.env.VITE_TEMPLATE_REPO_URL;
            }
        },
    );
});
