// Guards the class of bug that made the pageviews chart unreachable: a module
// exported its own `setChartMetric` and called it unqualified, so the call
// resolved to the local export instead of the state setter and recursed until
// the stack blew up. Any module re-exporting a name that `state.ts` also
// exports can repeat it, so the shadowing itself is what gets rejected here.
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import test from "node:test";
import ts from "typescript";

const srcDir = fileURLToPath(new URL("../src/", import.meta.url));

function sourceFiles(dir) {
	const out = [];
	for (const entry of readdirSync(dir)) {
		const full = path.join(dir, entry);
		if (statSync(full).isDirectory()) out.push(...sourceFiles(full));
		else if (entry.endsWith(".ts")) out.push(full);
	}
	return out;
}

function exportedNames(file) {
	const sourceFile = ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.ES2022, true);
	const names = new Set();
	for (const statement of sourceFile.statements) {
		const exported = ts.getCombinedModifierFlags(statement) & ts.ModifierFlags.Export;
		if (!exported) continue;
		if (ts.isFunctionDeclaration(statement) && statement.name) names.add(statement.name.text);
		if (ts.isVariableStatement(statement)) {
			for (const decl of statement.declarationList.declarations) {
				if (ts.isIdentifier(decl.name)) names.add(decl.name.text);
			}
		}
	}
	return names;
}

const stateFile = path.join(srcDir, "state.ts");
const stateExports = exportedNames(stateFile);

test("no module shadows a name exported by state.ts", () => {
	const collisions = [];
	for (const file of sourceFiles(srcDir)) {
		if (file === stateFile) continue;
		for (const name of exportedNames(file)) {
			if (stateExports.has(name)) collisions.push(`${path.relative(srcDir, file)} exports ${name}`);
		}
	}
	assert.deepEqual(collisions, [], `modules shadowing state.ts exports:\n${collisions.join("\n")}`);
});

// GoatCounter counts one visit per session and path (cron/hit_count.go only
// adds up `first_visit`), so summing the path list gives the same figure as the
// site total, and summing only the paths that fit in `limit` gives that figure
// short. The "pageviews" metric was exactly that undercount wearing another
// name, so these assertions stop it from coming back.
test("no metric is derived from the capped path list", () => {
	assert.ok(!stateExports.has("chartMetric"), "state.ts brought back chartMetric");
	assert.ok(!stateExports.has("setChartMetric"), "state.ts brought back setChartMetric");

	const series = readFileSync(path.join(srcDir, "series.ts"), "utf8");
	const fn = series.slice(series.indexOf("export function metricSeries"));
	const body = fn.slice(0, fn.indexOf("\n}"));
	assert.ok(body.includes("buildTotalSeries(data.total"), "metricSeries must read the site total");
	assert.ok(!/chartMetric/.test(body), "metricSeries branches on a chart metric again");

	const chart = readFileSync(path.join(srcDir, "render/chart.ts"), "utf8");
	const kpis = chart.slice(chart.indexOf("const kpis"), chart.indexOf("\t];"));
	assert.ok(!/buildTrafficSeries/.test(kpis), "a KPI is summing the capped path list again");
});

// The path-count KPI counts the rows the API returned, and /api/v0/stats/hits
// caps those. Measured on the live instance: one site has 2344 distinct paths,
// so a bare "20" was a lie. When the server says there is more, say so.
test("the path-count KPI admits when the API capped it", () => {
	const chart = readFileSync(path.join(srcDir, "render/chart.ts"), "utf8");
	assert.ok(chart.includes("data.hits.more"), "chart.ts ignores the server's `more` flag");
	assert.ok(/pathsCapped \? "≥ "/.test(chart), "the capped path count is not marked as a floor");

	const strings = readFileSync(path.join(srcDir, "i18n/strings.ts"), "utf8");
	for (const key of ["kpi.visits", "kpi.perDay", "kpi.perDaySub", "kpi.distinctCapped"]) {
		const n = strings.split(`"${key}":`).length - 1;
		assert.equal(n, 2, `${key} must exist in both languages, found ${n}`);
	}
	for (const gone of ["kpi.pageviews", "kpi.perVisit", "card.traffic.pageviews"]) {
		assert.ok(!strings.includes(`"${gone}":`), `${gone} is still defined`);
	}
});
