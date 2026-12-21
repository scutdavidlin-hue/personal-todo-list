import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs";
import { ownerAccess } from "../supabase/functions/_shared/personal-owner-gate.js";

const owner = "00000000-0000-4000-8000-000000000001";
const other = "00000000-0000-4000-8000-000000000002";

test("only the verified original owner can use the Personal OS data endpoints", () => {
  assert.equal(ownerAccess(owner, owner), null);
  assert.deepEqual(ownerAccess(other, owner), { status: 403, code: "OWNER_REQUIRED" });
  assert.deepEqual(ownerAccess(null, owner), { status: 401, code: "AUTH_REQUIRED" });
  assert.deepEqual(ownerAccess(owner, ""), { status: 503, code: "OWNER_NOT_CONFIGURED" });
  assert.notEqual(ownerAccess(owner, "*"), null);
});

test("browser-facing functions verify the provider subject then enforce the owner before dispatch", () => {
  for (const name of ["google-tasks", "task-conversation"]) {
    const text = fs.readFileSync(new URL(`../supabase/functions/${name}/index.ts`, import.meta.url), "utf8");
    const functionIndex = text.indexOf("async function authenticatedUser(request:");
    const auth = text.slice(functionIndex, text.indexOf("\n}\n", functionIndex));
    assert.match(auth, /auth\/v1\/user[\s\S]+ownerAccess\(user\.id,[\s\S]+if \(gate\) throw/);
    assert.match(text, /Deno\.serve[\s\S]+const user = await authenticatedUser\(request\)/);
  }
});
