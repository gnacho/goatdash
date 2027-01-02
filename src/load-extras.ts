// Loads the stats that only newer GoatCounter servers have.
import { handleAuthError } from "./bridge/session";
import { cacheKeyFor } from "./cache";
import { buildExtraEndpointSet } from "./endpoints";
import { isUnsupported } from "./extras";
import { renderExtras } from "./render/behavior";
import { loadNotes, renderNotes } from "./notes";
import { cancelledRef, client, currentSite, extrasSupported, setChartNotes, setExtrasData, setExtrasSupported } from "./state";

export function resetExtras() {
	setExtrasData({});
	setChartNotes([]);
	renderExtras();
	renderNotes();
}

export async function loadExtras(range: any, force: boolean) {
	if (extrasSupported === false) return;
	const load = cancelledRef;
	const stale = () => cancelledRef !== load;
	const eps = buildExtraEndpointSet(range);
	const data: Record<string, any> = {};
	const get = async (key: string) => {
		data[key] = await client.request(eps[key], { cacheKey: cacheKeyFor(key, currentSite), forceRefresh: force });
	};
	try {
		// Se prueba con uno solo: contra un servidor oficial, pedirlos todos
		// serían ocho errores en cada carga.
		if (extrasSupported === null) {
			await get("sessions");
			setExtrasSupported(true);
		}
		if (stale()) return;
		const keys = Object.keys(eps).filter((k) => !data[k]);
		const results = await Promise.allSettled([...keys.map(get), loadNotes(stale)]);
		if (stale()) return;
		const auth: any = results.find((r) => r.status === "rejected" && r.reason.kind === "auth");
		if (auth) return handleAuthError(auth.reason.message);
		results.forEach((r) => { if (r.status === "rejected") console.warn("[extras]", r.reason); });
		setExtrasData(data);
		renderExtras();
	} catch (e: any) {
		if (stale()) return;
		if (isUnsupported(e)) setExtrasSupported(false);
		else if (e.kind === "auth") handleAuthError(e.message);
		else console.warn("[extras]", e);
	}
}
