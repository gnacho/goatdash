// Extra stats of newer GoatCounter servers: hidden if the server doesn't have
// them, and the small calculations the cards need.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";

async function load(file, prelude = "") {
	const source = prelude + readFileSync(new URL("../src/" + file, import.meta.url), "utf8").replace(/^import .*$/gm, "");
	const out = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } });
	return import(`data:text/javascript;base64,${Buffer.from(out.outputText).toString("base64")}`);
}
const x = await load("extras.ts");

test("an upstream server is recognized by 400 and 404, other errors aren't", () => {
	assert.equal(x.isUnsupported({ kind: "badrequest" }), true);
	assert.equal(x.isUnsupported({ kind: "notfound" }), true);
	for (const kind of ["auth", "forbidden", "rate", "server", "timeout", undefined]) {
		assert.equal(x.isUnsupported({ kind }), false, String(kind));
	}
	assert.equal(x.isUnsupported(null), false);
});

test("bounce rate uses sessions, or the count of a row", () => {
	assert.equal(x.bounceRate({ sessions: 200, bounces: 50 }), 25);
	assert.equal(x.bounceRate({ count: 4, bounces: 0 }), 0);
	assert.equal(x.bounceRate({ sessions: 0, bounces: 0 }), null);
	assert.equal(x.bounceRate({ count: 4 }), null);
});

test("durations", () => {
	assert.equal(x.fmtDuration(0), "0s");
	assert.equal(x.fmtDuration(59.6), "1m 00s");
	assert.equal(x.fmtDuration(125), "2m 05s");
	assert.equal(x.fmtDuration(3720), "1h 02m");
	assert.equal(x.fmtDuration(undefined), "0s");
});

test("goals survive a round trip through the text editor", () => {
	const goals = [{ name: "Signup", steps: ["/pricing", "signup"] }, { name: "Docs", steps: ["/docs/*"] }];
	assert.deepEqual(x.parseGoals(x.goalsToText(goals)), goals);
	assert.deepEqual(x.parseGoals("\n  \n"), []);
	assert.deepEqual(x.parseGoals("A: /a:b"), [{ name: "A", steps: ["/a:b"] }]);
});

test("a goal without a name or with an empty step is rejected", () => {
	for (const line of ["/pricing", ": /a", "A:", "A: /a > *", "A: * > /b"]) {
		assert.throws(() => x.parseGoals("Ok: /ok\n" + line), (e) => e.line === line, line);
	}
});

test("the result of a goal is the last step", () => {
	assert.equal(x.goalCount({ steps: [{ count: 9 }, { count: 2 }] }), 2);
	assert.equal(x.goalCount({ steps: [] }), 0);
});

test("notes land on the point of the chart for every grouping", async () => {
	const { bucketKey } = await load("series.ts");
	const at = (series, group, day) => [...x.notesByPoint(series.map((ts) => ({ ts })), [{ day, text: "n" }], (d) => bucketKey(d, group)).keys()];
	assert.deepEqual(at(["2026-12-01T00:00:00Z", "2026-12-02T00:00:00Z"], "day", "2026-12-02"), [1]);
	assert.deepEqual(at(["2026-11-30T00:00:00Z", "2026-12-07T00:00:00Z"], "week", "2026-12-09"), [1]);
	assert.deepEqual(at(["2026-11-01T00:00:00Z", "2026-12-01T00:00:00Z"], "month", "2026-12-31"), [1]);
	assert.deepEqual(at(["2026-12-01T08:00:00Z", "2026-12-01T09:00:00Z"], "hour", "2026-12-01"), [0]);
	assert.deepEqual(at(["2026-12-01T00:00:00Z"], "day", "2026-10-01"), []);
});

test("goals are requested without the parameters the server rejects", async () => {
	const range = { start: new Date("2026-12-01T00:00:00Z"), end: new Date("2026-12-02T00:00:00Z") };
	const prelude = (f) => `const pathFilter = ${f}; function getPreviousRange() {}\n`;
	const all = (await load("endpoints.ts", prelude("null"))).buildExtraEndpointSet(range);
	assert.doesNotMatch(all.goals, /limit|include_paths/);
	assert.match(all.notFound, /\/stats\/not-found\?limit=100&/);
	const filtered = (await load("endpoints.ts", prelude('{ names: ["/a"] }'))).buildExtraEndpointSet(range);
	assert.equal(filtered.goals, undefined);
	assert.match(filtered.entries, /include_paths=%2Fa/);
});
