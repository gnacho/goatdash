// GoatCounter builds after v2.7.0 answer 404 to the first call of a token that
// is new or has been idle for 24 h; the next call works. Without a retry that
// showed up as a broken card, and the permission check on connect was skipped
// because a 404 there means "server too old to have /api/v0/test".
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

const answer = (status, body = {}) => ({ ok: status < 400, status, headers: { get: () => null }, json: async () => body });
function serve(...statuses) {
	let calls = 0;
	globalThis.fetch = async () => answer(statuses[Math.min(calls++, statuses.length - 1)], { total: 7 });
	return () => calls;
}

test("a first 404 is retried and the data arrives", async () => {
	const calls = serve(404, 200);
	const data = await new APIClient("https://stats.example", "token").request("/api/v0/stats/total");
	assert.equal(data.total, 7);
	assert.equal(calls(), 2);
});

test("a real 404 is reported after a single retry", async () => {
	const calls = serve(404);
	await assert.rejects(new APIClient("https://stats.example", "token").request("/api/v0/nope"), { kind: "notfound" });
	assert.equal(calls(), 2);
});

test("the permission check on connect sees the 403 behind the 404", async () => {
	const calls = serve(404, 403);
	await assert.rejects(
		new APIClient("https://stats.example", "token").request("/api/v0/test", { method: "POST", body: { perm: 64 }, retries: 0 }),
		{ kind: "forbidden" },
	);
	assert.equal(calls(), 2);
});
