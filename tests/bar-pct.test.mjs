// Drill-down rows used to be a name and a number with nothing to compare them
// against, while the region rows three lines below already drew a bar (#117).
// Both now size it with barPct, so this covers the arithmetic the rows depend
// on, including the inputs the API can actually send: a zero count, a row list
// whose maximum is zero, and a missing count.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";

const source = readFileSync(new URL("../src/util.ts", import.meta.url), "utf8")
	// t() is only used by the formatters below; stub the import so the module
	// can be loaded on its own, same trick as endpoint-limits.test.mjs.
	.replace('import { t } from "./i18n/index";', "const t = (k) => k;");
const compiled = ts.transpileModule(source, {
	compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
});
const { barPct } = await import(`data:text/javascript;base64,${Buffer.from(compiled.outputText).toString("base64")}`);

test("a row is sized against the biggest row, not the total", () => {
	assert.equal(barPct(50, 50), 100);
	assert.equal(barPct(25, 50), 50);
	assert.equal(barPct(1, 4), 25);
});

test("an empty row does not draw a bar", () => {
	assert.equal(barPct(0, 10), 0);
});

test("a maximum of zero does not divide by zero", () => {
	// Rows that are all zero would otherwise yield NaN and an invalid width.
	assert.equal(barPct(0, 0), 0);
	assert.ok(Number.isFinite(barPct(3, 0)));
});

test("missing or broken numbers fall back to an empty bar", () => {
	for (const bad of [undefined, null, NaN, Infinity, "7"]) {
		assert.equal(barPct(bad, 10), 0, `count ${String(bad)}`);
	}
	assert.equal(barPct(5, undefined), 100, "a missing max leaves the row at full width, not NaN");
});

test("the bar never leaves its track", () => {
	assert.equal(barPct(120, 100), 100, "a count above the maximum is clamped");
	assert.equal(barPct(-5, 100), 0, "a negative count is clamped");
});
