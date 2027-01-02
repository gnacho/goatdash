// Home view: one card per site, 24h window, sorting and search.
import { homeSiteList, onSiteChange, showDashboard, siteDomain, siteIcoEl } from "./bridge/sites-helpers";
import { loadData } from "./dashboard";
import { handleAuthError } from "./bridge/session";
import { $ } from "./dom";
import { readStore, safeStore } from "./settings";
import { t } from "./i18n/index";
import { animateNum, fmtNum, fmtPct, monotoneArea, monotoneLine } from "./util";
import { client, demoMode, homeData, homeQuery, homeSort, homeToken, setDataLoading, setHomeData, setHomeToken, sitesFailed } from "./state";
import { emptyEl, renderHomeDemo } from "./render/cards";
import { homeEmptyState } from "./render/home-empty";
import { placeChildren } from "./render/place";
import { retrySites } from "./bridge/sites-helpers";

function homeWindow() {
	const end = new Date();
	end.setMinutes(0, 0, 0);
	const start = new Date(end.getTime() - 24 * 3600_000);
	return { start, end };
}

const homeQS = (a: any, b: any) => `?start=${encodeURIComponent(a.toISOString())}&end=${encodeURIComponent(b.toISOString())}`;

// Solo `false` cuenta: una instancia anterior al campo, o un sitio servido sin
// él, deja `received_data` como undefined y ahí se carga con normalidad.
function neverReceivedData(e: any) {
	return !!e.site && e.site.received_data === false;
}

function buildHourlySeries(hitsData: any, start: any, end: any) {
	const map = new Map();
	(hitsData.hits || []).forEach((h: any) => {
		(h.stats || []).forEach((s: any) => {
			if (!s.hourly) return;
			s.hourly.forEach((v: any, hour: any) => {
				if (v <= 0) return;
				const k = `${s.day}T${String(hour).padStart(2, "0")}:00:00Z`;
				map.set(k, (map.get(k) || 0) + v);
			});
		});
	});
	const t0 = start.getTime(), t1 = end.getTime();
	return [...map.entries()]
		.filter(([ts]) => { const d = new Date(ts).getTime(); return d >= t0 && d < t1; })
		.sort((a, b) => a[0].localeCompare(b[0]))
		.map(([ts, count]) => ({ ts, count }));
}

function sparklineSVG(series: any) {
	const ns = "http://www.w3.org/2000/svg";
	const W = 240, H = 44;
	const svg = document.createElementNS(ns, "svg") as any;
	svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
	svg.setAttribute("preserveAspectRatio", "none");
	svg.setAttribute("class", "spark");
	if (!series || !series.length) return svg;
	const max = Math.max(...series.map((s: any) => s.count), 1);
	const n = series.length;
	const x = (i: any) => (n === 1 ? W / 2 : (i / (n - 1)) * W);
	const y = (v: any) => H - 3 - (v / max) * (H - 8);
	const pts = series.map((s: any, i: any) => [x(i), y(s.count)]);
	const line = monotoneLine(pts);
	const area = monotoneArea(pts, H);
	const defs = document.createElementNS(ns, "defs") as any;
	const grad = document.createElementNS(ns, "linearGradient") as any;
	grad.id = "sparkFill";
	grad.setAttribute("x1", "0"); grad.setAttribute("y1", "0");
	grad.setAttribute("x2", "0"); grad.setAttribute("y2", "1");
	const stop1 = document.createElementNS(ns, "stop") as any;
	stop1.setAttribute("offset", "0%");
	stop1.setAttribute("stop-color", "var(--chart-line)");
	stop1.setAttribute("stop-opacity", "0.25");
	const stop2 = document.createElementNS(ns, "stop") as any;
	stop2.setAttribute("offset", "100%");
	stop2.setAttribute("stop-color", "var(--chart-line)");
	stop2.setAttribute("stop-opacity", "0");
	grad.append(stop1, stop2);
	defs.appendChild(grad);
	svg.appendChild(defs);
	const areaEl = document.createElementNS(ns, "path") as any;
	areaEl.setAttribute("d", area);
	areaEl.setAttribute("fill", "url(#sparkFill)");
	svg.appendChild(areaEl);
	const lineEl = document.createElementNS(ns, "path") as any;
	lineEl.setAttribute("d", line);
	lineEl.setAttribute("class", "spark-line");
	svg.appendChild(lineEl);
	return svg;
}
export const HOME_CACHE_KEY = "gc-home-cache-v1";

let homeRefreshing = false;   // refresco en curso: mantener el orden visible
let homeRenderQueued = false; // hay un render pendiente para el siguiente frame

// Un solo render por frame: antes, cada tarjeta que llegaba llamaba a
// renderHome y con 20 sitios eran 20 reordenaciones completas de la rejilla.
// Con la pestaña oculta requestAnimationFrame no corre, así que el repintado
// se aplaza hasta volver a ser visible, con los datos ya frescos.
export function scheduleRenderHome() {
	if (homeRenderQueued) return;
	homeRenderQueued = true;
	requestAnimationFrame(() => { homeRenderQueued = false; renderHome(); });
}

const HOME_CACHE_MAX_AGE_MS = 7 * 24 * 3600_000;

function homeCacheKeyFor(e: any) { return e.isAccount ? "@" : e.cname; }

function homeCacheRead() {
	try {
		const raw = readStore(HOME_CACHE_KEY);
		if (!raw) return null;
		const obj = JSON.parse(raw);
		if (!obj || !obj.sites || (Date.now() - (obj.ts || 0)) > HOME_CACHE_MAX_AGE_MS) return null;
		return obj.sites;
	} catch { return null; }
}

function homeCacheWrite() {
	try {
		const sites: Record<string, unknown> = {};
		homeData.forEach((e) => {
			if (e.status !== "ready" || e.visitors === null) return;
			sites[homeCacheKeyFor(e)] = { visitors: e.visitors, prev: e.prev, series: e.series };
		});
		safeStore(HOME_CACHE_KEY, JSON.stringify({ ts: Date.now(), sites }));
	} catch { /* cuota u otro: la caché es best-effort */ }
}
export async function loadHome(force = false) {
	setDataLoading(true);
	try {
		await loadHomeInner(force);
	} finally {
		setDataLoading(false);
	}
}

async function loadHomeInner(force = false) {
	if (demoMode) { renderHomeDemo(); return; }
	if (!client) return;
	const token = { cancelled: false };
	setHomeToken(token);

	// Pintado inmediato desde la caché (si la hay): en una recarga se ven
	// los datos al instante y el refresco llega en segundo plano. En un
	// refresco (force) se conservan los datos ya mostrados: volver a
	// poner "loading" aquí hacía que TODAS las tarjetas parpadearan con
	// skeletons en cada auto-refresh.
	const cached = force ? null : homeCacheRead();
	setHomeData(homeSiteList().map((e) => {
		// /api/v0/sites dice con `received_data` si el sitio ha recibido algún
		// dato alguna vez (se pone a 1 con el primer hit y no se vuelve a
		// bajar). Un sitio que nunca lo ha recibido no necesita tres
		// peticiones para pintar ceros: se marca aquí y se salta la carga.
		if (neverReceivedData(e)) {
			return { ...e, status: "nodata", visitors: 0, prev: null, series: null, error: null };
		}
		const prev = homeData.find((h) => h.isAccount === e.isAccount && h.cname === e.cname);
		if (force && prev && (prev.status === "ready" || prev.status === "error")) {
			return { ...e, status: prev.status, visitors: prev.visitors, prev: prev.prev, series: prev.series, error: prev.error };
		}
		const c = cached && cached[homeCacheKeyFor(e)];
		if (c) return { ...e, status: "ready", visitors: c.visitors, prev: c.prev, series: c.series, error: null };
		return { ...e, status: "loading", visitors: null, prev: null, series: null, error: null };
	}));
	renderHome();
	const { start, end } = homeWindow();
	// Durante el refresco las tarjetas conservan el orden visible en vez de
	// reordenarse con cada número que llega. Al terminar se ordena una vez.
	homeRefreshing = true;
	try {
		await Promise.all(homeData.map((e) => loadHomeTotal(e, start, end, token, force)));
	} finally {
		homeRefreshing = false;
	}
	if (token.cancelled) return;
	homeCacheWrite();
	scheduleRenderHome();
	// Fase 2: sparkline y tendencia. Los números ya están en pantalla, así que
	// no se espera para dar el refresco por terminado.
	void Promise.all(homeData.flatMap((e) => {
		const jobs: Promise<any>[] = [loadHomeTrend(e, start, end, token)];
		if (e.status === "ready") jobs.push(loadHomeSeries(e, start, end, token));
		return jobs;
	})).then(() => {
		if (token.cancelled) return;
		homeCacheWrite();
		scheduleRenderHome();
	});
}

// Fase 1: visitantes de las últimas 24h. Es lo único que bloquea el refresco
// visible, así que con 20 sitios son 20 peticiones y no 60. Los números
// aparecen en cuanto llega su total, sin esperar al sparkline ni a la
// tendencia.
async function loadHomeTotal(e: any, start: any, end: any, token: any, force: any) {
	if (e.status === "nodata") return;
	const site = e.isAccount ? null : e.cname;
	try {
		const total = await client.request(`/api/v0/stats/total${homeQS(start, end)}`, {
			site,
			summary: true,
			cacheKey: `s:${site || "@"}:home:total`,
			forceRefresh: !!force,
		});
		if (token && token.cancelled) return;
		e.visitors = total.total ?? total.total_utc ?? 0;
		e.error = null;
		e.status = "ready";
		scheduleRenderHome();
	} catch (err: any) {
		if (token && token.cancelled) return;
		if (err && err.kind === "auth") { handleAuthError(err.message); return; }
		// Si ya había datos (caché pintada al instante), no la sustituimos
		// por un error: se mantiene lo cacheado hasta que el refresco vaya.
		if (e.status === "ready" && e.visitors !== null) { e.error = err; }
		else { e.status = "error"; e.error = err; }
		scheduleRenderHome();
	}
}

// Fase 2a: serie horaria del sparkline. Se cachea 6 min (no forceRefresh):
// el sparkline no necesita refrescarse cada minuto y así un auto-refresh de
// 1 min gasta 20 peticiones en vez de 40 y un auto-refresh de 5 min reusa
// la serie. Si falla se mantiene la anterior.
async function loadHomeSeries(e: any, start: any, end: any, token: any) {
	const site = e.isAccount ? null : e.cname;
	try {
		const hits = await client.request(`/api/v0/stats/hits${homeQS(start, end)}&limit=20`, {
			site,
			summary: true,
			cacheKey: `s:${site || "@"}:home:hits`,
			cacheTTL: 360_000,
		});
		if (token && token.cancelled) return;
		e.series = buildHourlySeries(hits, start, end);
		scheduleRenderHome();
	} catch { /* sparkline anterior */ }
}

// Total del periodo anterior para el % de tendencia. Va en una segunda fase,
// después de que las tarjetas ya tengan número y sparkline, y no bloquea el
// refresco. La ventana está alineada a la hora: la clave lleva la hora de fin
// y el dato se reaprovecha durante esa hora, así que un auto-refresh cada
// 5 min no repite estas peticiones.
async function loadHomeTrend(e: any, start: any, end: any, token: any) {
	if (e.status !== "ready") return;
	const site = e.isAccount ? null : e.cname;
	const pStart = new Date(start.getTime() - 24 * 3600_000);
	try {
		const prev = await client.request(`/api/v0/stats/total${homeQS(pStart, start)}`, {
			site,
			summary: true,
			cacheKey: `s:${site || "@"}:home:prev:${end.toISOString()}`,
			cacheTTL: 3600_000,
		});
		if (token && token.cancelled) return;
		e.prev = prev.total ?? prev.total_utc ?? 0;
		scheduleRenderHome();
	} catch { /* sin periodo previo: la tendencia queda oculta */ }
}
export function renderHome() {
	const grid = $("#home-grid");
	if (!grid) return;
	const q = homeQuery.trim().toLowerCase();
	const items = homeData.filter((e) => !q || e.name.toLowerCase().includes(q) || (e.cname || "").toLowerCase().includes(q));
	const dir = homeSort.dir === "asc" ? 1 : -1;
	if (homeRefreshing) {
		// Orden actual de la rejilla: durante el refresco las tarjetas no
		// saltan de sitio con cada número que llega. Las nuevas van al final.
		const order = new Map([...grid.children].map((c, i) => [(c as HTMLElement).dataset.site ?? "", i]));
		items.sort((a, b) => (order.get(a.cname || "") ?? Number.MAX_SAFE_INTEGER)
			- (order.get(b.cname || "") ?? Number.MAX_SAFE_INTEGER));
	} else {
		items.sort((a, b) => {
			if (homeSort.by === "name") {
				return dir * a.name.toLowerCase().localeCompare(b.name.toLowerCase())
					|| (b.visitors ?? -1) - (a.visitors ?? -1);
			}
			const av = a.status === "ready" ? a.visitors : -1;
			const bv = b.status === "ready" ? b.visitors : -1;
			return dir * (av - bv) || a.name.toLowerCase().localeCompare(b.name.toLowerCase());
		});
	}
	if (!items.length) {
		[...grid.children].forEach((c) => c.remove());
		const empty = homeEmptyState(items.length, !!q, sitesFailed);
		if (!empty) return;
		grid.appendChild(emptyEl(
			t(empty.key),
			empty.retry ? { label: t("err.retry"), onClick: () => { retrySites(); } } : undefined,
		));
		return;
	}
	// Refresco en caliente: se reutilizan las tarjetas existentes (cabecera
	// con icono/nombre/URL intactos) y solo se anima el número, la tendencia
	// y el sparkline. placeChildren no toca las que ya están en su sitio:
	// reinsertarlas les quitaba el :hover y la tarjeta bajo el ratón parpadeaba.
	const prev: Record<string, HTMLElement> = {};
	[...grid.children].forEach((c) => { const ce = c as HTMLElement; prev[ce.dataset.site ?? ""] = ce; });
	const els = items.map((e) => updateHomeCard(prev[e.cname || ""] || null, e));
	placeChildren(grid, els);
}

function updateHomeCard(old: any, e: any) {
	if (old && e.status === "ready"
		&& !old.classList.contains("home-card-loading")
		&& !old.classList.contains("home-card-error")) {
		const numEl = old.querySelector(".home-num");
		if (numEl) animateNum(numEl, e.visitors);
		const trendRow = old.querySelector(".home-trend");
		if (trendRow) trendRow.replaceWith(homeTrendEl(e));
		const spark = old.querySelector("svg.spark");
		if (spark) spark.replaceWith(sparklineSVG(e.series));
		return old;
	}
	if (old) old.remove();
	return homeCardEl(e);
}

function homeTrendEl(e: any) {
	const trendRow = document.createElement("span");
	trendRow.className = "home-trend";
	let trend: number | null = null;
	if (e.prev === 0 && e.visitors > 0) trend = 100;
	else if (e.prev > 0) trend = ((e.visitors - e.prev) / e.prev) * 100;
	if (trend !== null && isFinite(trend)) {
		const span = document.createElement("span");
		span.className = trend >= 0 ? "trend-up" : "trend-down";
		span.textContent = fmtPct(trend);
		trendRow.append(span, " " + t("home.vsPrev"));
	} else {
		trendRow.textContent = "—";
	}
	return trendRow;
}

function homeCardEl(e: any) {
	const card = document.createElement("button");
	card.type = "button";
	card.className = "home-card";
	card.dataset.site = e.cname || "";

	const head = document.createElement("span");
	head.className = "home-card-head";
	head.appendChild(siteIcoEl(e, "home-icon"));
	const names = document.createElement("span");
	names.className = "home-names";
	const nm = document.createElement("span");
	nm.className = "home-name";
	nm.textContent = e.name;
	const sub = document.createElement("small");
	sub.className = "home-cname";
	sub.textContent = e.isAccount ? t("home.account") : (siteDomain(e.site) || e.cname);
	names.append(nm, sub);
	head.append(names);

	if (e.status === "loading") {
		card.classList.add("home-card-loading");
		card.disabled = true;
		const body = document.createElement("span");
		body.className = "home-card-body";
		body.innerHTML = '<span class="skeleton sk-value home-skel-num"></span><span class="skeleton sk-label home-skel-cap"></span><span class="skeleton spark-skel"></span>';
		card.append(head, body);
		return card;
	}

	if (e.status === "error") {
		card.classList.add("home-card-error");
		const body = document.createElement("span");
		body.className = "home-card-body";
		const msg = document.createElement("span");
		msg.className = "home-error";
		msg.textContent = t("err.failed");
		const retry = document.createElement("span");
		retry.className = "home-retry";
		retry.textContent = t("err.retry");
		body.append(msg, retry);
		card.append(head, body);
		card.addEventListener("click", () => {
			e.status = "loading";
			renderHome();
			const { start, end } = homeWindow();
			loadHomeTotal(e, start, end, homeToken, true);
			loadHomeSeries(e, start, end, homeToken);
			loadHomeTrend(e, start, end, homeToken);
		});
		return card;
	}

	if (e.status === "nodata") {
		card.classList.add("home-card-nodata");
		card.setAttribute("aria-label", e.name + " · " + t("home.noData"));
		const body = document.createElement("span");
		body.className = "home-card-body";
		const num = document.createElement("span");
		num.className = "home-num";
		num.textContent = "—";
		const cap = document.createElement("span");
		cap.className = "home-cap";
		cap.textContent = t("home.noData");
		body.append(num, cap);
		card.append(head, body);
		// Sigue siendo pulsable: el panel del sitio explica cómo instalar el
		// contador, que es justo lo que le falta a un sitio sin datos.
		if (!demoMode) card.addEventListener("click", () => onSiteChange(e.isAccount ? null : e.cname));
		return card;
	}

	// ready
	card.setAttribute("aria-label", e.name);
	const body = document.createElement("span");
	body.className = "home-card-body";
	const num = document.createElement("span");
	num.className = "home-num";
	num.textContent = fmtNum(e.visitors);
	const cap = document.createElement("span");
	cap.className = "home-cap";
	cap.textContent = t("home.visitors24");
	body.append(num, cap, sparklineSVG(e.series), homeTrendEl(e));
	card.append(head, body);
	if (!demoMode) {
		card.addEventListener("click", () => onSiteChange(e.isAccount ? null : e.cname));
	} else {
		card.addEventListener("click", () => { showDashboard(); loadData(); });
	}
	return card;
}
export function syncTopbarHeight() {
	const tb = $(".topbar");
	if (tb) document.documentElement.style.setProperty("--topbar-h", tb.offsetHeight + "px");
}
