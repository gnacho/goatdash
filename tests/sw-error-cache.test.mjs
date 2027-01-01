// A versioned asset is served cache-first for as long as its version lives, so
// an error page stored under its URL would be served again on every reload.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";

const { outputText } = ts.transpileModule(
	readFileSync(new URL("../src/sw.ts", import.meta.url), "utf8"),
	{ compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } },
);

const ORIGIN = "https://stats.example";

function boot(network) {
	const handlers = {};
	const stored = new Map();
	const keyOf = (req) => (typeof req === "string" ? new URL(req, ORIGIN).href : req.url);
	const cache = {
		put: async (req, res) => { stored.set(keyOf(req), res); },
		match: async (req) => stored.get(keyOf(req))?.clone(),
	};
	const caches = { open: async () => cache, match: cache.match };
	const self = { addEventListener: (type, fn) => { handlers[type] = fn; } };
	new Function("self", "caches", "fetch", "location", outputText)(self, caches, network, { origin: ORIGIN });
	return async (path) => {
		let answer;
		handlers.fetch({
			request: { url: ORIGIN + path, method: "GET", mode: "no-cors" },
			respondWith: (r) => { answer = r; },
		});
		const res = await answer;
		await new Promise((r) => setTimeout(r, 0));
		return res;
	};
}

test("an error answer is not kept as the asset", async () => {
	const answers = [new Response("bad gateway", { status: 502 }), new Response("app", { status: 200 })];
	const get = boot(async () => answers.shift());
	assert.equal((await get("/app.js?v=1")).status, 502);
	const reloaded = await get("/app.js?v=1");
	assert.equal(reloaded.status, 200);
	assert.equal(await reloaded.text(), "app");
});

test("a good answer is still served from the cache", async () => {
	let calls = 0;
	const get = boot(async () => { calls++; return new Response("app", { status: 200 }); });
	await get("/app.js?v=1");
	assert.equal(await (await get("/app.js?v=1")).text(), "app");
	assert.equal(calls, 1);
});
