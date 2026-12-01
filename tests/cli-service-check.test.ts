// Failure mode: an uninspectable login-task process is reported as a failed install even though the hub is answering.
import assert from "node:assert/strict";
import { test } from "node:test";
import { loginProcessIsElevated } from "../cli/service-check.ts";

test("an unknown login-task process warns and skips the elevation check", () => {
  const warnings: string[] = [];
  let checked = false;
  const elevated = loginProcessIsElevated(
    { status: "unknown", pid: 42 },
    () => {
      checked = true;
      return true;
    },
    (message) => warnings.push(message),
  );
  assert.equal(elevated, false);
  assert.equal(checked, false);
  assert.deepEqual(warnings, ["没能确认登录任务拉起的中台权限，请检查进程权限。"]);
});
