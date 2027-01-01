// Site icons refreshed on the server by deploy/goatdash-favicons.py. Optional:
// without the file, the bundled icons and the remote /favicon.ico still apply.
const TIMEOUT_MS = 4_000;
let icons: Record<string, string> | null = null;
let pending: Promise<Record<string, string>> | null = null;

/** Only image data: URIs are accepted, whatever the file says. */
export function parseFavicons(data: unknown): Record<string, string> {
	const out: Record<string, string> = {};
	if (!data || typeof data !== "object") return out;
	for (const [cname, uri] of Object.entries(data)) {
		if (typeof uri === "string" && uri.startsWith("data:image/")) out[cname] = uri;
	}
	return out;
}

function load() {
	pending ??= fetch("favicons.json", { cache: "no-cache", signal: AbortSignal.timeout(TIMEOUT_MS) })
		.then((r) => (r.ok ? r.json() : null))
		.catch(() => null)
		.then((data) => (icons = parseFavicons(data)));
	return pending;
}

/** Calls `use` with the refreshed icon of `cname`, or undefined if there is none. */
export function withFavicon(cname: string, use: (uri: string | undefined) => void) {
	if (icons) use(icons[cname]);
	else load().then((m) => use(m[cname]));
}
