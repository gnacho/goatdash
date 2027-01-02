// Aggregate /api/v0 stats into daily, weekly, monthly series.
import { pickGroup } from "./datetime";
import { currentPreset, lastChartDays } from "./state";

export function buildTrafficSeries(hitsData: any, group: any) {
	const map = new Map<string, number>();
	const all = hitsData.hits || [];
	all.forEach((h: any) => {
		(h.stats || []).forEach((s: any) => {
			let key;
			if (group === "hour") {
				if (!s.hourly) return;
				s.hourly.forEach((v: any, hour: any) => {
					if (v <= 0) return;
					const k = `${s.day}T${String(hour).padStart(2, "0")}:00:00Z`;
					map.set(k, (map.get(k) || 0) + v);
				});
				return;
			}
			if (group === "week") {
				const d = new Date(s.day + "T00:00:00Z");
				d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
				key = d.toISOString().slice(0, 10) + "T00:00:00Z";
				map.set(key, (map.get(key) || 0) + (s.daily || 0));
				return;
			}
			if (group === "month") {
				key = s.day.slice(0, 7) + "-01T00:00:00Z";
				map.set(key, (map.get(key) || 0) + (s.daily || 0));
				return;
			}
			key = s.day + "T00:00:00Z";
			map.set(key, (map.get(key) || 0) + (s.daily || 0));
		});
	});
		return [...map.entries()]
		.sort((a, b) => a[0].localeCompare(b[0]))
		.map(([ts, count]) => ({ ts, count }));
}
// Inicio del punto de la gráfica al que pertenece un día.
export function bucketKey(day: string, group: any): string {
	if (group === "hour") return day;
	if (group === "month") return day.slice(0, 7) + "-01T00:00:00Z";
	if (group !== "week") return day + "T00:00:00Z";
	const d = new Date(day + "T00:00:00Z");
	d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); // semana empieza en lunes
	return d.toISOString().slice(0, 10) + "T00:00:00Z";
}
export function buildTotalSeries(totalData: any, group: any) {
	const map = new Map<string, number>();
	((totalData && totalData.stats) || []).forEach((s: any) => {
		if (group === "hour") {
			if (!Array.isArray(s.hourly)) return;
			s.hourly.forEach((v: any, hour: any) => {
				if (v <= 0) return;
				const k = `${s.day}T${String(hour).padStart(2, "0")}:00:00Z`;
				map.set(k, (map.get(k) || 0) + v);
			});
			return;
		}
		const key = bucketKey(s.day, group);
		map.set(key, (map.get(key) || 0) + (s.daily || 0));
	});
	return [...map.entries()]
		.sort((a, b) => a[0].localeCompare(b[0]))
		.map(([ts, count]) => ({ ts, count }));
}
// La serie del gráfico sale SIEMPRE de /api/v0/stats/total, que es el total del
// sitio. La suma de la lista de rutas se queda como repliegue para cuando esa
// respuesta no trae serie, pero no es una métrica alternativa: GoatCounter
// cuenta una visita por sesión y ruta (cron/hit_count.go suma solo first_visit),
// así que sumar todas las rutas da el mismo número que el total del sitio, y
// sumar solo las que caben en `limit` da ese número por debajo.
export function metricSeries(data: any, group: any) {
	const s = buildTotalSeries(data.total, group);
	return s.length ? s : buildTrafficSeries(data.hits, group);
}
export function effectiveGroup() {
	// Realtime = siempre por hora (hoy + auto-refresco).
	if (currentPreset === "realtime") return "hour";
	return pickGroup(lastChartDays);
}
