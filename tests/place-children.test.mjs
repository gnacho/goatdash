// The home grid re-appended every card on each render. With the pointer over a
// card that detached it, dropped :hover and replayed the transition: a visible
// flicker on every auto-refresh even though nothing had changed place.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";

const load = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), "utf8");
const compiled = ts.transpileModule(load("render/place.ts"), {
	compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
});
const { placeChildren } = await import(`data:text/javascript;base64,${Buffer.from(compiled.outputText).toString("base64")}`);

function grid(names) {
	const g = {
		children: [],
		inserted: [],
		insertBefore(el, before) {
			g.inserted.push(el.name);
			const from = g.children.indexOf(el);
			if (from >= 0) g.children.splice(from, 1);
			g.children.splice(before ? g.children.indexOf(before) : g.children.length, 0, el);
		},
	};
	const mk = (name) => ({ name, remove() { g.children.splice(g.children.indexOf(this), 1); } });
	g.children = names.map(mk);
	return { g, mk, order: () => g.children.map((c) => c.name).join("") };
}

test("an unchanged order touches no node", () => {
	const { g, order } = grid(["a", "b", "c"]);
	placeChildren(g, [...g.children]);
	assert.equal(order(), "abc");
	assert.deepEqual(g.inserted, []);
});

test("removing a card does not move the others", () => {
	const { g, order } = grid(["a", "b", "c"]);
	placeChildren(g, [g.children[1], g.children[2]]);
	assert.equal(order(), "bc");
	assert.deepEqual(g.inserted, []);
});

test("new and reordered cards end up in order", () => {
	const { g, mk, order } = grid(["a", "b", "c"]);
	const [a, b, c] = g.children;
	placeChildren(g, [c, a, mk("d"), b]);
	assert.equal(order(), "cadb");
});

test("the home grid is rendered through placeChildren", () => {
	const src = load("home.ts");
	assert.ok(src.includes("placeChildren(grid, els)"));
	assert.ok(!/els\.forEach\(\(el\) => grid\.appendChild/.test(src));
});
