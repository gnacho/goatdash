// Languages donut.
import { $ } from "../dom";
import { t } from "../i18n/index";
import { langFlag, languageName } from "../geo";
import { lang, lastDatasets, panelTotal } from "../state";
import { renderTopList } from "./lists";

export function renderLanguages(stats: any, more?: boolean) {
	renderLanguagesInto($("#languages-body"), stats, { more });
}
export function renderLanguagesInto(body: any, stats: any, { full = false, more = false }: { full?: boolean; more?: boolean } = {}) {
	const items = (stats || []).map((s: any) => ({ name: s.name, count: s.count }));
	// Denominador: total de visitantes (ver state.panelTotal). Sumar las filas
	// recibidas daría 100% aunque la API haya cortado la lista. Si no hay total
	// (petición fallida) se repliega a la suma, que es lo que había antes.
	const total = panelTotal ?? items.reduce((a: any, i: any) => a + i.count, 0);
	lastDatasets.languages = { items, total, more };
	renderTopList(body, items, {
		total,
		more,
		rank: true,
		page: null,
		max: full ? 0 : 8,
		formatName: (i) => languageName(i.name),
		prefix: (i: any) => langFlag(i.name),
		rowTitle: () => t("lang.hint"),
	});
}
