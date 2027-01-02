// Umami as a data source: answers the GoatCounter requests of the views with
// data from the Umami API, in the shape GoatCounter would return.
//
// Every count is a visitor (a distinct session in Umami). That is what the
// metrics endpoints count, so totals and lists use the same unit.
import { APIClient } from "./api";
import { t } from "./i18n/index";
import type { APIError } from "./types";

type Get = (path: string) => Promise<any>;
type Metric = { x: string | null; y: number };

const DAY_MS = 86_400_000;
// Umami answers with months instead of days in ranges over seven months, and
// with years instead of months over two years.
const MAX_DAYS = 180;
const MAX_MONTHS = 23;
// The views read hours only in ranges of up to two days and for the last hour.
const HOURLY_DAYS = 3;
// Same limit as pickGroup(): past this the chart uses months.
const MONTHLY_FROM_DAYS = 731;
const PERM_STATS = 64;

const BROWSERS: Record<string, string> = {
	android: "Android Browser", chrome: "Chrome", "chromium-webview": "Chrome (webview)", crios: "Chrome (iOS)",
	edge: "Edge (Legacy)", "edge-chromium": "Edge", "edge-ios": "Edge (iOS)", facebook: "Facebook",
	firefox: "Firefox", fxios: "Firefox (iOS)", ie: "Internet Explorer", instagram: "Instagram",
	ios: "Safari (iOS)", "ios-webview": "iOS (webview)", miui: "MIUI", opera: "Opera", "opera-mini": "Opera Mini",
	safari: "Safari", samsung: "Samsung Internet", silk: "Silk", yandexbrowser: "Yandex",
};
const DEVICES: Record<string, string[]> = { phone: ["mobile"], tablet: ["tablet"], desktop: ["laptop", "desktop"] };
const SEARCH = /^(?:www\.)?(?:google|bing|duckduckgo|ecosia|qwant|startpage|baidu|yandex|(?:[a-z]+\.)?search\.(?:yahoo|brave))\.[a-z.]+$/i;

export const isUmamiKey = (key: string) => /^umami_[0-9a-zA-Z]{32}$/.test(key);
export const isUmami = (client: any) => !!client && !!client.adapter;
// Umami counts visitors, GoatCounter visits: the labels say which.
export const unitKey = (client: any, key: string) => key + (isUmami(client) ? "Visitors" : "");

export function createClient(baseURL: string, apiKey: string): APIClient {
	const client = new APIClient(baseURL, apiKey);
	if (isUmamiKey(apiKey)) client.adapter = umamiAdapter(siteErrors((path) => client._send(client.baseURL + path)));
	return client;
}

// Umami answers 401 both to a wrong key and to a website the key cannot read.
// Only the first one is a reason to ask for the key again.
export function siteErrors(get: Get): Get {
	return async (path) => {
		try { return await get(path); }
		catch (e: any) {
			if (!e || e.kind !== "auth" || !path.startsWith("/api/websites/")) throw e;
			await get("/api/me");
			throw fail("forbidden", t("err.forbidden"));
		}
	};
}

function fail(kind: string, message: string): APIError {
	const err = new Error(message) as APIError;
	err.kind = kind;
	return err;
}

// Commas separate values in a filter, so the ones inside a value are escaped.
const filter = (name: string, values: string[]) =>
	`&${name}=${encodeURIComponent("eq." + values.map((v) => v.replace(/[\\,]/g, "\\$&")).join(","))}`;

function systemFamily(name: string) {
	if (/^windows/i.test(name)) return "Windows";
	if (/^mac ?os/i.test(name)) return "macOS";
	if (/^android/i.test(name)) return "Android";
	return name;
}

function countryName(code: string) {
	const names = (globalThis as any).WORLD_MAP_NAMES || {};
	// The map looks countries up by name, so its own names go first.
	const known = Object.keys(names).find((n) => names[n] === code);
	if (known) return known;
	try { return new Intl.DisplayNames(["en"], { type: "region" }).of(code) || code; }
	catch { return code; }
}

// Split a range at local midnight (or at the start of a month), so that no day
// or month is counted in two requests.
export function splitRange(start: Date, end: Date, unit: "day" | "month"): [Date, Date][] {
	const out: [Date, Date][] = [];
	let from = start;
	while (from < end) {
		const next = unit === "day"
			? new Date(from.getFullYear(), from.getMonth(), from.getDate() + MAX_DAYS)
			: new Date(from.getFullYear(), from.getMonth() + MAX_MONTHS, 1);
		const last = next >= end;
		out.push([from, last ? end : new Date(next.getTime() - 1)]);
		if (last) break;
		from = next;
	}
	return out;
}

// One site for each website. The hostname is the id of a site everywhere else
// in goatdash; a website with a repeated or unusable domain gets its Umami id.
export function toSites(websites: any[]): any[] {
	const seen = new Set<string>();
	return websites.map((w) => {
		const domain = String(w.domain || "").trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
		const usable = /^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?$/.test(domain) && !seen.has(domain);
		if (usable) seen.add(domain);
		return usable
			? { id: w.id, cname: domain, parent: 1 }
			: { id: w.id, cname: w.id, parent: 1, link_domain: domain || w.name, display_name: w.name };
	});
}

export function umamiAdapter(get: Get) {
	let sites: Promise<any[]> | null = null;

	async function fetchSites() {
		const all: any[] = [];
		for (let page = 1; ; page++) {
			const res = await get(`/api/me/websites?includeTeams=true&pageSize=100&page=${page}`);
			const rows = (res && res.data) || [];
			all.push(...rows);
			if (!rows.length || all.length >= (res.count || 0)) break;
		}
		const list = toSites(all);
		await Promise.all(list.map(async (s) => {
			try { s.first_hit_at = (await get(`/api/websites/${s.id}/daterange`)).startDate || undefined; }
			catch { /* "All" falls back to its fixed start */ }
		}));
		return list;
	}
	function loadSites(force = false) {
		if (!sites || force) {
			const p = fetchSites();
			sites = p;
			p.catch(() => { if (sites === p) sites = null; });
		}
		return sites;
	}

	async function stats(site: any, page: string, item: string | null, params: URLSearchParams, summary: boolean) {
		const start = new Date(params.get("start") || ""), end = new Date(params.get("end") || "");
		const limit = Number(params.get("limit")) || 20;
		const names = (params.get("include_paths") || "").split(",").filter(Boolean);
		const base = `/api/websites/${site.id}/`;
		const byPath = names.length ? filter("path", names) : "";
		const range = (a: Date, b: Date) => `startAt=${a.getTime()}&endAt=${b.getTime()}`;
		const metrics = async (type: string, extra = "", max = limit): Promise<{ rows: Metric[]; more: boolean }> => {
			// One more than asked for tells whether the list was cut.
			const rows = await get(`${base}metrics?${range(start, end)}&type=${type}&limit=${max + 1}${byPath}${extra}`);
			return { rows: rows.slice(0, max).filter((r: Metric) => r.x), more: rows.length > max };
		};
		const series = async (a: Date, b: Date, unit: string, zone: string): Promise<Metric[]> =>
			(await get(`${base}pageviews?${range(a, b)}&unit=${unit}&timezone=${encodeURIComponent(zone)}${byPath}`)).sessions || [];

		// Hours are in UTC, like in GoatCounter.
		const hourly = async () => {
			const from = new Date(Math.max(start.getTime(), end.getTime() - HOURLY_DAYS * DAY_MS));
			const days = new Map<string, number[]>();
			for (let t = Date.parse(from.toISOString().slice(0, 10)); t <= end.getTime(); t += DAY_MS) {
				days.set(new Date(t).toISOString().slice(0, 10), new Array(24).fill(0));
			}
			(await series(from, end, "hour", "UTC")).forEach((r) => {
				const hours = days.get(String(r.x).slice(0, 10));
				if (hours) hours[Number(String(r.x).slice(11, 13))] += Number(r.y);
			});
			return days;
		};
		const grouped = async (type: string, nameOf: (x: string) => string) => {
			const { rows, more } = await metrics(type, "", 100);
			const out = new Map<string, { id: string; name: string; count: number }>();
			rows.forEach((r) => {
				const name = nameOf(r.x as string);
				const row = out.get(name) || { id: name, name, count: 0 };
				row.count += Number(r.y);
				out.set(name, row);
			});
			return { stats: [...out.values()].sort((a, b) => b.count - a.count), more };
		};
		const plain = ({ rows, more }: { rows: Metric[]; more: boolean }, nameOf = (x: string) => x) =>
			({ stats: rows.map((r) => ({ id: r.x, name: nameOf(r.x as string), count: Number(r.y) })), more });

		if (page === "total" && !item) {
			if (summary) return { total: Number((await get(`${base}stats?${range(start, end)}${byPath}`)).visitors) || 0 };
			const first = site.first_hit_at ? new Date(site.first_hit_at) : null;
			const from = first && first > start ? first : start;
			const unit = (end.getTime() - start.getTime()) / DAY_MS > MONTHLY_FROM_DAYS ? "month" : "day";
			const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
			const [sum, hours, events, ...parts] = await Promise.all([
				get(`${base}stats?${range(start, end)}${byPath}`),
				hourly(),
				get(`${base}metrics?${range(start, end)}&type=event&limit=500${byPath}`),
				...splitRange(from, end, unit).map(([a, b]) => series(a, b, unit, zone)),
			]);
			const days = new Map<string, any>();
			const dayRow = (day: string) => {
				if (!days.has(day)) days.set(day, { day, daily: 0 });
				return days.get(day);
			};
			// Umami ends these with a Z, but they are days of the time zone asked for.
			parts.flat().forEach((r: Metric) => { dayRow(String(r.x).slice(0, 10)).daily += Number(r.y); });
			hours.forEach((h, day) => { dayRow(day).hourly = h; });
			const total = Number(sum.visitors) || 0;
			return {
				total,
				total_utc: total,
				total_events: events.reduce((a: number, r: Metric) => a + Number(r.y), 0),
				stats: [...days.values()].sort((a, b) => a.day.localeCompare(b.day)),
			};
		}
		if (page === "hits") {
			if (item) {
				const { rows, more } = await metrics("referrer", filter("path", [item]));
				return { refs: rows.map((r) => ({ name: r.x, count: Number(r.y), ref_scheme: "h" })), more };
			}
			if (summary) {
				const hours = await hourly();
				return { hits: [{ path: "", count: 0, stats: [...hours].map(([day, h]) => ({ day, hourly: h })) }], more: false };
			}
			const { rows, more } = await metrics("path");
			return { hits: rows.map((r) => ({ path: r.x, path_id: r.x, count: Number(r.y) })), more };
		}
		if (page === "toprefs") {
			if (item) return plain(await metrics("path", filter("referrer", [item])));
			const [refs, channels] = await Promise.all([metrics("referrer"), metrics("channel")]);
			const direct = channels.rows.find((r) => r.x === "direct");
			return {
				stats: [
					...refs.rows.map((r) => ({ id: r.x, name: r.x, count: Number(r.y), ref_scheme: SEARCH.test(r.x as string) ? "g" : "h" })),
					...(direct ? [{ name: "", count: Number(direct.y), ref_scheme: "o" }] : []),
				],
				more: refs.more,
			};
		}
		if (page === "browsers") {
			// Umami does not keep browser versions.
			if (item) return { stats: [], more: false };
			return plain(await metrics("browser"), (x) => BROWSERS[x] || x);
		}
		if (page === "systems") {
			if (!item) return grouped("os", systemFamily);
			const { rows } = await metrics("os", "", 100);
			return plain({ rows: rows.filter((r) => systemFamily(r.x as string) === item), more: false });
		}
		if (page === "sizes") {
			if (item) return plain(await metrics("screen", filter("device", DEVICES[item] || [item])));
			return grouped("device", (x) => Object.keys(DEVICES).find((k) => DEVICES[k].includes(x)) || "unknown");
		}
		if (page === "locations") {
			// Umami has region codes but not their names, so the detail shows cities.
			if (item) return plain(await metrics("city", filter("country", [item])));
			return plain(await metrics("country"), countryName);
		}
		if (page === "languages" && !item) return plain(await metrics("language"));
		if (page === "campaigns") {
			if (item) return plain(await metrics("referrer", filter("utmCampaign", [item])));
			return plain(await metrics("utmCampaign"));
		}
		throw fail("badrequest", "Not available with Umami: " + page);
	}

	return async function request(endpoint: string, site: string | null | undefined, method: string, summary: boolean): Promise<any> {
		const url = new URL(endpoint, "https://umami.invalid");
		const path = url.pathname.replace(/^\/api\/v0\//, "");
		if (path === "test" || path === "me") {
			const { user } = await get("/api/me");
			// Only reading: goatdash must not offer to edit an Umami website.
			return { user: { email: user.username }, token: { permissions: PERM_STATS, sites: [-1] } };
		}
		if (method !== "GET") throw fail("forbidden", "goatdash only reads from Umami");
		if (path === "sites") return { sites: (await loadSites(true)).map((s) => ({ ...s })) };
		const list = await loadSites();
		const current = site ? list.find((s) => s.cname === site) : list[0];
		if (!current) throw fail("badrequest", "Unknown site: " + (site || "-"));
		if (path === "paths") {
			const now = Date.now();
			const from = current.first_hit_at ? Date.parse(current.first_hit_at) : now - 365 * DAY_MS;
			const rows: Metric[] = await get(`/api/websites/${current.id}/metrics?startAt=${from}&endAt=${now}&type=path&limit=1000`);
			return { paths: rows.map((r) => ({ id: r.x, path: r.x, event: false })), more: false };
		}
		const m = /^stats\/([a-z-]+)(?:\/(.+))?$/.exec(path);
		if (!m) throw fail("badrequest", "Not available with Umami: " + path);
		return stats(current, m[1], m[2] ? decodeURIComponent(m[2]) : null, url.searchParams, summary);
	};
}
