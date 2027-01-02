// Helpers for the extra stats of newer GoatCounter servers. No DOM in here.

// Upstream GoatCounter has none of these endpoints. It handles
// /api/v0/stats/sessions as /api/v0/stats/{page} with an unknown page, which is
// a 400 rather than a 404.
export function isUnsupported(err: any): boolean {
	return !!err && (err.kind === "notfound" || err.kind === "badrequest");
}

export function bounceRate(row: any): number | null {
	const total = row && (row.sessions ?? row.count);
	if (!total || typeof row.bounces !== "number") return null;
	return (row.bounces / total) * 100;
}

export function fmtDuration(seconds: any): string {
	const s = Math.max(0, Math.round(Number(seconds) || 0));
	if (s < 60) return s + "s";
	const m = Math.floor(s / 60);
	if (m < 60) return m + "m " + String(s % 60).padStart(2, "0") + "s";
	return Math.floor(m / 60) + "h " + String(m % 60).padStart(2, "0") + "m";
}

// Sessions that did every step of a goal.
export function goalCount(goal: any): number {
	const steps = (goal && goal.steps) || [];
	return steps.length ? steps[steps.length - 1].count : 0;
}

// Goals are edited as text, one on each line: "Name: /first > /second".
export function goalsToText(goals: any): string {
	return (goals || []).map((g: any) => `${g.name}: ${(g.steps || []).join(" > ")}`).join("\n");
}

export class GoalSyntaxError extends Error {
	line: string;
	constructor(line: string) {
		super("invalid goal: " + line);
		this.line = line;
	}
}

export function parseGoals(text: any): { name: string; steps: string[] }[] {
	return String(text || "").split("\n").map((l) => l.trim()).filter(Boolean).map((line) => {
		const colon = line.indexOf(":");
		const name = line.slice(0, Math.max(colon, 0)).trim();
		const steps = line.slice(colon + 1).split(/\s+>\s+/).map((s) => s.trim());
		if (!name || steps.some((s) => !s.replace(/[* ]/g, ""))) throw new GoalSyntaxError(line);
		return { name, steps };
	});
}

// Group notes by the index of the point in the chart they belong to. Notes
// outside of the chart are left out.
export function notesByPoint(series: { ts: string }[], notes: any, keyFor: (day: string) => string): Map<number, any[]> {
	const out = new Map<number, any[]>();
	(notes || []).forEach((n: any) => {
		const key = keyFor(n.day);
		const i = series.findIndex((s) => s.ts.startsWith(key));
		if (i === -1) return;
		out.set(i, [...(out.get(i) || []), n]);
	});
	return out;
}
