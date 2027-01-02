// What the connected API key is allowed to do.
import { config } from "./state";

const PERM_SITE_UPDATE = 32;

export function canWriteSite() {
	const p = config && config.me && config.me.token ? Number(config.me.token.permissions) : NaN;
	return Number.isFinite(p) && (p & PERM_SITE_UPDATE) !== 0;
}
