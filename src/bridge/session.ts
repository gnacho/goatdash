// Bridge functions shared by several views.
import { loadData } from "../dashboard";
import { $ } from "../dom";
import { CACHE_PREFIX, STORAGE_KEY } from "../settings";
import { demoMode, inFlightRetries, setConfig, setCurrentSite, setDemoMode, setExtrasSupported, setHomeData, setHomeQuery, setHomeView, setSitesList } from "../state";
import { HOME_CACHE_KEY } from "../home";
import { stopAutoRefresh, stopRealtime } from "../params";
import { applyLang } from "../lang";

export function disconnect(msg?: any) {
	stopRealtime();
	stopAutoRefresh();
	try {
		// Every site, not only the bases this client has requested: after a
		// reload it does not know about the ones cached before.
		const cached = Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i));
		cached.forEach((k) => { if (k?.startsWith(CACHE_PREFIX)) localStorage.removeItem(k); });
		localStorage.removeItem(STORAGE_KEY);
		localStorage.removeItem(HOME_CACHE_KEY);
	} catch { /* private mode / denied storage: non-fatal */ }
	try { history.replaceState(null, "", location.pathname + location.search); } catch { /* ignore */ }
	setConfig(null); setDemoMode(false); setExtrasSupported(null); setCurrentSite(null); setSitesList([]);
	setHomeView(false); setHomeData([]); setHomeQuery("");
	$("#dash-screen").hidden = true;
	$("#connect-screen").hidden = false;
	if (msg) {
		const err = $("#connect-error");
		err.textContent = msg;
		err.hidden = false;
	}
	applyLang();
}
export function handleAuthError(msg: any) {
	if (demoMode) return;
	disconnect(msg);
}
export function retryKey(key: any) {
	if (inFlightRetries.has(key)) return;
	inFlightRetries.add(key);
	loadData();
	inFlightRetries.delete(key);
}
