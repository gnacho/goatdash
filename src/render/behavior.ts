// Channels, sessions, entry and exit pages, reading time, goals, broken links.
import { bounceRate, fmtDuration, goalCount } from "../extras";
import { $ } from "../dom";
import { t } from "../i18n/index";
import { canWriteSite } from "../permissions";
import { demoMode, extrasData } from "../state";
import { fmtNum } from "../util";
import { emptyEl } from "./cards";
import { renderTopList, toggleDetail } from "./lists";
import { activatePanelTab } from "./tabs";

const pct = (n: number | null) => (n === null ? "—" : Math.round(n) + "%");
const bounceText = (row: any) => t("behavior.bounceOf", { n: pct(bounceRate(row)) });

export function renderChannelsInto(body: any, { full = false } = {}) {
	const res = extrasData.channels || {};
	const items = res.stats || [];
	renderTopList(body, items, {
		// Una sesión tiene un solo canal, así que aquí sumar las filas sí vale.
		total: items.reduce((a: number, i: any) => a + i.count, 0),
		rank: false,
		max: full ? 0 : 8,
		formatName: (i) => t("channel." + i.id),
		onRowClick: (item: any, row: any) => {
			const demo = demoMode ? GOATDASH_DEMO.channelDetails[item.id] || [] : null;
			toggleDetail(row, "channels", item.id, t("channel." + item.id), { demo, kind: "stats" });
		},
	});
}

function renderSessionPages(body: any, res: any, full: boolean) {
	const sessions = (extrasData.sessions || {}).sessions;
	renderTopList(body, res.stats || [], {
		total: sessions || undefined,
		more: res.more,
		max: full ? 0 : 8,
		nameSub: bounceText,
	});
}

function renderEngagement(body: any, res: any, full: boolean) {
	const items = (res.paths || []).map((p: any) => ({ ...p, name: p.path, count: p.seconds }));
	if (!items.length) {
		body.innerHTML = "";
		body._softKey = null;
		body.appendChild(emptyEl(t("behavior.noEngagement")));
		return;
	}
	renderTopList(body, items, {
		more: res.more,
		max: full ? 0 : 8,
		fmtCount: fmtDuration,
		nameSub: (i) => t("behavior.scrollOf", { n: pct(i.scroll), views: fmtNum(i.views) }),
	});
}

function goalRows(goal: any) {
	const steps = goal.steps || [];
	return steps.map((s: any, i: number) => {
		const prev = i ? steps[i - 1].count : goal.sessions;
		return { name: `${i + 1}. ${s.path}`, count: s.count, note: prev ? `(${pct((s.count / prev) * 100)})` : "" };
	});
}

function renderGoals(body: any, res: any, full: boolean) {
	const goals = res.goals || [];
	if (!goals.length) {
		body.innerHTML = "";
		body._softKey = null;
		body.appendChild(emptyEl(t("goals.none"), {
			label: t("goals.add"),
			onClick: () => $("#site-settings-btn").click(),
		}));
		return;
	}
	renderTopList(body, goals.map((g: any) => ({ ...g, count: goalCount(g) })), {
		total: goals[0].sessions || undefined,
		max: full ? 0 : 8,
		rank: false,
		nameSub: (g) => g.steps.map((s: any) => s.path).join(" > "),
		onRowClick: (item: any, row: any) => {
			// Un refresco reutiliza las filas: los datos se leen al abrir.
			const cur = ((extrasData.goals || {}).goals || []).find((g: any) => g.name === item.name) || item;
			toggleDetail(row, "goals", null, item.name, { demo: goalRows(cur) });
		},
	});
}

function renderNotFound(body: any, res: any, full: boolean) {
	const items = res.stats || [];
	if (!items.length) {
		body.innerHTML = "";
		body._softKey = null;
		body.appendChild(emptyEl(t("behavior.noBroken")));
		return;
	}
	renderTopList(body, items, {
		more: res.more,
		max: full ? 0 : 8,
		onRowClick: (item: any, row: any) => {
			const demo = demoMode ? GOATDASH_DEMO.notFoundRefs[item.name] || [] : null;
			toggleDetail(row, "hits", item.id, item.name, { demo, kind: "refs" });
		},
	});
}

const TABS: { key: string; title: string; render: (body: any, res: any, full: boolean) => void }[] = [
	{ key: "entries", title: "behavior.entries", render: renderSessionPages },
	{ key: "exits", title: "behavior.exits", render: renderSessionPages },
	{ key: "engagement", title: "behavior.reading", render: renderEngagement },
	{ key: "goals", title: "goals.title", render: renderGoals },
	{ key: "notFound", title: "behavior.broken", render: renderNotFound },
];

function tabVisible(key: string) {
	const res = extrasData[key];
	if (!res) return false;
	return key !== "goals" || (res.goals || []).length > 0 || (!demoMode && canWriteSite());
}

function renderSummary(box: HTMLElement) {
	const s = extrasData.sessions || {};
	const e = (extrasData.engagement || {}).total || {};
	const values: [string, string][] = [
		["behavior.sessions", s.sessions ? fmtNum(s.sessions) : "—"],
		["behavior.bounce", pct(bounceRate(s))],
		["behavior.perSession", s.sessions ? (s.pageviews / s.sessions).toFixed(1) : "—"],
		["behavior.time", e.views ? fmtDuration(e.seconds) : "—"],
		["behavior.scroll", e.views ? pct(e.scroll) : "—"],
	];
	box.innerHTML = "";
	values.forEach(([label, value]) => {
		const item = document.createElement("div");
		item.className = "behavior-stat";
		const v = document.createElement("strong"); v.textContent = value;
		const l = document.createElement("span"); l.textContent = t(label);
		item.append(v, l);
		box.appendChild(item);
	});
}

export function renderExtras() {
	const channels = !!extrasData.channels;
	$("#channels-tab").hidden = !channels;
	if (channels) renderChannelsInto($("#channels-body"));
	else if (!$("#sources-card [data-panel=channels]").hidden) activatePanelTab("sources-card", "referrers");

	const card = $("#behavior-card") as HTMLElement;
	const visible = TABS.filter((tab) => tabVisible(tab.key));
	card.hidden = !visible.length;
	if (!visible.length) return;
	renderSummary($("#behavior-summary"));
	TABS.forEach((tab) => {
		const on = visible.includes(tab);
		card.querySelector<HTMLElement>(`.tab[data-tab="${tab.key}"]`)!.hidden = !on;
		if (on) tab.render($(`#${tab.key}-body`), extrasData[tab.key], false);
	});
	const active = card.querySelector<HTMLElement>(".tab.tab-active");
	if (!active || active.hidden) activatePanelTab("behavior-card", visible[0].key);
}

export function fillBehavior(body: HTMLElement) {
	const grid = document.createElement("div");
	grid.className = "expand-cols";
	TABS.filter((tab) => tabVisible(tab.key)).forEach((tab) => {
		const col = document.createElement("div");
		const h = document.createElement("h3");
		h.className = "expand-section-title";
		h.textContent = t(tab.title);
		const box = document.createElement("div");
		tab.render(box, extrasData[tab.key], true);
		col.append(h, box);
		grid.appendChild(col);
	});
	body.appendChild(grid);
}
