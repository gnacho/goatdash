// Goatdash update check: lightweight vanilla-JS banner for new releases.
// Fetches GitHub releases/latest once per week and shows a dismissible banner.
// Also listens to the service worker when a new version is already deployed.
import type { UpdateCheckResult } from "./types";

(() => {
	"use strict";

	const REPO = "gnacho/goatdash";
	const CHECK_KEY = "goatdash-last-update-check";
	const FAIL_KEY = "goatdash-last-update-check-fail";
	const DISMISS_KEY = "goatdash-update-dismissed";
	const TOKEN_KEY = "goatdash-update-token";
	const APPLY_ENDPOINT = "/__/goatdash-update";
	const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
	// Backoff tras un fallo. Sin esto, un 403 de api.github.com (el límite por
	// IP de las peticiones sin autenticar) hacía que cada carga de página
	// volviera a pedirlo: la comprobación semanal solo guardaba la marca
	// cuando la respuesta era buena.
	const FAIL_BACKOFF_MS = 6 * 60 * 60 * 1000;

	// Mismo criterio que isDemoHost() en demo.ts, repetido aquí a propósito:
	// este fichero se empaqueta como un bundle aparte y no debe arrastrar el
	// módulo de la demo entero por tres líneas.
	function isDemoHost() {
		const h = location.hostname || "";
		return h === "demo.goatdash.cloudless.club" || h.endsWith(".demo.goatdash.cloudless.club");
	}

	const STRINGS = {
		es: {
			available: "Hay una versión nueva ({v}).",
			notes: "Ver novedades",
			apply: "Actualizar ahora",
			applying: "Aplicando actualización…",
			applyErr: "No se pudo aplicar la actualización.",
			applyDone: "Actualización aplicada (v{v}). Recargando…",
			applyNoToken: "Configura primero el token de actualización (menú de usuario).",
			reload: "Hay una versión nueva desplegada. Recarga para usarla.",
			reloadBtn: "Recargar",
			close: "Cerrar"
		},
		en: {
			available: "Version {v} is available.",
			notes: "See release notes",
			apply: "Update now",
			applying: "Applying update…",
			applyErr: "Could not apply the update.",
			applyDone: "Update applied (v{v}). Reloading…",
			applyNoToken: "Set the update token first (user menu).",
			reload: "A new version is deployed. Reload to use it.",
			reloadBtn: "Reload",
			close: "Close"
		}
	};

	function lang() {
		const htmlLang = document.documentElement.lang;
		return htmlLang && htmlLang.startsWith("en") ? "en" : "es";
	}

	type StringsKey = keyof typeof STRINGS.es;

	function t(key: StringsKey, version?: string | null): string {
		const l = STRINGS[lang()];
		const s = l[key] || STRINGS.en[key] || key;
		return version ? s.replace("{v}", version) : s;
	}

	function compareSemver(a: string, b: string): number {
		const parse = (s: unknown): number[] => String(s).replace(/^v/, "").split(".").map((n) => parseInt(n, 10) || 0);
		const pa = parse(a);
		const pb = parse(b);
		for (let i = 0; i < 3; i++) {
			const da = pa[i] || 0;
			const db = pb[i] || 0;
			if (da > db) return 1;
			if (da < db) return -1;
		}
		return 0;
	}

	async function currentVersion() {
		try {
			const res = await fetch("version.json", { cache: "no-store" });
			if (!res.ok) return null;
			const data = await res.json();
			return data.version;
		} catch {
			return null;
		}
	}

	async function latestRelease() {
		const res = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { cache: "no-store" });
		if (!res.ok) throw new Error(`GitHub ${res.status}`);
		const data = await res.json();
		return data.tag_name;
	}

	function getToken() {
		try { return localStorage.getItem(TOKEN_KEY) || ""; } catch { return ""; }
	}

	async function applyUpdate() {
		const token = getToken();
		if (!token) { showMessage(t("applyNoToken"), true); return { ok: false, error: "no token" }; }
		const btn = document.getElementById("update-banner-apply") as HTMLButtonElement | null;
		if (btn) btn.disabled = true;
		showMessage(t("applying"), false);
		try {
			const res = await fetch(APPLY_ENDPOINT, {
				method: "POST",
				headers: { "X-Update-Token": token },
			});
			const data = await res.json().catch(() => ({}));
			if (!res.ok || !data.ok) {
				showMessage(t("applyErr"), true);
				if (btn) btn.disabled = false;
				return { ok: false, error: data.error || res.status };
			}
			showMessage(t("applyDone", data.version), false);
			setTimeout(() => window.location.reload(), 1500);
			return { ok: true, version: data.version };
		} catch (e) {
			showMessage(t("applyErr"), true);
			if (btn) btn.disabled = false;
			return { ok: false, error: e };
		}
	}

	function showBanner(tag: string | null, reload: boolean) {
		const banner = document.getElementById("update-banner");
		const text = document.getElementById("update-banner-text");
		const link = document.getElementById("update-banner-link") as HTMLAnchorElement;
		const reloadBtn = document.getElementById("update-banner-reload") as HTMLElement;
		const applyBtn = document.getElementById("update-banner-apply") as HTMLButtonElement | null;
		const closeBtn = document.getElementById("update-banner-close") as HTMLElement;
		if (!banner || !text) return;

		if (reload) {
			text.textContent = t("reload");
			link.hidden = true;
			reloadBtn.hidden = false;
			reloadBtn.textContent = t("reloadBtn");
			reloadBtn.onclick = () => window.location.reload();
			if (applyBtn) applyBtn.hidden = true;
			closeBtn.hidden = true;
		} else {
			const version = tag!.replace(/^v/, "");
			text.textContent = t("available", version);
			link.href = `https://github.com/${REPO}/releases/tag/${tag}`;
			link.textContent = t("notes");
			link.hidden = false;
			reloadBtn.hidden = true;
			if (applyBtn) {
				applyBtn.hidden = false;
				applyBtn.disabled = false;
				applyBtn.textContent = t("apply");
				applyBtn.onclick = applyUpdate;
			}
			closeBtn.hidden = false;
			closeBtn.setAttribute("aria-label", t("close"));
			closeBtn.onclick = () => {
				banner.hidden = true;
				try { localStorage.setItem(DISMISS_KEY, tag as string); } catch {}
			};
		}

		banner.hidden = false;
	}

	interface ShowMessageFn {
		(text: string, autoHide: boolean): void;
		_timer?: ReturnType<typeof setTimeout>;
	}
	function showMessageImpl(text: string, autoHide: boolean): void {
		const banner = document.getElementById("update-banner");
		const el = document.getElementById("update-banner-text");
		const link = document.getElementById("update-banner-link");
		const reloadBtn = document.getElementById("update-banner-reload");
		const closeBtn = document.getElementById("update-banner-close");
		if (!banner || !el) return;
		el.textContent = text;
		if (link) link.hidden = true;
		if (reloadBtn) reloadBtn.hidden = true;
		const applyBtn = document.getElementById("update-banner-apply") as HTMLButtonElement | null;
		if (applyBtn) applyBtn.hidden = true;
		if (closeBtn) closeBtn.hidden = false;
		banner.hidden = false;
		if (autoHide) {
			clearTimeout((showMessageImpl as ShowMessageFn)._timer);
	(showMessageImpl as ShowMessageFn)._timer = setTimeout(() => { banner.hidden = true;
	}, 6000);
		}
	}
	const showMessage = showMessageImpl as ShowMessageFn;

	async function check(opts: {
		force?: boolean;
		onResult?: (result: UpdateCheckResult) => void;
	} = {}) {
		const force = !!opts.force;
		const onResult = typeof opts.onResult === "function" ? opts.onResult : null;
		const current = await currentVersion();
		if (!current) { if (onResult) onResult({ error: "no version" }); return; }

		if (!force) {
			let last = 0, lastFail = 0;
			try { last = parseInt(localStorage.getItem(CHECK_KEY) || "", 10) || 0; } catch {}
			try { lastFail = parseInt(localStorage.getItem(FAIL_KEY) || "", 10) || 0; } catch {}
			const now = Date.now();
			if (last && now - last < WEEK_MS) return;
			if (lastFail && now - lastFail < FAIL_BACKOFF_MS) return;
		}

		let tag;
		try {
			tag = await latestRelease();
		} catch (e) {
			// La marca se guarda TAMBIÉN al fallar: es lo que evita repetir la
			// petición en cada carga mientras GitHub siga respondiendo 403.
			try { localStorage.setItem(FAIL_KEY, String(Date.now())); } catch {}
			// eslint-disable-next-line no-console
			if (typeof console !== "undefined") console.warn("goatdash update check failed:", e);
			if (onResult) onResult({ error: e });
			return;
		}

		try { localStorage.setItem(CHECK_KEY, String(Date.now())); localStorage.removeItem(FAIL_KEY); } catch {}

		const latest = String(tag).replace(/^v/, "");
		const available = compareSemver(tag, current) > 0;
		if (onResult) onResult({ current: String(current), latest, available, tag: String(tag) });

		if (!force) {
			let dismissed: string | null = null;
			try { dismissed = localStorage.getItem(DISMISS_KEY); } catch {}
			if (dismissed === tag) return;
		}

		if (available) showBanner(tag, false);
	}

	window.GoatdashUpdate = { check, showMessage, apply: applyUpdate, setToken(v) { try { localStorage.setItem(TOKEN_KEY, v); } catch {} } };

	if ("serviceWorker" in navigator) {
		navigator.serviceWorker.addEventListener("message", (e) => {
			if (e.data && e.data.type === "sw-updated") {
				showBanner(null, true);
			}
		});
	}

	// Wait until DOM is ready. En la demo no se comprueba nada: no hay
	// instalación que actualizar y cada visita gastaba dos peticiones a GitHub.
	// `window.GoatdashUpdate.check({ force: true })` sigue disponible, así que
	// el botón de Ajustes funciona igual.
	if (!isDemoHost()) {
		if (document.readyState === "loading") {
			document.addEventListener("DOMContentLoaded", () => { check(); });
		} else {
			check();
		}
	}
})();
