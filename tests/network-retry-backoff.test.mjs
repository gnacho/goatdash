// A cross-origin redirect that the browser refuses (ERR_INVALID_REDIRECT, seen
// on the legacy ghostbird site, issue #90) surfaces as a plain `TypeError:
// Failed to fetch`, the same error a momentary outage produces. The client
// retried every TypeError twice, so a permanently broken site added ~1.8s of
// pure waiting to every home refresh. The first failure per base is still
// retried; after that the base is left alone until it answers again.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";

const source = readFileSync(new URL("../src/api.ts", import.meta.url), "utf8")
	.replace(/^import .*$/gm, "")
	.replace(/^export /gm, "")
	.replace(/^/, `
const isSafeHostname = () => true;
const isSafeBaseUrl = () => true;
const CACHE_PREFIX = "gc:";
const CACHE_TTL_MS = 60000;
const t = (k) => k;
`) + "\nexport { APIClient };\n";
const compiled = ts.transpileModule(source, {
	compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
});
const moduleUrl = `data:text/javascript;base64,${Buffer.from(compiled.outputText).toString("base64")}`;

globalThis.window = globalThis;
globalThis.location = { origin: "https://dash.example" };
globalThis.localStorage = {
	_d: new Map(),
	get length() { return this._d.size; },
	key(i) { return [...this._d.keys()][i] ?? null; },
	getItem(k) { return this._d.has(k) ? this._d.get(k) : null; },
	setItem(k, v) { this._d.set(k, String(v)); },
	removeItem(k) { this._d.delete(k); },
};

const { APIClient } = await import(moduleUrl);

function clientThatAlwaysFailsTheNetwork() {
	const client = new APIClient("https://stats.example", "token");
	let calls = 0;
	globalThis.fetch = async () => { calls++; throw new TypeError("Failed to fetch"); };
	return { client, calls: () => calls };
}

test("a base that keeps failing the network is not retried forever", async () => {
	const { client, calls } = clientThatAlwaysFailsTheNetwork();

	await client.request("/api/v0/stats/total", { cacheKey: "a" }).catch(() => {});
	const first = calls();
	assert.equal(first, 2, `the first failure should be retried once, got ${first} attempts`);

	await client.request("/api/v0/stats/total", { cacheKey: "b" }).catch(() => {});
	const second = calls() - first;
	assert.equal(second, 1, `a base already known to be down must be tried once, got ${second}`);
});

test("a base that recovers is retried again on its next failure", async () => {
	const client = new APIClient("https://stats.example", "token");
	let mode = "fail";
	let calls = 0;
	globalThis.fetch = async () => {
		calls++;
		if (mode === "fail") throw new TypeError("Failed to fetch");
		return { ok: true, status: 200, headers: { get: () => null }, json: async () => ({ total: 1 }) };
	};

	await client.request("/api/v0/stats/total", { cacheKey: "c" }).catch(() => {});
	assert.equal(calls, 2, "first failure retried once");

	mode = "ok";
	await client.request("/api/v0/stats/total", { cacheKey: "d" }).catch(() => {});
	const afterSuccess = calls;

	mode = "fail";
	await client.request("/api/v0/stats/total", { cacheKey: "e" }).catch(() => {});
	assert.equal(calls - afterSuccess, 2, "a recovered base gets its retry back");
});

// Same shape of bug in the two calls this app makes to api.github.com: the
// update check and the footer's star counter only stored a timestamp when the
// response was good, so a 403 (unauthenticated api.github.com is rate limited
// per IP) meant two failed requests on every single page load.
test("a failed call to GitHub records its own backoff", () => {
	const upd = readFileSync(new URL("../src/update-check.ts", import.meta.url), "utf8");
	const errPath = upd.slice(upd.indexOf("tag = await latestRelease();"), upd.indexOf("const latest ="));
	assert.ok(errPath.includes("localStorage.setItem(FAIL_KEY"), "the update check does not record its failure");
	assert.ok(/if \(lastFail && now - lastFail < FAIL_BACKOFF_MS\) return;/.test(upd), "the recorded failure is never read back");
	assert.ok(upd.includes("if (!isDemoHost())"), "the update check still runs in demo mode");

	const foot = readFileSync(new URL("../src/footer.ts", import.meta.url), "utf8");
	const fetchStars = foot.slice(foot.indexOf("async function fetchStars"));
	assert.equal((fetchStars.match(/FOOT_STARS_FAIL_KEY, String\(Date\.now\(\)\)/g) || []).length, 3,
		"every failure path of the star counter must record the backoff");
	assert.ok(foot.includes("if (lastFail && (Date.now() - lastFail) < FOOT_STARS_FAIL_TTL_MS) return;"),
		"the star counter never reads its own backoff");
});

test("the retry budget for rate limits and timeouts is untouched", () => {
	const src = readFileSync(new URL("../src/api.ts", import.meta.url), "utf8");
	const body = src.slice(src.indexOf("const retriable ="), src.indexOf("const retriable =") + 220);
	assert.ok(body.includes('e.kind === "rate"'), "rate limits must stay retriable");
	assert.ok(body.includes('e.kind === "timeout"'), "timeouts must stay retriable");
	assert.ok(body.includes('e.kind === "server"'), "server errors must stay retriable for reads");
});
