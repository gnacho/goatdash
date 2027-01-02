// Notes on days: markers in the traffic chart, and the dialog to edit them.
import { handleAuthError } from "./bridge/session";
import { $ } from "./dom";
import { formatTooltipDate } from "./datetime";
import { t } from "./i18n/index";
import { canWriteSite } from "./permissions";
import { drawChartNotes } from "./render/chart";
import { emptyEl } from "./render/cards";
import { chartNotes, client, demoMode, extrasSupported, setChartNotes } from "./state";

const canEdit = () => !demoMode && canWriteSite();

export async function loadNotes(stale: () => boolean = () => false) {
	const res = await client.request("/api/v0/annotations", { forceRefresh: true });
	if (stale()) return;
	setChartNotes(res.annotations || []);
	renderNotes();
}

export function renderNotes() {
	const btn = $("#notes-btn");
	btn.hidden = !extrasSupported && !demoMode;
	drawChartNotes();
	if (($("#notes-dialog") as HTMLDialogElement).open) fillNotes();
}

function showError(msg: string) {
	const err = $("#notes-error");
	err.textContent = msg;
	err.hidden = !msg;
}

async function write(path: string, method: string, body?: unknown) {
	showError("");
	try {
		await client.request(path, { method, body, retries: 0 });
		await loadNotes();
		return true;
	} catch (e: any) {
		if (e.kind === "auth") handleAuthError(e.message);
		else showError(t("settings.saveError", { msg: e.message }));
		return false;
	}
}

function fillNotes() {
	const list = $("#notes-list");
	list.innerHTML = "";
	if (!chartNotes.length) list.appendChild(emptyEl(t("notes.none")));
	[...chartNotes].reverse().forEach((n) => {
		const row = document.createElement("div");
		row.className = "note-row";
		const text = document.createElement("div");
		const day = document.createElement("small");
		day.textContent = formatTooltipDate(n.day + "T00:00:00Z", "day");
		text.append(day, n.text);
		row.appendChild(text);
		if (canEdit()) {
			const del = document.createElement("button");
			del.type = "button";
			del.className = "icon-btn";
			del.textContent = "✕";
			del.setAttribute("aria-label", t("notes.delete", { text: n.text }));
			del.addEventListener("click", async () => {
				if (!confirm(t("notes.confirm", { text: n.text }))) return;
				del.disabled = true;
				if (!await write("/api/v0/annotations/" + n.id, "DELETE")) del.disabled = false;
			});
			row.appendChild(del);
		}
		list.appendChild(row);
	});
	$("#notes-form").hidden = !canEdit();
}

export function initNotes() {
	const dlg = $("#notes-dialog") as HTMLDialogElement;
	const day = $("#notes-day") as HTMLInputElement;
	const text = $("#notes-text") as HTMLInputElement;
	$("#notes-btn").addEventListener("click", () => {
		showError("");
		if (!day.value) {
			const now = new Date();
			day.value = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
		}
		fillNotes();
		dlg.showModal();
	});
	$("#notes-close").addEventListener("click", () => dlg.close());
	$("#notes-form").addEventListener("submit", async (e: Event) => {
		e.preventDefault();
		if (!day.value || !text.value.trim()) return;
		const btn = $("#notes-add") as HTMLButtonElement;
		btn.disabled = true;
		if (await write("/api/v0/annotations", "PUT", { day: day.value, text: text.value.trim() })) text.value = "";
		btn.disabled = false;
	});
}
