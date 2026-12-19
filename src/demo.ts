// Demo mode: fixture data for the public demo host.
import { $ } from "./dom";
import { deviceLabel } from "./geo";
import { donutIconFor } from "./icons";
import { panelTotal, setConfig, setDemoMode, setSitesList } from "./state";
import { renderDonut } from "./render/donut";
import { renderGeo } from "./render/lists";
import { renderCampaignsInto } from "./render/campaigns";
import { drillDetail } from "./donut-drill";
import { assetUrl } from "./assets";

let fixturesPromise: Promise<void> | null = null;

export function loadFixtures(): Promise<void> {
	if ((window as any).GOATDASH_DEMO) return Promise.resolve();
	if (fixturesPromise) return fixturesPromise;
	fixturesPromise = new Promise<void>((resolve, reject) => {
		const s = document.createElement("script");
		s.src = assetUrl("fixtures.js");
		s.onload = () => (window as any).GOATDASH_DEMO ? resolve() : reject(new Error("fixtures.js loaded without data"));
		s.onerror = () => reject(new Error("fixtures.js failed to load"));
		document.body.appendChild(s);
	});
	fixturesPromise.catch(() => { fixturesPromise = null; });
	return fixturesPromise;
}

export function isDemoHost() {
	const h = location.hostname || "";
	return h === "demo.goatdash.cloudless.club" || h.endsWith(".demo.goatdash.cloudless.club");
}
export function injectDemoTracker() {
	(window as any).goatcounter = { path: (p: any) => "/demo" + p }; // any: goatcounter.js global
	const s = document.createElement("script");
	s.async = true;
	s.dataset.goatcounter = "https://stats.goatdash.cloudless.club/count";
	s.src = "https://stats.goatdash.cloudless.club/count.js";
	document.head.appendChild(s);
}
export function enterDemoMode() {
	setDemoMode(true);
	setConfig({ baseURL: "_demo_", apiKey: "_demo_", me: { site: { cname: "Demo site", code: "demo" } } });
	// Las fixtures traían una lista de sitios que NADIE leía: en demo
	// `sitesList` se quedaba vacía, así que el preset "Siempre" no encontraba
	// ningún `first_hit_at` y se iba al año 2000 (media diaria de 54 visitas
	// en vez de 483). La demo tiene que recorrer el mismo camino que
	// producción, que es de donde salió #103.
	const demo = (window as any).GOATDASH_DEMO;
	if (demo && Array.isArray(demo.sites)) setSitesList(demo.sites);
}

export function renderGeoDemo(data: any) {
	// Sin `total` explícito a propósito: la API real tampoco lo devuelve, así
	// que la demo pasa por el mismo camino (panelTotal) que producción.
	renderGeo($("#geo-map-body"), $("#geo-list-body"), data.locations.stats, null, null, data.locations.more);
}

export function renderDonutsDemo(data: any) {
	renderDonut($("#browsers-body"), data.browsers.stats, { more: data.browsers.more, page: "browsers", iconFor: donutIconFor("browsers"), onDrill: (item: any) => drillDetail("browsers", item) });
	renderDonut($("#systems-body"), data.systems.stats, { more: data.systems.more, page: "systems", iconFor: donutIconFor("systems"), onDrill: (item: any) => drillDetail("systems", item) });
	renderDonut($("#sizes-body"), data.sizes.stats.map((i: any) => ({ ...i, name: deviceLabel(i.id || i.name), apiId: i.id || i.name })), { more: data.sizes.more, page: "sizes", iconFor: donutIconFor("sizes"), onDrill: (item: any) => drillDetail("sizes", item) });
}

export function renderCampaignsDemo(stats: any, more?: boolean) {
	renderCampaignsInto($("#campaigns-body"), stats, panelTotal, more);
}
