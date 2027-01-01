// Puts `els` in `parent` in order, touching only the nodes that are out of
// place. Re-inserting a node that is already where it belongs still detaches
// it: the browser drops its :hover state and restarts its transitions, so the
// card under the pointer flickered on every refresh.
export function placeChildren(parent: ParentNode & Node, els: Element[]) {
	const keep = new Set(els);
	[...parent.children].forEach((c) => { if (!keep.has(c)) c.remove(); });
	els.forEach((el, i) => {
		const at = parent.children[i] ?? null;
		if (at !== el) parent.insertBefore(el, at);
	});
}
