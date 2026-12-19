// The stats API caps every /api/v0/stats/{page} list at `limit` rows (default
// 20, maximum 100). The dashboard used to send no limit at all for browsers,
// systems, sizes, locations, languages and campaigns, so those cards silently
// showed the first 20 values of sites that have thousands of them, and the
// referrers endpoint carried its limit as a free-form `extra` string, which
// would now produce two `limit=` parameters in the same URL.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";

// endpoints.ts pulls in the whole app through ./state and ./dom, so the imports
// are replaced by the two values the builder actually reads.
const source = readFileSync(new URL("../src/endpoints.ts", import.meta.url), "utf8")
	.replace(/^import .*$/gm, "")
	.replace(/^/, `
const $ = () => null;
const pathFilter = globalThis.__pathFilter ?? null;
function getPreviousRange(start, end) { return { start, end }; }
`);
const compiled = ts.transpileModule(source, {
	compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
});
const moduleUrl = `data:text/javascript;base64,${Buffer.from(compiled.outputText).toString("base64")}`;
const { buildEndpointSet, endpointFor } = await import(moduleUrl);

const range = { start: new Date("2026-12-01T00:00:00Z"), end: new Date("2026-12-19T23:59:59Z") };

function limitsOf(url) {
	return [...url.matchAll(/[?&]limit=(\d+)/g)].map((m) => Number(m[1]));
}

test("every list endpoint asks for the API maximum", () => {
	const eps = buildEndpointSet(range);
	for (const key of ["browsers", "systems", "sizes", "locations", "languages", "campaigns", "toprefs"]) {
		assert.deepEqual(limitsOf(eps[key]), [100], `${key} should ask for 100 rows, got ${eps[key]}`);
	}
});

test("no endpoint carries two limit parameters", () => {
	const eps = buildEndpointSet(range);
	for (const [key, url] of Object.entries(eps)) {
		assert.ok(limitsOf(url).length <= 1, `${key} has duplicate limits: ${url}`);
	}
});

test("totals are never limited and hits keeps its paged default", () => {
	const eps = buildEndpointSet(range);
	assert.deepEqual(limitsOf(eps.total), []);
	assert.deepEqual(limitsOf(eps.prev), []);
	assert.deepEqual(limitsOf(eps.hits), [20]);
});

test("an explicit limit replaces the default instead of being appended", () => {
	// The detail drills reuse this query string for /stats/{page}/{id} and ask
	// for fewer rows; passing it as `extra` used to leave both limits in place.
	assert.deepEqual(limitsOf(endpointFor("browsers", range.start, range.end, "", 10)), [10]);
	assert.deepEqual(limitsOf(endpointFor("hits", range.start, range.end, "", 100)), [100]);
});

test("the start and end of the range always travel with the request", () => {
	const eps = buildEndpointSet(range);
	for (const [key, url] of Object.entries(eps)) {
		assert.match(url, /[?&]start=/, `${key} has no start: ${url}`);
		assert.match(url, /[?&]end=/, `${key} has no end: ${url}`);
	}
});
