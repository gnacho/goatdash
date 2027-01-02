// Umami as a data source: the adapter has to return GoatCounter shapes, and
// must not count a day twice nor move it to another date.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";

const source = "class APIClient { constructor(b, k) { this.baseURL = b; this.apiKey = k; this.adapter = null; } }\nconst t = (k) => k;\n"
	+ readFileSync(new URL("../src/umami.ts", import.meta.url), "utf8").replace(/^import .*$/gm, "");
const js = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText;
const { createClient, isUmami, siteErrors, splitRange, toSites, umamiAdapter } = await import(`data:text/javascript;base64,${Buffer.from(js).toString("base64")}`);

const KEY = "umami_" + "a".repeat(32);
const ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
const SITES = { data: [{ id: "id-a", domain: "a.example", name: "A" }, { id: "id-b", domain: "b.example", name: "B" }], count: 2 };
function server(answers = {}) {
	const calls = [];
	const request = umamiAdapter(async (path) => {
		calls.push(path);
		if (path.startsWith("/api/me/websites")) return SITES;
		if (path.endsWith("/daterange")) return { startDate: "2026-01-01T00:00:00Z" };
		const url = new URL(path, "https://u.example");
		const key = [url.pathname.split("/").pop(), url.searchParams.get("type"), url.searchParams.get("unit")].filter(Boolean).join(":");
		return answers[key] ?? (key.startsWith("pageviews") ? { sessions: [] } : []);
	});
	return { calls, request, get: (path, site = "a.example", summary = false) => request(path, site, "GET", summary) };
}
const RANGE = "start=2026-12-01T00:00:00.000Z&end=2026-12-08T00:00:00.000Z";

test("the key tells which server it is", () => {
	assert.equal(isUmami(createClient("https://u.example", KEY)), true);
	assert.equal(isUmami(createClient("https://gc.example", "2k3j4h5k6j7h8k9j")), false);
});

test("totals keep the local day and the UTC hour", async () => {
	const s = server({
		stats: { visitors: 9, pageviews: 20, visits: 11 },
		"metrics:event": [{ x: "signup", y: 2 }, { x: "download", y: 3 }],
		"pageviews:day": { sessions: [{ x: "2026-12-06T00:00:00Z", y: 4 }, { x: "2026-12-07T00:00:00Z", y: 5 }] },
		"pageviews:hour": { sessions: [{ x: "2026-12-07T13:00:00Z", y: 5 }] },
	});
	const r = await s.get(`/api/v0/stats/total?${RANGE}`);
	assert.equal(r.total, 9);
	assert.equal(r.total_events, 5);
	assert.equal(r.stats.find((d) => d.day === "2026-12-06").daily, 4);
	const last = r.stats.find((d) => d.day === "2026-12-07");
	assert.equal(last.daily, 5);
	assert.equal(last.hourly[13], 5);
	const zoneOf = (unit) => new URL(s.calls.find((c) => c.includes("unit=" + unit)), "https://u.example").searchParams.get("timezone");
	assert.equal(zoneOf("day"), ZONE);
	assert.equal(zoneOf("hour"), "UTC");
});

test("a home card costs one request", async () => {
	const s = server({ stats: { visitors: 3 } });
	await s.get("/api/v0/sites", null);
	const before = s.calls.length;
	assert.equal((await s.get(`/api/v0/stats/total?${RANGE}`, "b.example", true)).total, 3);
	assert.equal(s.calls.length - before, 1);
	assert.ok(s.calls.at(-1).startsWith("/api/websites/id-b/stats"));
});

test("long ranges are split at local midnight without gaps or overlaps", () => {
	const start = new Date("2026-01-10T10:00:00Z"), end = new Date("2026-12-31T10:00:00Z");
	const parts = splitRange(start, end, "day");
	assert.ok(parts.length > 1);
	assert.equal(+parts[0][0], +start);
	assert.equal(+parts.at(-1)[1], +end);
	parts.slice(1).forEach(([from], i) => {
		assert.equal(+from - +parts[i][1], 1);
		assert.equal(from.getHours(), 0);
	});
	splitRange(start, new Date("2031-01-01T00:00:00Z"), "month").slice(1).forEach(([from]) => assert.equal(from.getDate(), 1));
});

test("lists say when they were cut, and filters escape commas", async () => {
	const s = server({ "metrics:path": [{ x: "/", y: 5 }, { x: "/b", y: 4 }, { x: "/c", y: 1 }], "metrics:referrer": [{ x: "a.test", y: 1 }] });
	const r = await s.get(`/api/v0/stats/hits?limit=2&${RANGE}`);
	assert.deepEqual(r.hits.map((h) => [h.path, h.count]), [["/", 5], ["/b", 4]]);
	assert.equal(r.more, true);
	const d = await s.get(`/api/v0/stats/hits/${encodeURIComponent("/x,y")}?limit=10&${RANGE}`);
	assert.equal(d.refs[0].name, "a.test");
	assert.equal(new URL(s.calls.at(-1), "https://u.example").searchParams.get("path"), "eq./x\\,y");
});

test("systems, sizes, countries and referrers use the names the views know", async () => {
	globalThis.WORLD_MAP_NAMES = { Turkey: "TR" };
	const s = server({
		"metrics:os": [{ x: "Windows 10", y: 3 }, { x: "Windows 11", y: 2 }, { x: "Mac OS", y: 4 }],
		"metrics:device": [{ x: "laptop", y: 3 }, { x: "desktop", y: 2 }, { x: "mobile", y: 1 }],
		"metrics:country": [{ x: "TR", y: 2 }, { x: "ES", y: 1 }],
		"metrics:referrer": [{ x: "google.com", y: 2 }, { x: "googleblog.com", y: 1 }],
		"metrics:channel": [{ x: "direct", y: 7 }],
	});
	const names = async (p) => (await s.get(`/api/v0/stats/${p}?limit=100&${RANGE}`)).stats.map((r) => [r.name, r.count]);
	assert.deepEqual(await names("systems"), [["Windows", 5], ["macOS", 4]]);
	assert.deepEqual(await names("systems/Windows"), [["Windows 10", 3], ["Windows 11", 2]]);
	assert.deepEqual(await names("sizes"), [["desktop", 5], ["phone", 1]]);
	assert.deepEqual(await names("locations"), [["Turkey", 2], ["Spain", 1]]);
	const refs = (await s.get(`/api/v0/stats/toprefs?limit=100&${RANGE}`)).stats;
	assert.deepEqual(refs.map((r) => [r.name, r.ref_scheme, r.count]), [["google.com", "g", 2], ["googleblog.com", "h", 1], ["", "o", 7]]);
});

test("repeated and unusable domains still get a site of their own", () => {
	const sites = toSites([{ id: "1", domain: "a.example", name: "A" }, { id: "2", domain: "a.example", name: "A staging" }, { id: "3", domain: "my app", name: "App" }]);
	assert.equal(new Set(sites.map((s) => s.cname)).size, 3);
	assert.equal(sites[0].cname, "a.example");
	assert.equal(sites[1].display_name, "A staging");
});

test("nothing is written, and what Umami lacks is reported as unsupported", async () => {
	const s = server();
	await assert.rejects(s.request("/api/v0/sites/id-a", null, "PATCH", false), { kind: "forbidden" });
	await assert.rejects(s.get(`/api/v0/stats/sessions?${RANGE}`), { kind: "badrequest" });
	await assert.rejects(s.get(`/api/v0/stats/total?${RANGE}`, "gone.example"), { kind: "badrequest" });
});

test("a website the key cannot read is not a wrong key", async () => {
	const denied = () => Object.assign(new Error("401"), { kind: "auth" });
	const get = siteErrors(async (path) => { if (path === "/api/me") return {}; throw denied(); });
	await assert.rejects(get("/api/websites/id-a/stats"), { kind: "forbidden" });
	await assert.rejects(get("/api/me/websites"), { kind: "auth" });
	await assert.rejects(siteErrors(async () => { throw denied(); })("/api/websites/id-a/stats"), { kind: "auth" });
});
