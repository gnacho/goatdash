// GoatCounter ships /api/v0/test, whose only job is validating a token and the
// permissions asked for, without touching any data. Verified against the
// running instance (v2.7.0):
//
//   POST {"perm":64} with a token that has stats  -> 200
//   POST {"perm":1}  with a token that lacks it   -> 403 {"error":"requires '' permissions"}
//   POST with a bad token                         -> 401 {"error":"unknown token"}
//   GET  with no body                             -> 200, perm 0 (auth only)
//
// The connect screen used to probe /api/v0/me instead, so a token that
// authenticated but lacked the statistics permission failed later and somewhere
// else, with a message about site access.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const connect = readFileSync(new URL("../src/connect.ts", import.meta.url), "utf8");
const strings = readFileSync(new URL("../src/i18n/strings.ts", import.meta.url), "utf8");

test("the connect screen validates with /api/v0/test before anything else", () => {
	const probe = connect.indexOf('c.request("/api/v0/test"');
	assert.notEqual(probe, -1, "the connect screen does not call /api/v0/test");
	const me = connect.indexOf('c.request("/api/v0/me"');
	assert.ok(probe < me, "the validation must run before /api/v0/me");

	const call = connect.slice(probe, probe + 160);
	assert.ok(call.includes('method: "POST"'), "the permission check needs POST");
	assert.ok(call.includes("perm: PERM_STATS"), "the request does not ask for a permission");
	assert.ok(/const PERM_STATS = 64;/.test(connect), "PERM_STATS must be the stats bitflag (1 << 6)");
});

test("a valid token without the stats permission gets its own message", () => {
	const handler = connect.slice(connect.indexOf('c.request("/api/v0/test"'), connect.indexOf('c.request("/api/v0/me"'));
	assert.ok(handler.includes('e.kind === "forbidden"'), "403 is not told apart");
	assert.ok(handler.includes('t("connect.permErr")'), "403 does not get its own string");
	// An instance older than the endpoint answers 404; that must not block a
	// connection that /api/v0/me would accept.
	assert.ok(handler.includes('e.kind !== "notfound"'), "a 404 from an old instance blocks the connection");

	const n = strings.split('"connect.permErr":').length - 1;
	assert.equal(n, 2, `connect.permErr must exist in both languages, found ${n}`);
});
