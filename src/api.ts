// GoatCounter v0 API client: caching, rate limiting, error kinds.
import { APIError } from "./types";
import { CACHE_PREFIX, CACHE_TTL_MS } from "./settings";
import { t } from "./i18n/index";
import { isSafeBaseUrl, isSafeHostname } from "./security";

const REQUEST_SPACING_MS = 30;   // intervalo mínimo entre arranques (~33 req/s)
// Cross-origin (multi-sitio sin proxy): cada petición lleva su preflight
// OPTIONS y el servidor los cuenta con el mismo rate-limit. El límite es
// 40/s y 5000/h por IP (Caddy proxya desde 127.0.0.1, así que es global para
// todas las pestañas y dispositivos). 60ms deja ~33 peticiones/s contando
// GET + OPTIONS sin llegar al cubo de 40/s.
const REQUEST_SPACING_CROSS_ORIGIN = 60;


const PRECACHE_SPACING_MS = 100;

const RATE_LOW_WATERMARK = 4;

const RATE_WAIT_CAP_MS = 30_000;

const MAX_CONCURRENCY = 16;      // peticiones en vuelo simultáneas
// Fallos de red consecutivos contra una misma base a partir de los cuales se
// deja de reintentar: el primero puede ser un corte, el segundo ya no.
const NET_FAIL_STREAK = 1;
const REQUEST_TIMEOUT_MS = 15_000;
const NOT_FOUND_RETRY_MS = 300;
export const DEVICE_LABELS = { phone: "device.phone", tablet: "device.tablet", desktop: "device.desktop", desktophd: "device.desktophd", unknown: "device.unknown" };


export class APIClient {
	baseURL: string;
	apiKey: string;
	siteBaseURL: string | null;
	_knownBases: Set<string>;
	_inflight: number;
	_waitersHigh: Array<() => void>;
	_waitersLow: Array<() => void>;
	_nextStart: number;
	_nextStartLow: number;
	_remaining: number | null;
	_resetAt: number;
	_netFails: Record<string, number>;
	onRateLimited: ((err: unknown) => void) | null = null;
	// Set for servers that are not GoatCounter (see umami.ts).
	adapter: ((endpoint: string, site: string | null | undefined, method: string, summary: boolean) => Promise<any>) | null = null;
	constructor(baseURL: string, apiKey: string) {
		this.baseURL = baseURL.replace(/\/+$/, "");
		this.apiKey = apiKey;
		this.siteBaseURL = null; // base del sitio activo (https://<cname>) o null = cuenta (baseURL)
		this._knownBases = new Set([this.baseURL]); // bases vistas, para limpiar toda la caché de la conexión
		this._inflight = 0;      // peticiones en vuelo (semáforo de concurrencia)
		this._waitersHigh = [];  // cola de espera prioritaria (interacción)
		this._waitersLow = [];   // cola de espera en segundo plano (precache)
		this._nextStart = 0;     // instante mínimo para arrancar la siguiente petición high
		this._nextStartLow = 0;  // reloj independiente para el precache (nunca retrasa las high)
		this._remaining = null;  // última X-Rate-Limit-Remaining vista
		this._resetAt = 0;       // cuándo se rellena el límite (ms epoch)
		this._netFails = {};     // fallos de red consecutivos por base (ver _netRetriable)
	}

	// Un `TypeError` de fetch puede ser un corte momentáneo o un host roto de
	// forma permanente: el navegador da el mismo "Failed to fetch" para ambos.
	// Un sitio con un redirect cross-origin inválido (ERR_INVALID_REDIRECT)
	// falla SIEMPRE, y reintentarlo dos veces añadía ~1,8 s a cada refresco de
	// la portada. Se reintenta el primer fallo de cada base, que cubre el corte
	// momentáneo; a partir de ahí esa base no se reintenta hasta que vuelva a
	// responder (3 intentos antes, 2 el primero y 1 los siguientes).
	_netRetriable(base: string) {
		return (this._netFails[base] || 0) < NET_FAIL_STREAK;
	}
	_noteNetResult(base: string, failed: boolean) {
		if (failed) this._netFails[base] = (this._netFails[base] || 0) + 1;
		else if (this._netFails[base]) delete this._netFails[base];
	}

	clearCache() {
		// Limpia la caché de la cuenta (baseURL) y de todos los subsitios ya
		// cacheados (sus cnames). La clave incluye el prefijo de URL completo.
		try {
			const keys: string[] = [];
			for (let i = 0; i < localStorage.length; i++) {
				const k = localStorage.key(i);
				if (!k || !k.startsWith(CACHE_PREFIX)) continue;
				if ([...this._knownBases].some((b) => k.startsWith(CACHE_PREFIX + b + ":"))) keys.push(k);
			}
			keys.forEach((k) => localStorage.removeItem(k));
		} catch { /* private mode / denied storage: non-fatal */ }
	}

	// Resuelve la base de URL para un endpoint. `site`:
	//  - cname: subsitio concreto (precache) -> https://<cname>
	//  - null:  cuenta, siempre contra baseURL (/me, /sites)
	//  - undefined: sitio activo (siteBaseURL) o, si no hay, la cuenta.
	_baseFor(site?: string | null) {
		let base;
		if (site === null) base = this.baseURL;
		else if (site) {
			if (!isSafeHostname(site)) {
				const err = new Error("Invalid site host") as APIError;
				err.kind = "config";
				throw err;
			}
			base = "https://" + site;
		}
		else base = (this.siteBaseURL && isSafeBaseUrl(this.siteBaseURL)) ? this.siteBaseURL : this.baseURL;
		this._knownBases.add(base);
		return base;
	}

	// `cacheKey` explícita: las URLs llevan timestamps al minuto y cambian
	// en cada recarga; con clave por preset la caché sobrevive recargas.
	_cacheKey(endpoint: string, site?: string | null, cacheKey?: string) {
		return CACHE_PREFIX + this._baseFor(site) + ":" + (cacheKey || endpoint);
	}

	_readCache(endpoint: string, site?: string | null, allowStale = false, cacheKey?: string, ttl = CACHE_TTL_MS): any {
		try {
			const raw = localStorage.getItem(this._cacheKey(endpoint, site, cacheKey));
			if (!raw) return null;
			const { data, timestamp } = JSON.parse(raw);
			if (!allowStale && Date.now() - timestamp > ttl) return null;
			return data;
		} catch { return null; }
	}

	_writeCache(endpoint: string, data: unknown, site?: string | null, cacheKey?: string) {
		try {
			localStorage.setItem(this._cacheKey(endpoint, site, cacheKey), JSON.stringify({ data, timestamp: Date.now() }));
		} catch { /* quota/private mode: non-fatal */ }
	}

	async _fetchOnce(endpoint: string, site?: string | null, method = "GET", body?: unknown, summary = false): Promise<any> {
		if (this.adapter) {
			const active = site === undefined && this.siteBaseURL ? new URL(this.siteBaseURL).hostname : site;
			return this.adapter(endpoint, active, method, summary);
		}
		return this._send(this._baseFor(site) + endpoint, method, body, endpoint);
	}

	async _send(url: string, method = "GET", body?: unknown, endpoint = url): Promise<any> {
		const headers: Record<string, string> = { Authorization: "Bearer " + this.apiKey };
		if (body !== undefined) headers["Content-Type"] = "application/json";
		const controller = new AbortController();
		const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
		let res: Response;
		try {
			res = await fetch(url, {
				method,
				headers,
				body: body !== undefined ? JSON.stringify(body) : undefined,
				signal: controller.signal,
			});
		} catch (e: any) {
			if (e && e.name === "AbortError") {
				const err = new Error(t("err.timeout")) as APIError;
				err.kind = "timeout";
				throw err;
			}
			throw e;
		} finally {
			clearTimeout(timeout);
		}
		this._observeRate(res);
		if (res.status === 401) {
			const err = new Error(t("err.401")) as APIError; err.kind = "auth"; throw err;
		}
		if (res.status === 403) {
			const err = new Error(t("err.forbidden")) as APIError; err.kind = "forbidden"; throw err;
		}
		if (res.status === 404) {
			const err = new Error(t("err.notfound", { endpoint })) as APIError; err.kind = "notfound"; throw err;
		}
		if (res.status === 429) {
			const err = new Error(t("err.rate")) as APIError; err.kind = "rate";
			const ra = res.headers.get("retry-after");
			if (ra !== null && ra !== "") { const n = parseFloat(ra); if (!Number.isNaN(n)) err.retryAfter = n; }
			throw err;
		}
		if (!res.ok) {
			let body: any;
			try { body = await res.json(); } catch { body = null; }
			const msg = body && body.error ? body.error : t("err.req", { status: res.status });
			const err = new Error(msg) as APIError;
			// 5xx: fallo del proxy o del servidor, casi siempre transitorio.
			// Se marca para que las lecturas se reintenten (issue #75).
			if (res.status >= 500) err.kind = "server";
			if (res.status === 400) err.kind = "badrequest";
			throw err;
		}
		return res.json();
	}

	// GoatCounter posterior a v2.7.0 responde 404 a la primera llamada de un
	// token nuevo o con más de 24 h sin uso, y la siguiente ya va bien
	// (arp242/goatcounter#948). Falla al autenticar, antes de ejecutar nada, así
	// que repetir una escritura también es seguro. Un 404 real cuesta una
	// petición más. Va aparte de `retries` porque la conexión usa retries: 0.
	async _fetchRetrying404(endpoint: string, site?: string | null, method = "GET", body?: unknown, summary = false): Promise<any> {
		try {
			return await this._fetchOnce(endpoint, site, method, body, summary);
		} catch (e: any) {
			if (!e || e.kind !== "notfound") throw e;
			await new Promise((r) => setTimeout(r, NOT_FOUND_RETRY_MS));
			return this._fetchOnce(endpoint, site, method, body, summary);
		}
	}

	_observeRate(res: Response) {
		const rem = res.headers.get("x-rate-limit-remaining");
		if (rem !== null && rem !== "") {
			const n = parseInt(rem, 10);
			if (!Number.isNaN(n)) this._remaining = n;
		}
		const reset = res.headers.get("x-rate-limit-reset");
		if (reset !== null && reset !== "") {
			const n = parseInt(reset, 10);
			if (!Number.isNaN(n) && n > 0) this._resetAt = Date.now() + n * 1000;
		}
		const ra = res.headers.get("retry-after");
		if (ra !== null && ra !== "") {
			const n = parseFloat(ra);
			if (!Number.isNaN(n) && n > 0) this._resetAt = Date.now() + n * 1000;
		}
	}

	async _acquire(priority: string) {
		if (this._inflight >= MAX_CONCURRENCY) {
			const waiters = priority === "low" ? this._waitersLow : this._waitersHigh;
			await new Promise((resolve) => waiters.push(resolve as () => void));
		}
		this._inflight++;
	}

	_release() {
		this._inflight--;
		const next = this._waitersHigh.shift() || this._waitersLow.shift();
		if (next) next();
	}

	async _space(spacing: number, priority = "high") {
		// Reserva atómicamente el siguiente turno de arranque ANTES de dormir,
		// para que peticiones concurrentes no lean el mismo instante. El precache
		// (low) usa su propio reloj: no adelanta el turno de las tarjetas visibles.
		// Si el cubo del rate-limit está bajo, amplía el espaciado (factor 3) para
		// no agotarlo entre varios consumidores (pestañas, precache) y evitar 429.
		const clock = priority === "low" ? "_nextStartLow" : "_nextStart";
		const now = Date.now();
		let effSpacing = spacing;
		if (this._remaining !== null && this._remaining <= RATE_LOW_WATERMARK) {
			effSpacing = spacing * 3;
		}
		let start = Math.max(this[clock as "_nextStart" | "_nextStartLow"], now);
		if (this._remaining === 0 && this._resetAt > start) {
			// Tope: no congelar la cola entera si el servidor pide esperar minutos.
			start = Math.min(this._resetAt, now + RATE_WAIT_CAP_MS);
		}
		this[clock as "_nextStart" | "_nextStartLow"] = start + effSpacing;
		const wait = start - Date.now();
		if (wait > 0) await new Promise((r) => setTimeout(r, wait));
	}

	_backoff(e: any, attempt: number) {
		if (e && typeof e.retryAfter === "number" && e.retryAfter > 0) return e.retryAfter * 1000;
		return 700 + attempt * 1000 + Math.random() * 200;
	}

	async request(endpoint: string, { retries = 2, forceRefresh = false, site, priority = "high", signal, cacheKey, cacheTTL, method = "GET", body, summary = false }: {
	retries?: number;
	forceRefresh?: boolean;
	site?: string | null;
	priority?: string;
	signal?: { cancelled: boolean } | null;
	cacheKey?: string;
	cacheTTL?: number;
	method?: string;
	body?: unknown;
	/** Only the figures of a home card are needed; GoatCounter ignores it. */
	summary?: boolean;
} = {}): Promise<any> {
		const isWrite = method !== "GET";
		if (!isWrite && !forceRefresh) {
			const cached = this._readCache(endpoint, site, false, cacheKey, cacheTTL);
			if (cached !== null) return cached;
		}
		if (signal && signal.cancelled) return null;
		await this._acquire(priority);
		try {
			if (signal && signal.cancelled) return null;
			const crossOrigin = this._baseFor(site) !== location.origin;
			const spacing = priority === "low"
				? PRECACHE_SPACING_MS
				: (crossOrigin ? REQUEST_SPACING_CROSS_ORIGIN : REQUEST_SPACING_MS);
			await this._space(spacing, priority);
			if (signal && signal.cancelled) return null;
			let lastErr: any;
			for (let attempt = 0; attempt <= retries; attempt++) {
				try {
					const data = await this._fetchRetrying404(endpoint, site, method, body, summary);
					this._noteNetResult(this._baseFor(site), false);
					if (!isWrite) this._writeCache(endpoint, data, site, cacheKey);
					return data;
				} catch (e: any) {
					lastErr = e;
					const base = this._baseFor(site);
					const netFail = e instanceof TypeError;
					// El orden importa: se consulta la racha ANTES de apuntar
					// este fallo, para que el primero de cada base sí se
					// reintente (corte momentáneo) y los siguientes no.
					const netRetriable = netFail && this._netRetriable(base);
					if (netFail) this._noteNetResult(base, true);
					const retriable = netRetriable || e.kind === "rate" || e.kind === "timeout"
						|| (!isWrite && e.kind === "server");
					if (!retriable || attempt === retries) break;
					await new Promise((r) => setTimeout(r, Math.min(this._backoff(e, attempt), RATE_WAIT_CAP_MS)));
				}
			}
			// Rate-limit persistente: si hay caché (aunque sea antigua) se pinta
			// esa antes que fallar; el banner de rate informa al usuario. Solo
			// lecturas: una escritura NUNCA debe "confirmarse" con caché vieja.
			if (!isWrite && lastErr && lastErr.kind === "rate") {
				const stale = this._readCache(endpoint, site, true, cacheKey);
				if (stale !== null) {
					if (typeof this.onRateLimited === "function") this.onRateLimited(lastErr);
					return stale;
				}
				if (typeof this.onRateLimited === "function") this.onRateLimited(lastErr);
			}
			throw lastErr;
		} finally {
			this._release();
		}
	}
}
