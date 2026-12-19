// Campaigns panel.
import { demoMode, lastDatasets, panelTotal } from "../state";
import { renderTopList, toggleDetail } from "./lists";

export function renderCampaignsInto(body: any, stats: any, totalArg: any, more?: boolean) {
	// El porcentaje de una campaña es sobre el total de visitantes, no sobre la
	// suma de campañas: medido en la API real, un sitio con una sola campaña
	// tenía 1 visitante de 362, y con la suma de filas salía un 100% falso.
	const total = totalArg ?? panelTotal ?? null;
	lastDatasets.campaigns = { items: stats || [], total, more };
	renderTopList(body, stats, {
		total,
		more,
		page: "campaigns",
		onRowClick: (item: any, row: any) => {
			const demo = demoMode ? (GOATDASH_DEMO.campaignDetails[item.name] || []) : null;
			toggleDetail(row, "campaigns", item.id || item.name, item.name, { demo, kind: "stats" });
		},
	});
}
