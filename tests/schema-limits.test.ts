// Failure modes: protocol/schema.json publishes a length or item cap that disagrees with runtime constants, or the schema adds an untracked cap.
import assert from "node:assert/strict";
import { test } from "node:test";
import { SCHEMA_LIMITS } from "../protocol/limits.ts";
import { schemas } from "../protocol/schema.ts";

function constraints(value: unknown, path: string[] = [], found: Record<string, number> = {}) {
  if (!value || typeof value !== "object") return found;
  if (Array.isArray(value)) value.forEach((child, index) => constraints(child, [...path, String(index)], found));
  else {
    const schema = value as Record<string, unknown>;
    for (const key of ["maxLength", "maxItems"])
      if (typeof schema[key] === "number") found[`/${[...path, key].join("/")}`] = schema[key] as number;
    for (const [key, child] of Object.entries(schema)) constraints(child, [...path, key], found);
  }
  return found;
}

test("every JSON Schema length and item cap matches the shared limit table", () => {
  assert.deepEqual(constraints(schemas), SCHEMA_LIMITS, "若上限已改，运行 node scripts/schema-limits.ts --write");
});
