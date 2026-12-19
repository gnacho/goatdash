// The demo fixtures have to model the real API response, or the demo hides
// production bugs. /api/v0/stats/{page} returns only { stats, more }: there is
// no `total` in it (apiStatsResponse in GoatCounter v2.7.0, confirmed against a
// live instance for all seven pages). The locations fixture used to invent one,
// so geo percentages rendered in the demo and came out blank in production.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";

const source = readFileSync(new URL("../src/fixtures.ts", import.meta.url), "utf8");
const compiled = ts.transpileModule(source, {
	compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
});
globalThis.window = globalThis;
const moduleUrl = `data:text/javascript;base64,${Buffer.from(compiled.outputText).toString("base64")}`;
await import(moduleUrl);
const demo = globalThis.GOATDASH_DEMO;

const STATS_PAGES = ["browsers", "systems", "sizes", "locations", "languages", "campaigns", "toprefs"];

test("the demo builds a dataset for every preset", () => {
	for (const preset of ["7d", "30d", "90d"]) {
		assert.ok(demo.build(preset).data, `no data for ${preset}`);
	}
});

test("no stats page fixture carries a total the API does not send", () => {
	const { data } = demo.build("30d");
	for (const page of STATS_PAGES) {
		assert.ok(data[page], `missing fixture for ${page}`);
		assert.equal(
			Object.prototype.hasOwnProperty.call(data[page], "total"),
			false,
			`${page} invents a total: the real response is { stats, more }`,
		);
		assert.ok(Array.isArray(data[page].stats), `${page} should expose a stats array`);
	}
});

test("the endpoints that really do return a total keep it", () => {
	const { data } = demo.build("30d");
	assert.equal(typeof data.total.total, "number");
	assert.equal(typeof data.total.total_utc, "number");
	assert.equal(typeof data.hits.total, "number");
});
