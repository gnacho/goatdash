// GoatCounter stores ignore_ips as a comma-separated string; sending an array is
// a 400 and the settings were never saved.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";

const src = readFileSync(new URL("../src/sites.ts", import.meta.url), "utf8");

test("ignored IPs are read and sent as a comma-separated string", () => {
	const fn = src.match(/function splitIPs[\s\S]*?\n}\n/)[0];
	const splitIPs = new Function(ts.transpile(fn) + "return splitIPs;")();
	assert.deepEqual(splitIPs("1.1.1.1,2.2.2.2"), ["1.1.1.1", "2.2.2.2"]);
	assert.deepEqual(splitIPs(" 1.1.1.1\n\n2.2.2.2 "), ["1.1.1.1", "2.2.2.2"]);
	assert.deepEqual(splitIPs(""), []);
	assert.deepEqual(splitIPs(undefined), []);
	assert.match(src, /const ips = splitIPs\(.*\)\.join\(","\);/);
	assert.match(src, /ignore_ips: ips,/);
});
