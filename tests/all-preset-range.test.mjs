// The "All" preset hardcoded `new Date(2000, 0, 1)`, so every endpoint was
// asked for a range starting on 1 January 2000. Measured on the running
// instance: the oldest site's first hit is 2023-01-17 and most of them start in
// August 2026, so that was up to 26 years of range per query and an x axis
// padded with empty years. /api/v0/sites already answers this:
//
//   "received_data": true, "first_hit_at": "2026-08-13T08:24:40Z"
//
// (verified field by field against GoatCounter v2.7.0, site.go:125 and :133).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";

// datetime.ts reaches state, lang and i18n; only `sitesList` and `currentSite`
// matter here, so the imports are replaced by mutable stubs.
const source = readFileSync(new URL("../src/datetime.ts", import.meta.url), "utf8")
	.replace(/^import .*$/gm, "")
	.replace(/^/, `
const currentLang = "es";
const t = (k) => k;
const fmtNum = (n) => String(n);
let sitesList = globalThis.__sites;
let currentSite = globalThis.__site;
`);
const compiled = ts.transpileModule(source, {
	compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
});

// A data: URL is cached by its exact content, so every case needs its own
// suffix or the stubs of the first import would be the only ones ever read.
let nth = 0;
async function load(sites, site) {
	globalThis.__sites = sites;
	globalThis.__site = site;
	const src = `${compiled.outputText}\n// instance ${nth++}\n`;
	return await import(`data:text/javascript;base64,${Buffer.from(src).toString("base64")}`);
}

const SITES = [
	{ id: 1, cname: "stats.example.club", received_data: true, first_hit_at: "2026-08-13T08:24:40Z" },
	{ id: 2, parent: 1, cname: "stats.child.example.club", received_data: true, first_hit_at: "2026-11-02T10:00:00Z" },
	{ id: 3, parent: 1, cname: "stats.empty.example.club", received_data: false, first_hit_at: null },
];

test("All starts at the active site's first hit, not in the year 2000", async () => {
	const { getDateRange, siteFirstHitAt } = await load(SITES, "stats.child.example.club");
	const first = siteFirstHitAt();
	assert.equal(first.getFullYear(), 2026);
	assert.equal(first.getMonth(), 10, "November, one day of margin before the 2nd");
	assert.equal(first.getDate(), 1);
	assert.equal(first.getHours(), 0, "the margin day must start at midnight");

	const { start, days } = getDateRange("all", null, null);
	assert.equal(start.getTime(), first.getTime(), "the preset must use first_hit_at");
	assert.ok(days < 400, `the range should be about a year, got ${days} days`);
});

test("with no active site it uses the root site, which is the account", async () => {
	const { siteFirstHitAt } = await load(SITES, null);
	const first = siteFirstHitAt();
	assert.equal(first.getFullYear(), 2026);
	assert.equal(first.getMonth(), 7, "August, the root site's first hit");
});

test("a site with no first_hit_at falls back to the old constant", async () => {
	const { getDateRange, siteFirstHitAt } = await load(SITES, "stats.empty.example.club");
	assert.equal(siteFirstHitAt(), null, "a null first_hit_at must not become an Invalid Date");
	const { start } = getDateRange("all", null, null);
	assert.equal(start.getFullYear(), 2000, "the fallback keeps the previous behaviour");
});

test("an unknown site, or an instance without the field, keeps the fallback", async () => {
	const { siteFirstHitAt } = await load([{ id: 1, cname: "stats.old.example" }], "stats.old.example");
	assert.equal(siteFirstHitAt(), null, "an instance older than the field must not break the preset");
	const { siteFirstHitAt: f2 } = await load(SITES, "nope.example");
	assert.equal(f2(), null);
});

test("the returned date is never shared mutable state", async () => {
	const { getDateRange } = await load(SITES, "stats.empty.example.club");
	const a = getDateRange("all", null, null).start;
	a.setFullYear(1990);
	const b = getDateRange("all", null, null).start;
	assert.equal(b.getFullYear(), 2000, "the fallback constant was mutated by a caller");
});

test("a never-used site's home card is not fetched three times", () => {
	const home = readFileSync(new URL("../src/home.ts", import.meta.url), "utf8");
	assert.ok(/received_data === false/.test(home), "received_data is not read");
	assert.ok(home.includes('if (e.status === "nodata") return;'), "loadHomeTotal still fetches a site with no data");
	const trend = home.slice(home.indexOf("async function loadHomeTrend"));
	assert.ok(trend.includes('if (e.status !== "ready") return;'), "the trend request is not guarded");
	// The sparkline is only requested for cards that came back ready.
	assert.ok(home.includes('if (e.status === "ready") jobs.push(loadHomeSeries'), "the sparkline request is not guarded");
});
