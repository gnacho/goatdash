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

test("state.ts exports the chart metric setter the chart module needs", () => {
	assert.ok(stateExports.has("setChartMetric"), "state.ts no longer exports setChartMetric");
});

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

test("the chart metric wrapper calls the state setter instead of itself", () => {
	const source = readFileSync(path.join(srcDir, "render/chart.ts"), "utf8");
	const sourceFile = ts.createSourceFile("chart.ts", source, ts.ScriptTarget.ES2022, true);
	let imported = false;
	for (const statement of sourceFile.statements) {
		if (!ts.isImportDeclaration(statement)) continue;
		if (!statement.moduleSpecifier.text.endsWith("state")) continue;
		const bindings = statement.importClause?.namedBindings;
		if (!bindings || !ts.isNamedImports(bindings)) continue;
		for (const element of bindings.elements) {
			if ((element.propertyName?.text ?? element.name.text) === "setChartMetric") imported = true;
		}
	}
	assert.ok(imported, "chart.ts does not import setChartMetric from state");

	const start = source.indexOf("export function selectChartMetric");
	assert.notEqual(start, -1, "chart.ts no longer exports selectChartMetric");
	const fn = source.slice(start, start + source.slice(start).indexOf("\n}"));
	assert.ok(fn.includes("setChartMetric(metric)"), "selectChartMetric must call the state setter");
	assert.ok(!/\bselectChartMetric\(/.test(fn.slice(fn.indexOf("{"))), "selectChartMetric calls itself");
});
