// Shared types: state shapes, API payloads and DOM helpers.

export interface Kpi {
	label: string;
	value: string;
	num?: number;
	sub: string;
	string?: boolean;
	trend?: number | null;
	live?: boolean;
}

	export interface APIError extends Error {
	kind?: string;
	retryAfter?: number;
}

	export interface TopListOpts {
	rank?: boolean;
	formatName?: (i: any) => string;
	nameSub?: (i: any) => string | null;
	count?: (i: any) => number;
	fmtCount?: (n: number) => string;
	total?: number;
	max?: number;
	showAll?: boolean;
	/** La API cortó la lista por `limit`: hay más valores que no llegaron. */
	more?: boolean;
	page?: string | null;
	onRowClick?: ((item: any, row: HTMLElement) => void) | null;
	prefix?: (i: any) => string;
	badge?: (i: any) => string | null;
	isSelected?: (i: any) => boolean;
	rowTitle?: ((i: any) => string) | null;
	link?: ((i: any) => string | null) | null;
}

export interface UpdateCheckResult {
	current?: string;
	latest?: string;
	available?: boolean;
	tag?: string;
	error?: unknown;
}
