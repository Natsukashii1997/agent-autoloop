// Failure modes: a recorded agent format changes without replay coverage, a fixture silently lacks required files or assertions, or an unknown agent's output is never read.
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { basename, join } from "node:path";
import { test } from "node:test";
import { setup } from "./helpers.ts";
import { readMessage } from "../worker/contract.ts";

setup("receipt-fixtures");
const { adapterFor } = await import("../worker/agents.ts");
const root = join(import.meta.dirname, "fixtures", "receipts");
const required = (value: unknown, fields: string[], name: string) => {
  assert.ok(value && typeof value === "object" && !Array.isArray(value), `${name} 必须是对象`);
  for (const field of fields) assert.ok(Object.hasOwn(value, field), `${name} 缺少 ${field}`);
};
const fixtureDirs = (directory: string): string[] => {
  const names = readdirSync(directory);
  const children = names.map((name) => join(directory, name)).filter((path) => statSync(path).isDirectory());
  return children.length ? children.flatMap(fixtureDirs) : [directory];
};

test("recorded agent receipts replay through their real adapter and parser", async (t) => {
  assert.ok(readdirSync(root).length > 0, "receipts fixture directory is empty");
  const cases = readdirSync(root).flatMap((agent) => {
    const agentRoot = join(root, agent);
    assert.ok(statSync(agentRoot).isDirectory(), `${agent} 必须是 Agent 目录`);
    return fixtureDirs(agentRoot).map((directory) => ({ agent, directory }));
  });
  assert.ok(cases.length > 0, "没有可回放的 expected.json");

  for (const { agent, directory } of cases) {
    await t.test(`${agent}/${basename(directory)}`, async () => {
      const files = new Set(readdirSync(directory));
      for (const name of ["stdout.log", "source.md", "expected.json"])
        assert.ok(files.has(name), `${directory} 缺少 ${name}`);
      const expected = JSON.parse(readFileSync(join(directory, "expected.json"), "utf8"));
      required(expected, ["reading", "message", "receipt"], `${directory}/expected.json`);
      required(expected.reading, ["text"], `${directory}/expected.json reading`);
      required(expected.message, ["outcome", "summary", "error", "problem"], `${directory}/expected.json message`);
      assert.ok(
        expected.receipt === null || (typeof expected.receipt === "object" && !Array.isArray(expected.receipt)),
      );

      const adapter = await adapterFor(agent);
      const reading = adapter.read(
        readFileSync(join(directory, "stdout.log"), "utf8"),
        expected.exitCode ?? 0,
        files.has("stderr.log") ? readFileSync(join(directory, "stderr.log"), "utf8") : "",
      );
      const message = readMessage(reading.text ?? "");
      const actualReading = Object.fromEntries(
        Object.keys(expected.reading).map((key) => [key, reading[key as keyof typeof reading] ?? null]),
      );
      const actualMessage = Object.fromEntries(
        ["outcome", "summary", "error", "problem"].map((key) => [key, message[key as keyof typeof message] ?? null]),
      );
      assert.deepEqual(actualReading, expected.reading, `${directory} adapter.read`);
      assert.deepEqual(actualMessage, expected.message, `${directory} readMessage`);
      assert.deepEqual(message.receipt ?? null, expected.receipt, `${directory} parsed receipt`);
    });
  }
});
