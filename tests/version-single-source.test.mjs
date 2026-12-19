// v1.0.34 shipped showing "v1.0.33" in the footer and in About (#111): the
// release commit bumped package.json, version.json and both READMEs, but the
// number the UI actually prints lived by hand in src/settings.ts, and nothing
// compared them. Measured on production before the fix:
//
//   version.json -> {"version":"1.0.34"}
//   app.js       -> 1.0.33
//
// version.json is now the only source: build.mjs injects it and these tests
// fail if any copy of the number drifts, including a bundle that was not
// rebuilt after the bump.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (f) => readFileSync(new URL("../" + f, import.meta.url), "utf8");
const version = JSON.parse(read("version.json")).version;

test("version.json holds a usable semver", () => {
	assert.match(version, /^\d+\.\d+\.\d+$/);
});

test("package.json agrees with version.json", () => {
	assert.equal(JSON.parse(read("package.json")).version, version);
	assert.equal(JSON.parse(read("package-lock.json")).version, version);
});

test("the UI reads the injected version instead of a hardcoded one", () => {
	const settings = read("src/settings.ts");
	const line = settings.split("\n").find((l) => l.includes("export const VERSION"));
	assert.ok(line, "settings.ts no longer exports VERSION");
	assert.ok(line.includes("__GOATDASH_VERSION__"), `VERSION is hardcoded again: ${line.trim()}`);
	assert.ok(!/export const VERSION = "\d+\.\d+\.\d+"/.test(settings), "a literal version came back");

	const build = read("build.mjs");
	assert.ok(build.includes("__GOATDASH_VERSION__"), "the build does not inject the version");
	assert.ok(build.includes('readFileSync(resolve(root, "version.json")'), "the build does not read version.json");
});

test("a bundle that is present was built from the current version", () => {
	// app.js is generated, not committed (.gitignore), and the release workflow
	// runs the tests before the build, so there is nothing to check on CI. When
	// a local build is around, it must not carry a stale number: the first
	// version of this test read app.js unconditionally and broke the v1.0.35
	// release run with ENOENT.
	let app;
	try {
		app = read("app.js");
	} catch {
		return;
	}
	assert.ok(app.includes(version), `app.js does not carry ${version}; run npm run build`);
	const others = [...new Set(app.match(/\b\d+\.\d+\.\d+\b/g) || [])].filter((v) => v !== version && /^1\.0\./.test(v));
	assert.deepEqual(others, [], `app.js still carries another version: ${others.join(", ")}`);
});

test("index.html busts the cache with the released version", () => {
	// v1.0.35 shipped with the same ?v=86 as v1.0.34 while app.js changed, so
	// anyone with the service worker installed kept the previous bundle: those
	// assets are served cache-first precisely because the version is in the URL
	// (#115).
	const found = [...new Set(read("index.html").match(/\?v=[^"'\s>]+/g) || [])];
	assert.notDeepEqual(found, [], "index.html has no cache-busting query left");
	assert.deepEqual(found, [`?v=${version}`], `index.html busts with ${found.join(", ")}`);
});

test("the service worker cache name follows the version", () => {
	const sw = read("src/sw.ts");
	const line = sw.split("\n").find((l) => l.includes("const CACHE"));
	assert.ok(line, "sw.ts no longer declares CACHE");
	assert.ok(line.includes("__GOATDASH_VERSION__"), `the cache name is hardcoded again: ${line.trim()}`);
	assert.ok(!/const CACHE = "goatdash-v\d+"/.test(sw), "a literal cache name came back");

	let built;
	try {
		built = read("sw.js");
	} catch {
		return;
	}
	assert.ok(built.includes(`goatdash-${version}`), `sw.js does not name its cache after ${version}`);
});

test("both READMEs quote the released version", () => {
	for (const f of ["README.md", "README.es.md"]) {
		const quoted = [...new Set((read(f).match(/\b1\.\d+\.\d+\b/g) || []))];
		assert.deepEqual(quoted.filter((v) => v !== version), [],
			`${f} mentions a version other than ${version}`);
	}
});
