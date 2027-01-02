/* Goatdash — datos de demo mode.
   Forma idéntica a la API real de GoatCounter (/api/v0/stats/*). */

window.GOATDASH_DEMO = (() => {
	type DemoPath = { path: string; title: string; weight: number; event?: boolean };
	type NamedCount = { name: string; count: number };
	type NamedWeight = { name: string; weight: number };

	const DEMO_PATHS: DemoPath[] = [
		{ path: "/", title: "Home", weight: 22 },
		{ path: "/docs", title: "Documentation", weight: 14 },
		{ path: "/blog/self-hosting-analytics", title: "Self-hosting analytics without spying", weight: 11 },
		{ path: "/blog/why-we-left-google-analytics", title: "Why we left Google Analytics", weight: 9 },
		{ path: "/pricing", title: "Pricing", weight: 7 },
		{ path: "/changelog", title: "Changelog", weight: 5 },
		{ path: "/about", title: "About", weight: 4 },
		{ path: "/privacy", title: "Privacy policy", weight: 4 },
		{ path: "/blog/privacy-first-by-design", title: "Privacy-first by design", weight: 4 },
		{ path: "/contact", title: "Contact", weight: 3 },
		{ path: "/install", title: "Install", weight: 3 },
		{ path: "/faq", title: "FAQ", weight: 3 },
		{ path: "/blog/simple-web-analytics", title: "Simple web analytics", weight: 3 },
		{ path: "/oss", title: "Open source", weight: 3 },
		{ path: "/jobs", title: "Jobs", weight: 2 },
		{ path: "download", title: "Download clicked", weight: 2, event: true },
		{ path: "signup", title: "Signup", weight: 2, event: true },
	];

	const DEMO_REFS: Record<string, Array<NamedCount & { ref_scheme?: string }>> = {
		"/": [ { name: "news.ycombinator.com", count: 231, ref_scheme: "h" }, { name: "twitter.com", count: 87, ref_scheme: "h" }, { name: "(direct)", count: 64, ref_scheme: "o" }, { name: "indiehackers.com", count: 41, ref_scheme: "h" }, { name: "lobste.rs", count: 18, ref_scheme: "h" } ],
		"/docs": [ { name: "google.com", count: 66, ref_scheme: "h" }, { name: "(direct)", count: 31, ref_scheme: "o" }, { name: "github.com", count: 12, ref_scheme: "h" } ],
		"/blog/self-hosting-analytics": [ { name: "news.ycombinator.com", count: 142, ref_scheme: "h" }, { name: "twitter.com", count: 39, ref_scheme: "h" }, { name: "indiehackers.com", count: 24, ref_scheme: "h" } ],
		"/pricing": [ { name: "(direct)", count: 29, ref_scheme: "o" }, { name: "google.com", count: 21, ref_scheme: "h" }, { name: "blog/self-hosting-analytics", count: 15, ref_scheme: "o" } ],
		"/blog/why-we-left-google-analytics": [ { name: "news.ycombinator.com", count: 96, ref_scheme: "h" }, { name: "indiehackers.com", count: 22, ref_scheme: "h" }, { name: "lobste.rs", count: 14, ref_scheme: "h" } ],
		"/about": [ { name: "(direct)", count: 17, ref_scheme: "o" }, { name: "github.com", count: 8, ref_scheme: "h" } ],
		"/install": [ { name: "google.com", count: 23, ref_scheme: "h" }, { name: "(direct)", count: 11, ref_scheme: "o" } ],
	};

	const DEMO_BROWSER_DETAILS: Record<string, NamedCount[]> = {
		"Chrome": [ { name: "Chrome 126", count: 412 }, { name: "Chrome 125", count: 288 }, { name: "Chrome 124", count: 154 } ],
		"Firefox": [ { name: "Firefox 127", count: 91 }, { name: "Firefox 126", count: 64 }, { name: "Firefox 125", count: 38 } ],
		"Safari": [ { name: "Safari 17.5", count: 96 }, { name: "Safari 17.4", count: 71 }, { name: "Safari 17.3", count: 23 } ],
		"Edge": [ { name: "Edge 126", count: 52 }, { name: "Edge 125", count: 31 } ],
		"Other": [ { name: "Samsung Internet", count: 14 }, { name: "Opera", count: 9 } ],
	};

	const DEMO_SYSTEM_DETAILS: Record<string, NamedCount[]> = {
		"Windows": [ { name: "Windows 11", count: 388 }, { name: "Windows 10", count: 221 }, { name: "Windows 7", count: 12 } ],
		"macOS": [ { name: "macOS 14", count: 214 }, { name: "macOS 13", count: 87 }, { name: "macOS 12", count: 33 } ],
		"Linux": [ { name: "Ubuntu", count: 121 }, { name: "Debian", count: 42 }, { name: "Arch", count: 39 }, { name: "Fedora", count: 18 } ],
		"Android": [ { name: "Android 14", count: 84 }, { name: "Android 13", count: 41 } ],
		"iOS": [ { name: "iOS 17", count: 68 }, { name: "iOS 16", count: 22 } ],
		"Other": [ { name: "FreeBSD", count: 6 }, { name: "ChromeOS", count: 4 } ],
	};

	const DEMO_SIZE_DETAILS: Record<string, NamedCount[]> = {
		"desktop": [ { name: "↔ 1920px", count: 244 }, { name: "↔ 1536px", count: 129 }, { name: "↔ 1440px", count: 87 } ],
		"tablet": [ { name: "↔ 1024px", count: 46 }, { name: "↔ 834px", count: 28 } ],
		"phone": [ { name: "↔ 390px", count: 118 }, { name: "↔ 393px", count: 97 }, { name: "↔ 412px", count: 64 } ],
		"desktophd": [ { name: "↔ 2560px", count: 41 }, { name: "↔ 3440px", count: 22 } ],
		"unknown": [ { name: "(unknown)", count: 7 } ],
	};

	const DEMO_LOCATION_DETAILS: Record<string, NamedCount[]> = {
		"United States": [ { name: "California", count: 142 }, { name: "New York", count: 96 }, { name: "Texas", count: 71 } ],
		"Spain": [ { name: "Madrid", count: 44 }, { name: "Catalonia", count: 36 }, { name: "Andalusia", count: 21 } ],
		"Germany": [ { name: "Berlin", count: 38 }, { name: "Bavaria", count: 26 } ],
		"United Kingdom": [ { name: "England", count: 47 }, { name: "Scotland", count: 11 } ],
		"France": [ { name: "Île-de-France", count: 33 }, { name: "Provence-Alpes-Côte d'Azur", count: 14 } ],
	};

	const DEMO_CAMPAIGN_DETAILS: Record<string, NamedCount[]> = {
		"launch": [ { name: "https://news.ycombinator.com/item?id=123456", count: 212 }, { name: "https://twitter.com/x/status/123", count: 48 } ],
		"summer": [ { name: "https://newsletter.example.com/summer-2026", count: 87 }, { name: "https://twitter.com/x/status/456", count: 22 } ],
		"docs": [ { name: "https://twitter.com/x/status/789", count: 34 } ],
	};

	const DEMO_CHANNEL_DETAILS: Record<string, NamedCount[]> = {
		search: [ { name: "Google", count: 312 }, { name: "DuckDuckGo", count: 41 } ],
		social: [ { name: "news.ycombinator.com", count: 231 }, { name: "twitter.com", count: 87 }, { name: "lobste.rs", count: 41 } ],
		referral: [ { name: "github.com", count: 54 }, { name: "indiehackers.com", count: 38 } ],
		ai: [ { name: "chatgpt.com", count: 63 }, { name: "perplexity.ai", count: 22 }, { name: "claude.ai", count: 17 } ],
		email: [ { name: "mail.proton.me", count: 9 } ],
		campaign: [ { name: "launch", count: 96 }, { name: "summer", count: 44 } ],
	};
	const DEMO_NOT_FOUND_REFS: Record<string, Array<NamedCount & { ref_scheme: string }>> = {
		"/docs/getting-started": [ { name: "github.com", count: 31, ref_scheme: "h" } ],
		"/blog/self-hosting": [ { name: "twitter.com", count: 12, ref_scheme: "h" } ],
	};

	const DEMO_TOPREFS: Array<NamedCount & { ref_scheme: string }> = [
		{ name: "news.ycombinator.com", count: 231, ref_scheme: "h" },
		{ name: "twitter.com", count: 87, ref_scheme: "h" },
		{ name: "github.com", count: 54, ref_scheme: "h" },
		{ name: "lobste.rs", count: 41, ref_scheme: "h" },
		{ name: "indiehackers.com", count: 38, ref_scheme: "h" },
		{ name: "Google", count: 312, ref_scheme: "g" },
		{ name: "launch", count: 96, ref_scheme: "c" },
		{ name: "summer", count: 44, ref_scheme: "c" },
		{ name: "", count: 210, ref_scheme: "o" },
	];

	// La API devuelve TODAS las visitas en toprefs, incluidas las directas (fila
	// con nombre vacío y ref_scheme "o"), así que la lista suma casi el total de
	// visitantes. Con los conteos fijos de arriba la demo sumaba un 7,6% del
	// total y las referencias parecían residuales. El tráfico directo absorbe la
	// diferencia, que es justo lo que pasa en un sitio real.
	const mkTopRefs = (visitors: number): Array<NamedCount & { ref_scheme: string }> => {
		const named = DEMO_TOPREFS.filter((r) => r.name);
		const rest = named.reduce((a, r) => a + r.count, 0);
		return [...named, { name: "", count: Math.max(visitors - rest, 0), ref_scheme: "o" }];
	};

	const DEMO_REF_DETAILS: Record<string, Array<{ name: string; count: number }>> = {
		"news.ycombinator.com": [ { name: "/", count: 142 }, { name: "/blog/self-hosting-analytics", count: 89 } ],
		"twitter.com": [ { name: "/", count: 60 }, { name: "/pricing", count: 27 } ],
		"github.com": [ { name: "/docs", count: 41 }, { name: "/install", count: 13 } ],
		"lobste.rs": [ { name: "/blog/why-we-left-google-analytics", count: 29 }, { name: "/", count: 12 } ],
		"indiehackers.com": [ { name: "/", count: 22 }, { name: "/about", count: 16 } ],
		"Google": [ { name: "/docs", count: 201 }, { name: "/install", count: 111 } ],
		"launch": [ { name: "/", count: 96 } ],
		"summer": [ { name: "/pricing", count: 44 } ],
	};

	const WEIGHTS: Record<"browsers" | "systems" | "sizes" | "languages" | "campaigns", NamedWeight[]> = {
		browsers: [ { name: "Chrome", weight: 58 }, { name: "Safari", weight: 18 }, { name: "Firefox", weight: 13 }, { name: "Edge", weight: 7 }, { name: "Other", weight: 4 } ],
		systems: [ { name: "Windows", weight: 36 }, { name: "macOS", weight: 26 }, { name: "Linux", weight: 18 }, { name: "Android", weight: 11 }, { name: "iOS", weight: 8 }, { name: "Other", weight: 1 } ],
		sizes: [ { name: "desktop", weight: 44 }, { name: "phone", weight: 36 }, { name: "tablet", weight: 9 }, { name: "desktophd", weight: 9 }, { name: "unknown", weight: 2 } ],
		languages: [ { name: "en", weight: 51 }, { name: "es", weight: 17 }, { name: "de", weight: 9 }, { name: "fr", weight: 8 }, { name: "pt", weight: 6 }, { name: "nl", weight: 4 }, { name: "it", weight: 5 } ],
		campaigns: [ { name: "launch", weight: 62 }, { name: "summer", weight: 26 }, { name: "docs", weight: 12 } ],
	};

	const DEMO_COUNTRIES: NamedWeight[] = [
		{ name: "United States", weight: 31 },
		{ name: "Spain", weight: 12 },
		{ name: "Germany", weight: 11 },
		{ name: "United Kingdom", weight: 9 },
		{ name: "France", weight: 8 },
		{ name: "Netherlands", weight: 5 },
		{ name: "Canada", weight: 4 },
		{ name: "Brazil", weight: 4 },
		{ name: "India", weight: 3 },
		{ name: "Poland", weight: 3 },
		{ name: "Japan", weight: 2 },
		{ name: "Australia", weight: 2 },
		{ name: "Sweden", weight: 2 },
		{ name: "Italy", weight: 2 },
		{ name: "Mexico", weight: 1 },
		{ name: "Switzerland", weight: 1 },
		{ name: "Portugal", weight: 1 },
		{ name: "Belgium", weight: 1 },
		{ name: "Austria", weight: 1 },
		{ name: "Denmark", weight: 1 },
		{ name: "Norway", weight: 1 },
		{ name: "Ireland", weight: 1 },
		{ name: "Czechia", weight: 1 },
		{ name: "Argentina", weight: 1 },
		{ name: "Chile", weight: 1 },
		{ name: "Colombia", weight: 1 },
		{ name: "Peru", weight: 1 },
		{ name: "Romania", weight: 1 },
		{ name: "Ukraine", weight: 1 },
		{ name: "Greece", weight: 1 },
		{ name: "Finland", weight: 1 },
		{ name: "New Zealand", weight: 1 },
		{ name: "South Africa", weight: 1 },
		{ name: "Turkey", weight: 1 },
		{ name: "United Arab Emirates", weight: 1 },
		{ name: "Singapore", weight: 1 },
		{ name: "Thailand", weight: 1 },
		{ name: "South Korea", weight: 1 },
		{ name: "Taiwan", weight: 1 },
		{ name: "Russia", weight: 1 },
	];

	// Días que cubre el preset "Siempre" en la demo.
	const DEMO_ALL_DAYS = 365 * 3;
	const DEMO_RANGE_TOTALS: Record<string, { visitors: number; prev: number; days: number; group: string }> = {
		today: { visitors: 487, prev: 412, days: 1, group: "hour" },
		"7d": { visitors: 3842, prev: 3156, days: 7, group: "day" },
		"30d": { visitors: 14873, prev: 11249, days: 30, group: "day" },
		"90d": { visitors: 41247, prev: 28934, days: 90, group: "week" },
		"365d": { visitors: 168540, prev: 121300, days: 365, group: "week" },
	};

	// Meta para los presets del date picker v3 que no están en la tabla fija:
	// se derivan de la fecha actual (mtd/ytd) o escalan los ~480 vis/día.
	function demoRangeMeta(preset: string): { visitors: number; prev: number; days: number; group: string } {
		if (DEMO_RANGE_TOTALS[preset]) return DEMO_RANGE_TOTALS[preset];
		const now = new Date();
		let days = 30;
		if (preset === "yesterday") days = 1;
		else if (preset === "realtime") return { ...DEMO_RANGE_TOTALS.today };
		else if (preset === "mtd") days = now.getDate();
		else if (preset === "ytd") {
			days = Math.max(1, Math.round((now.getTime() - new Date(now.getFullYear(), 0, 1).getTime()) / 86400000) + 1);
		} else if (preset === "all") days = DEMO_ALL_DAYS;
		const visitors = Math.round(483 * days);
		return { visitors, prev: Math.round(visitors * 0.82), days, group: "day" };
	}

	// Sitios ficticios para el sidebar en modo demo (cnames tipo stats.* para
	// ejercitar la etiqueta limpia y el fallback de favicon → chip).
	// `first_hit_at` y `received_data` son campos reales de /api/v0/sites
	// (verificados contra la instancia): el primero es el inicio del preset
	// "Todo" y el segundo marca el sitio que nunca ha recibido datos. El
	// primer hit de la cuenta y los días de "Siempre" salen de la MISMA
	// constante: ahora que el preset se calcula desde first_hit_at, dos
	// valores distintos harían que la demo pidiera un rango y pintara otro.
	const DEMO_FIRST_HIT = (() => {
		const d = new Date();
		d.setDate(d.getDate() - DEMO_ALL_DAYS);
		d.setHours(9, 12, 0, 0);
		return d;
	})();
	const demoFirstHit = (daysAfter: number) => {
		const d = new Date(DEMO_FIRST_HIT);
		d.setDate(d.getDate() + daysAfter);
		return d.toISOString();
	};
	const DEMO_SITES = [
		{ id: 1, cname: "stats.goatdash.cloudless.club", received_data: true, first_hit_at: demoFirstHit(0) },
		{ id: 2, cname: "stats.easyzfs.dev", parent: 1, received_data: true, first_hit_at: demoFirstHit(420) },
		{ id: 3, cname: "analytics.netpulse.io", parent: 1, received_data: true, first_hit_at: demoFirstHit(735) },
		{ id: 4, cname: "blog.example.org", parent: 1, received_data: false, first_hit_at: null },
	];

	// Helpers ------------------------------------------------------------------

	function distributeByWeight<T extends { weight: number }>(items: T[], total: number): Array<T & { count: number }> {
		const sum = items.reduce((a: number, i) => a + i.weight, 0);
		let acc = 0;
		return items.map((it, idx) => {
			let v;
			if (idx === items.length - 1) {
				v = total - acc;
			} else {
				v = Math.round((it.weight / sum) * total);
				acc += v;
			}
			return { ...it, count: Math.max(v, 0) };
		});
	}

	function demoDailyShape(numDays: number, base = 80): Array<{ day: string; daily: number }> {
		const out: Array<{ day: string; daily: number }> = [];
		const today = new Date();
		for (let i = numDays - 1; i >= 0; i--) {
			const d = new Date(today);
			d.setDate(d.getDate() - i);
			const dow = d.getDay();
			const weekend = dow === 0 || dow === 6 ? 0.55 : 1;
			const trend = 1 + ((numDays - i) / numDays) * 0.3;
			const noise = 0.85 + Math.random() * 0.3;
			out.push({ day: d.toISOString().slice(0, 10), daily: Math.round(base * weekend * trend * noise) });
		}
		return out;
	}

	// Forma horaria del día en curso, con la FORMA REAL de la API: un único
	// entry { day, daily, hourly: [24] } (antes devolvía un entry por hora con
	// `hourly` escalar y rompía buildTrafficSeries con el preset "Hoy").
	function demoHourlyShape() {
		const base = [2,1,1,1,1,1,2,4,7,9,11,13,14,13,12,12,11,9,8,7,6,5,4,3];
		const hourly = base.map((b) => Math.round(b * 30 * (0.8 + Math.random() * 0.4)));
		const today = new Date().toISOString().slice(0, 10);
		return [{ day: today, daily: hourly.reduce((a, v) => a + v, 0), hourly }];
	}

	// Cada canal suma su desglose, y el tráfico directo absorbe el resto, igual
	// que en mkTopRefs.
	function demoChannels(sessions: number) {
		const named = Object.entries(DEMO_CHANNEL_DETAILS).map(([id, rows]) => ({ id, name: id, count: rows.reduce((a, r) => a + r.count, 0) }));
		const rest = named.reduce((a, c) => a + c.count, 0);
		return [...named, { id: "direct", name: "direct", count: Math.max(sessions - rest, 0) }]
			.filter((c) => c.count).sort((a, b) => b.count - a.count);
	}

	// Datos de los endpoints que solo tienen los servidores nuevos.
	function buildDemoExtras(visitors: number, hits: Array<{ path: string; path_id: number; event: boolean }>) {
		const sessions = Math.round(visitors * 0.54);
		const pages = hits.filter((h) => !h.event);
		const perPage = (shape: number[], bounce: number) => distributeByWeight(
			pages.slice(0, shape.length).map((p, i) => ({ id: String(p.path_id), name: p.path, weight: shape[i] })), sessions)
			.map((p, i) => ({ id: p.id, name: p.name, count: p.count, bounces: Math.round(p.count * (bounce + (i % 4) * 0.07)) }))
			.sort((a, b) => b.count - a.count);
		const goal = (name: string, ...steps: [string, number][]) => ({
			name, sessions, steps: steps.map(([path, share]) => ({ path, count: Math.round(sessions * share) })),
		});
		return {
			sessions: { sessions, bounces: Math.round(sessions * 0.47), pageviews: visitors },
			channels: {
				stats: demoChannels(sessions),
				more: false,
			},
			entries: { stats: perPage([34, 15, 17, 13, 5, 2, 3], 0.38), more: false },
			exits: { stats: perPage([21, 18, 14, 11, 12, 6, 5], 0.41), more: false },
			engagement: {
				total: { views: Math.round(visitors * 0.8), seconds: 74.2, scroll: 61 },
				paths: pages.slice(0, 8).map((p, i) => ({
					id: p.path_id, path: p.path, views: Math.round(visitors * 0.8 * [0.22, 0.14, 0.11, 0.09, 0.07, 0.05, 0.04, 0.04][i]),
					seconds: [38, 126, 203, 187, 52, 44, 31, 27][i], scroll: [48, 71, 82, 78, 66, 54, 59, 43][i],
				})),
				more: false,
			},
			goals: { goals: [
				goal("Signup", ["/pricing", 0.12], ["signup", 0.034]),
				goal("Install", ["/docs", 0.23], ["/install", 0.06], ["download", 0.028]),
			] },
			notFound: { stats: [
				{ id: "2001", name: "/docs/getting-started", count: Math.ceil(visitors * 0.004) },
				{ id: "2002", name: "/blog/self-hosting", count: Math.ceil(visitors * 0.002) },
			], more: false },
		};
	}

	function demoNotes() {
		const day = (ago: number) => new Date(Date.now() - ago * 86400000).toISOString().slice(0, 10);
		return [
			{ id: 1, day: day(19), text: "Posted on Hacker News", created_at: day(19) + "T10:00:00Z" },
			{ id: 2, day: day(5), text: "New pricing page", created_at: day(5) + "T10:00:00Z" },
		];
	}

	function buildDemoData(preset: string) {
		const meta = demoRangeMeta(preset);
		const visitors = meta.visitors;

		// Serie temporal siempre diaria salvo "Hoy"/realtime (horaria): la
		// agregación a semana/mes la hace el cliente (buildTrafficSeries), igual
		// que con la API real. Así el último entry siempre es el día en curso.
		type SeriesEntry = { day: string; daily: number; hourly?: number[] };
		const rawSeries: SeriesEntry[] = meta.group === "hour" ? demoHourlyShape() : demoDailyShape(meta.days);
		const entrySum = (s: SeriesEntry): number => (s.daily !== undefined ? s.daily : (s.hourly || []).reduce((a: number, v) => a + v, 0));

		// Escala la serie base a un total objetivo: así hits[].stats suma lo
		// mismo que hits[].count (KPIs, gráfica y ratio vistas/visita cuadran).
		const scaleSeries = (raw: SeriesEntry[], target: number, jitter = 0): SeriesEntry[] => {
			const rawTotal = raw.reduce((a: number, s) => a + entrySum(s), 0) || 1;
			const f = target / rawTotal;
			return raw.map((s) => {
				const j = jitter ? 1 + jitter * (Math.random() - 0.5) : 1;
				if (s.hourly) {
					const hourly = s.hourly.map((v) => Math.round(v * f * j));
					return { day: s.day, daily: hourly.reduce((a: number, v) => a + v, 0), hourly };
				}
				return { day: s.day, daily: Math.round(s.daily * f * j) };
			});
		};

		const hits = distributeByWeight(DEMO_PATHS, visitors).map((p, i) => ({
			path: p.path,
			title: p.title,
			path_id: 1001 + i,
			count: p.count,
			event: !!p.event,
			stats: scaleSeries(rawSeries, p.count, 0.2),
		}));
		const totalEvents = hits.filter((h) => h.event).reduce((a: number, h) => a + h.count, 0);

		// stats/total también trae serie de VISITANTES (coherente con el total)
		// con el slot horario del día en curso para la KPI "última hora".
		const totalStats = scaleSeries(rawSeries, visitors);
		if (meta.group !== "hour" && totalStats.length) {
			const hourlyToday = demoHourlyShape()[0];
			const hf = hourlyToday.daily ? totalStats[totalStats.length - 1].daily / hourlyToday.daily : 1;
			totalStats[totalStats.length - 1].hourly = hourlyToday.hourly.map((v) => Math.round(v * hf));
		}

		const mkStats = (weights: NamedWeight[], total: number): NamedCount[] => distributeByWeight(weights, total).map((w) => ({
			name: w.name, count: w.count,
		}));

		// Serie del PERIODO ANTERIOR (misma longitud, base algo menor) para la
		// comparativa de la gráfica, que sale de stats/total.
		const prevVisitors = meta.prev;
		const prevRaw = meta.group === "hour" ? demoHourlyShape() : demoDailyShape(meta.days, 66);
		const prevTotalStats = scaleSeries(prevRaw, prevVisitors);

		return {
			data: {
				total: { total: visitors, total_utc: visitors, total_events: totalEvents, stats: totalStats },
				// `total` de /stats/hits = visitantes de las filas devueltas, no
				// páginas vistas: GoatCounter suma una visita por sesión y ruta
				// (cron/hit_count.go, `if h.FirstVisit { v.total += 1 }`), así
				// que la suma de todas las rutas iguala el total del sitio.
				hits: { hits, total: visitors, more: false },
				browsers: { stats: mkStats(WEIGHTS.browsers, visitors) },
				systems: { stats: mkStats(WEIGHTS.systems, visitors) },
				sizes: { stats: mkStats(WEIGHTS.sizes, visitors) },
				// Sin `total`: /api/v0/stats/{page} NO lo devuelve (verificado
				// contra la API real). Inventarlo aquí hacía que la demo pintara
				// porcentajes de geo que producción dejaba en blanco.
				locations: { stats: mkStats(DEMO_COUNTRIES, visitors) },
				// Idiomas sobre VISITANTES, no páginas vistas: el porcentaje de
				// estas tarjetas se calcula contra el total de visitantes, y
				// construirlas sobre una base mayor hacía que la lista de la demo
				// sumara el 125%. En la API real estas filas suman apenas un poco
				// más que total_utc (medido: 372 frente a 362).
				languages: { stats: mkStats(WEIGHTS.languages, visitors) },
				campaigns: { stats: mkStats(WEIGHTS.campaigns, Math.round(visitors * 0.15)) },
				toprefs: { stats: mkTopRefs(visitors), more: false },
			},
			extras: buildDemoExtras(visitors, hits),
			notes: demoNotes(),
			prevTotal: prevVisitors,
			prevTotalData: { total: prevVisitors, total_utc: prevVisitors, stats: prevTotalStats },
		};
	}

	return {
		build: buildDemoData,
		sites: DEMO_SITES,
		refs: DEMO_REFS,
		browserDetails: DEMO_BROWSER_DETAILS,
		systemDetails: DEMO_SYSTEM_DETAILS,
		sizeDetails: DEMO_SIZE_DETAILS,
		locationDetails: DEMO_LOCATION_DETAILS,
		campaignDetails: DEMO_CAMPAIGN_DETAILS,
		refDetails: DEMO_REF_DETAILS,
		channelDetails: DEMO_CHANNEL_DETAILS,
		notFoundRefs: DEMO_NOT_FOUND_REFS,
		customFallback: "30d",
	};
})();
