// The bundled icons were fixed copies: a site that changed its favicon kept the
// old one in goatdash until someone replaced the file by hand.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import test from "node:test";
import ts from "typescript";

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
const js = ts.transpileModule(read("src/favicons.ts"), {
	compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
}).outputText;
let n = 0;
// A fresh module each time: it remembers the loaded icons.
const load = () => import(`data:text/javascript;base64,${Buffer.from(`${js}\n//${n++}`).toString("base64")}`);
const icon = (m, cname) => new Promise((r) => m.withFavicon(cname, r));

test("the refreshed icon is used and the file is read once", async () => {
	let calls = 0;
	globalThis.fetch = async () => { calls++; return { ok: true, json: async () => ({ "stats.a.com": "data:image/png;base64,AA" }) }; };
	const m = await load();
	assert.equal(await icon(m, "stats.a.com"), "data:image/png;base64,AA");
	assert.equal(await icon(m, "stats.b.com"), undefined);
	assert.equal(calls, 1);
});

test("without the file the caller still gets an answer", async () => {
	for (const f of [
		async () => ({ ok: false }),
		async () => { throw new TypeError("network"); },
		async () => ({ ok: true, json: async () => { throw new SyntaxError("<!DOCTYPE"); } }),
	]) {
		globalThis.fetch = f;
		assert.equal(await icon(await load(), "stats.a.com"), undefined);
	}
});

test("only image data: URIs are accepted", async () => {
	const { parseFavicons } = await load();
	assert.deepEqual(parseFavicons({ a: "https://x/i.png", b: "data:text/html,x", c: 1, d: "data:image/gif;base64,AA" }), { d: "data:image/gif;base64,AA" });
	assert.deepEqual(parseFavicons(null), {});
});

test("the service worker does not cache favicons.json", () => {
	assert.match(read("src/sw.ts"), /pathname === "\/favicons\.json"\) return;/);
});

test("both lists of service subdomains match", () => {
	const names = (src, re) => src.match(re)[1].match(/"[^"]+"/g);
	assert.deepEqual(
		names(read("deploy/goatdash-favicons.py"), /SERVICE_SUBDOMAINS = \{(.*?)\}/s),
		names(read("src/sites.ts"), /SERVICE_SUBDOMAINS = new Set\(\[(.*?)\]\)/s),
	);
});

test("the server script", () => {
	execFileSync("python3", [fileURLToPath(new URL("favicons_script.py", import.meta.url))], { stdio: "pipe" });
});
