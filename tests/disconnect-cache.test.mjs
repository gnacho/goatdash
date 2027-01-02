// Disconnecting has to remove the cached statistics of every site, including
// the ones cached before the last reload, which this client never requested.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";

const source = readFileSync(new URL("../src/bridge/session.ts", import.meta.url), "utf8")
	.replace(/^import .*$/gm, "")
	.replace(/^export /gm, "");
const { outputText } = ts.transpileModule(source, {
	compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
});

test("disconnect removes the cache of every site and keeps the preferences", () => {
	const store = new Map([
		["gc-cache:https://stats.example:/me:", "{}"],
		["gc-cache:https://other.example:/stats/total:", "{}"],
		["gc-dashboard-config-v1", "{}"],
		["gc-home-cache", "{}"],
		["gc-dashboard-theme-v1", "dark"],
	]);
	const localStorage = {
		get length() { return store.size; },
		key: (i) => [...store.keys()][i] ?? null,
		removeItem: (k) => { store.delete(k); },
	};
	const noop = () => {};
	const scope = {
		localStorage,
		CACHE_PREFIX: "gc-cache:", STORAGE_KEY: "gc-dashboard-config-v1", HOME_CACHE_KEY: "gc-home-cache",
		client: { clearCache: () => { store.delete("gc-cache:https://stats.example:/me:"); } },
		history: { replaceState: noop }, location: { pathname: "/", search: "" },
		$: () => ({}),
		stopRealtime: noop, stopAutoRefresh: noop, applyLang: noop, loadData: noop,
		setConfig: noop, setDemoMode: noop, setExtrasSupported: noop, setCurrentSite: noop, setSitesList: noop,
		setHomeView: noop, setHomeData: noop, setHomeQuery: noop,
		demoMode: false, inFlightRetries: new Set(),
	};
	new Function(...Object.keys(scope), `${outputText}\ndisconnect();`)(...Object.values(scope));
	assert.deepEqual([...store.keys()], ["gc-dashboard-theme-v1"]);
});
