// Connect screen, disconnect and auth error handling.
import { deriveTokenScope } from "./bridge/sites-helpers";
import { loadDashboard } from "./dashboard";
import { showRateBanner } from "./bridge/status";
import { $ } from "./dom";
import { STORAGE_KEY, safeStore } from "./settings";
import { t } from "./i18n/index";
import { config, currentSite, setClient, setConfig, setCurrentSite, setDemoMode } from "./state";
import { createClient } from "./umami";
import { loadFixtures } from "./demo";
import { normalizeServerUrl, siteBaseUrl } from "./security";

// Bitflag de goatcounter/api_token.go: APIPermStats = 1 << 6. Es el único
// permiso imprescindible para el panel; sin "Leer sitios" solo se queda sin la
// portada multisitio, y eso ya se degrada con gracia.
const PERM_STATS = 64;

export function initConnect() {
	$("#connect-form").addEventListener("submit", async (e: Event) => {
		e.preventDefault();
		const err = $("#connect-error") as HTMLElement;
		err.hidden = true;
		const btn = $("#connect-btn") as HTMLButtonElement;
		btn.disabled = true;
		btn.textContent = t("connect.connect").replace("→", "…");
		const urlRaw = ($("#gc-url") as HTMLInputElement).value.trim();
		const keyRaw = ($("#gc-key") as HTMLInputElement).value.trim();
		try {
			let baseURL: string;
			try { baseURL = normalizeServerUrl(urlRaw); }
			catch (e: any) {
				throw new Error(e && e.message === "https" ? t("connect.httpsRequired") : t("connect.urlBad"));
			}
			if (!keyRaw) throw new Error(t("connect.keyRequired"));
			const c = createClient(baseURL, keyRaw);
			// /api/v0/test existe exactamente para esto: valida el token y los
			// permisos pedidos sin tocar ningún dato. Con `perm` el servidor
			// responde 403 cuando el token es válido pero le falta el permiso,
			// que es el error que de verdad se encuentra la gente; sin esto,
			// un token sin "Estadísticas" fallaba más tarde y en otro sitio.
			// 404 = instancia anterior a ese endpoint: se sigue, porque /me
			// valida igualmente la autenticación.
			try {
				await c.request("/api/v0/test", { method: "POST", body: { perm: PERM_STATS }, retries: 0 });
			} catch (e: any) {
				if (e && e.kind === "forbidden") throw new Error(t("connect.permErr"));
				if (!e || e.kind !== "notfound") throw e;
			}
			const me = await c.request("/api/v0/me", { retries: 1 });
			setConfig({ baseURL, apiKey: keyRaw, me });
			deriveTokenScope();
			setCurrentSite(config ? config.site || null : null);
			c.siteBaseURL = siteBaseUrl(currentSite);
			c.onRateLimited = (e: any) => showRateBanner(e.retryAfter);
			setClient(c);
			safeStore(STORAGE_KEY, JSON.stringify(config));
			setDemoMode(false);
			loadDashboard();
		} catch (err2: any) {
			let msg: string = err2.message;
			if (err2 instanceof TypeError) msg = t("connect.netErr", { url: urlRaw });
			err.textContent = msg;
			err.hidden = false;
		} finally {
			btn.disabled = false;
			btn.textContent = t("connect.connect");
		}
	});

	$("#demo-btn").addEventListener("click", async () => {
		const err = $("#connect-error") as HTMLElement;
		const btn = $("#demo-btn") as HTMLButtonElement;
		err.hidden = true;
		btn.disabled = true;
		try {
			await loadFixtures();
			setDemoMode(true);
			setConfig({ baseURL: "_demo_", apiKey: "_demo_", me: { site: { cname: "Demo site", code: "demo" } } });
			loadDashboard();
		} catch (e: any) {
			console.warn("[demo] fixtures failed", e);
			err.textContent = t("connect.demoErr");
			err.hidden = false;
		} finally {
			btn.disabled = false;
		}
	});
}
