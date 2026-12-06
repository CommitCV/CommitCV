/**
 * Settings the browser needs but that must not be baked into the image, so one
 * build serves every environment. Public values only: this is a fixed
 * allowlist, never the whole env, and nothing here is secret.
 */
export const RUNTIME_KEYS = [
    "VITE_UMAMI_URL",
    "UMAMI_URL",
    "VITE_UMAMI_ID",
    "UMAMI_ID",
    "VITE_UMAMI_WEBSITE_ID",
    "UMAMI_WEBSITE_ID",
    "VITE_UMAMI_DOMAINS",
    "UMAMI_DOMAINS",
    "VITE_GITHUB_BOT_ID",
    "VITE_GITHUB_APP_SLUG",
    "VITE_TEMPLATE_REPO_URL",
    "VITE_CODEBERG_TEMPLATE_URL",
] as const;

export const CONFIG_ELEMENT_ID = "commitcv-config";

/**
 * Adds the settings to the page as a JSON data block. A `type=application/json`
 * script is never executed, so the CSP (no inline scripts) is untouched.
 * `<` is escaped so a value can never close the tag.
 */
export function injectRuntimeConfig(
    html: string,
    env: Record<string, string | undefined> = process.env,
): string {
    const config: Record<string, string> = {};
    for (const key of RUNTIME_KEYS) {
        if (env[key]) config[key] = env[key];
    }
    const json = JSON.stringify(config).replace(/</g, "\\u003c");
    const tag = `<script type="application/json" id="${CONFIG_ELEMENT_ID}">${json}</script>`;
    return html.includes("</head>")
        ? html.replace("</head>", () => `${tag}</head>`)
        : tag + html;
}
