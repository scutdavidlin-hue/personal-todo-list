import assert from "node:assert/strict";
import test from "node:test";

test("real Personal OS edge handlers allow the old owner's read, deny anonymous and mismatched sessions", async () => {
  const owner = "00000000-0000-4000-8000-000000000001";
  const other = "00000000-0000-4000-8000-000000000002";
  const handlers = [];
  const providerCalls = [];
  const env = {
    SUPABASE_URL: "https://example.invalid",
    SUPABASE_SERVICE_ROLE_KEY: "fixture-only",
    SUPABASE_ANON_KEY: "fixture-public",
    GOOGLE_OAUTH_CLIENT_ID: "fixture-only",
    GOOGLE_OAUTH_CLIENT_SECRET: "fixture-only",
    GOOGLE_TOKEN_ENCRYPTION_KEY: "fixture-value-never-used-on-real-data",
    OWNER_USER_ID: owner,
  };
  const savedDeno = globalThis.Deno;
  const savedFetch = globalThis.fetch;
  globalThis.Deno = { env: { get: (k) => env[k] }, serve: (callback) => handlers.push(callback) };
  globalThis.fetch = async (url, init) => {
    const u = new URL(url);
    if (u.pathname === "/auth/v1/user") {
      const bearer = new Headers(init.headers).get("authorization");
      if (bearer === "Bearer owner-fixture") return Response.json({ id: owner });
      if (bearer === "Bearer other-fixture") return Response.json({ id: other });
      return Response.json({}, { status: 401 });
    }
    providerCalls.push(u.pathname);
    if (u.pathname === "/rest/v1/rpc/claim_google_auth_refresh") {
      assert.equal(JSON.parse(init.body).target_owner, owner);
      return Response.json([{ outcome: "cached", access_token: "fixture-provider", tasklist_id: "fixture-list", google_subject: "fixture-sub" }]);
    }
    if (u.hostname === "tasks.googleapis.com" && u.pathname === "/tasks/v1/lists/fixture-list/tasks") {
      return Response.json({ items: [{ id: "old-task-id", title: "模拟的旧任务", status: "needsAction" }] });
    }
    assert.fail("Unexpected outbound call");
  };
  try {
    await import("../supabase/functions/google-tasks/index.ts");
    await import("../supabase/functions/task-conversation/index.ts");
    assert.equal(handlers.length, 2);
    for (const handle of handlers) {
      for (const method of ["GET", "POST"]) {
        for (const [bearer, expected] of [["",401],["expired-fixture",401],["other-fixture",403]]) {
          const headers = bearer ? { authorization: `Bearer ${bearer}` } : {};
          const res = await handle(new Request("https://example.invalid/personal-os", { method, headers }));
          assert.equal(res.status, expected);
        }
      }
    }
    assert.deepEqual(providerCalls, []);
    const res = await handlers[0](new Request("https://example.invalid/personal-os", { headers: { authorization: "Bearer owner-fixture" } }));
    assert.equal(res.status, 200);
    assert.equal((await res.json()).tasks[0].id, "old-task-id");
    const missing = await handlers[1](new Request("https://example.invalid/personal-os", { headers: { authorization: "Bearer owner-fixture" } }));
    assert.equal(missing.status, 400);
    assert.equal((await missing.json()).code, "INVALID_TASK_ID");
    delete env.OWNER_USER_ID;
    const misconfigured = await handlers[0](new Request("https://example.invalid/personal-os", { headers: { authorization: "Bearer owner-fixture" } }));
    assert.equal(misconfigured.status, 503);
  } finally {
    globalThis.Deno = savedDeno;
    globalThis.fetch = savedFetch;
  }
});
