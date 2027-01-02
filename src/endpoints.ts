// Endpoint building and cache keys for the stats API.
import { getPreviousRange } from "./datetime";
import { pathFilter } from "./state";

const ENDPOINTS = {
	total: "total",
	hits: "hits",
	browsers: "browsers",
	systems: "systems",
	sizes: "sizes",
	locations: "locations",
	languages: "languages",
	campaigns: "campaigns",
	toprefs: "toprefs",
	sessions: "sessions",
	channels: "channels",
	entries: "entries",
	exits: "exits",
	engagement: "engagement",
	notFound: "not-found",
	goals: "goals",
};
// Topes reales del servidor en v2.7.0 (handlers/api.go): sin `limit` explícito
// /api/v0/stats/{page} devuelve 20 filas, y acepta hasta apiMax = 100. Pedir
// menos de lo permitido recortaba en silencio el mapa, la lista de países y las
// donas en cualquier sitio con más de 20 valores distintos.
const API_MAX = 100;
const LIMITS: Record<string, number> = {
	browsers: API_MAX,
	systems: API_MAX,
	sizes: API_MAX,
	locations: API_MAX,
	languages: API_MAX,
	campaigns: API_MAX,
	toprefs: API_MAX,
	channels: API_MAX,
	entries: API_MAX,
	exits: API_MAX,
	engagement: API_MAX,
	notFound: API_MAX,
};
// El filtro de rutas vale para TODOS los endpoints de /stats (KPIs, páginas,
// referrers, idiomas, navegadores, sistemas, tamaños, ubicaciones, campañas y
// los paneles de detalle), así que se añade aquí una sola vez. La caché ya
// separa por filtro (cacheNS en cache.ts), así que no hay riesgo de mezclar.
// `limit` explícito para los paneles de detalle, que reutilizan esta query para
// construir /api/v0/stats/{page}/{id} y piden menos filas. Va como parámetro y
// no como `extra` para que nunca salgan dos `limit` en la misma URL.
export function endpointFor(key: any, start: any, end: any, extra = "", limit?: number) {
	const iso = (d: any) => d.toISOString();
	const q = `?start=${encodeURIComponent(iso(start))}&end=${encodeURIComponent(iso(end))}`;
	let path = `/api/v0/stats/${(ENDPOINTS as Record<string, string>)[key]}`;
	const lim = limit !== undefined ? limit : key === "hits" ? (pathFilterQS() ? 100 : 20) : LIMITS[key];
	if (lim) path += `?limit=${lim}`;
	return path + (path.includes("?") ? "&" : "?") + q.replace(/^\?/, "") + extra + pathFilterQS();
}

function pathFilterQS() {
	if (!pathFilter || !pathFilter.names || !pathFilter.names.length) return "";
	return "&include_paths=" + encodeURIComponent(pathFilter.names.join(",")) + "&path_by_name=true";
}
export function buildEndpointSet(range: any) {
	const prev = getPreviousRange(range.start, range.end);
	return {
		total: endpointFor("total", range.start, range.end),
		hits: endpointFor("hits", range.start, range.end),
		prev: endpointFor("total", prev.start, prev.end),
		languages: endpointFor("languages", range.start, range.end),
		toprefs: endpointFor("toprefs", range.start, range.end),
		browsers: endpointFor("browsers", range.start, range.end),
		systems: endpointFor("systems", range.start, range.end),
		sizes: endpointFor("sizes", range.start, range.end),
		locations: endpointFor("locations", range.start, range.end),
		campaigns: endpointFor("campaigns", range.start, range.end),
	};
}
// Endpoints que solo tienen los servidores GoatCounter más nuevos.
export function buildExtraEndpointSet(range: any): Record<string, string> {
	const out: Record<string, string> = {};
	for (const key of ["sessions", "channels", "entries", "exits", "engagement", "notFound"]) {
		out[key] = endpointFor(key, range.start, range.end);
	}
	// /stats/goals rechaza los parámetros que no conoce, y no filtra por ruta.
	if (!pathFilterQS()) out.goals = endpointFor("goals", range.start, range.end);
	return out;
}
