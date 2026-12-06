/**
 * Public settings. The server writes the ones set in its environment into the
 * page at request time (see server/runtime-config.ts), so one build serves
 * every environment. Falls back to the build-time `VITE_*` value for local
 * development and older images.
 */
function runtime(): Record<string, string> {
    try {
        const el = document.getElementById("commitcv-config");
        return el?.textContent ? JSON.parse(el.textContent) : {};
    } catch {
        return {};
    }
}

const injected = runtime();

export function setting(name: string): string | undefined {
    return (
        injected[name] ||
        (import.meta.env[name] as string | undefined) ||
        undefined
    );
}
