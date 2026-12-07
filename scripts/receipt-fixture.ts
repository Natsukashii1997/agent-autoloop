// Turns one turn recorded by `node scripts/real-agents.ts <agent> --keep <dir>` into a receipt fixture for
// tests/receipt-fixtures.test.ts. A real CLI's first lines carry the recording machine's settings (tools, plugins,
// commands), and the run's folder is under the machine's temporary folder, so those are cut down or replaced before
// anything is written; the cut must not change what is read.
//   node scripts/receipt-fixture.ts <agent> <turn folder> <fixture folder>
// then `npx prettier --write <fixture folder>/expected.json`, as the format check covers JSON.
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir, tmpdir, userInfo } from "node:os";
import { join } from "node:path";

const [agent, turn, fixture] = process.argv.slice(2);
assert.ok(agent && turn && fixture, "用法：node scripts/receipt-fixture.ts <agent> <轮次目录> <夹具目录>");
process.env.AGENT_AUTOLOOP_HOME ??= join(tmpdir(), "agent-autoloop-receipt-fixture");
const { adapterFor } = await import("../worker/agents.ts");
const { readMessage } = await import("../worker/contract.ts");

/** What a Claude stream's setup line may keep: the rest describes the machine, not the run. */
const KEEP_INIT = [
  "type",
  "subtype",
  "session_id",
  "model",
  "permissionMode",
  "apiKeySource",
  "claude_code_version",
  "uuid",
];
const PLACEHOLDER = "/tmp/agent-autoloop-real";

function scrub(line: string) {
  if (!line.trim()) return line;
  const event = JSON.parse(line);
  if (event.type === "system" && event.subtype === "init")
    return JSON.stringify(Object.fromEntries(KEEP_INIT.filter((key) => key in event).map((key) => [key, event[key]])));
  if (event.type === "system" && event.subtype === "commands_changed")
    return JSON.stringify({ ...event, commands: [] });
  return line;
}

const raw = readFileSync(join(turn, "stdout-1.log"), "utf8");
const rawStderr = readFileSync(join(turn, "stderr-1.log"), "utf8");
const exitCode = Number(readFileSync(join(turn, "exit-1"), "utf8").trim());
const temporary = [tmpdir(), tmpdir().replace(/^\/private/, "")];
// The temporary folder sits under the home folder on some machines, so it is replaced first.
const place = (text: string) =>
  temporary.reduce((all, folder) => all.replaceAll(folder, PLACEHOLDER), text).replaceAll(homedir(), "~");
const scrubbed = place(raw.split("\n").map(scrub).join("\n"));
const stderr = place(rawStderr);
// A user name alone also turns up inside ordinary words, so the home folder's path is what is looked for.
for (const mine of [homedir(), `/${userInfo().username}/`])
  assert.ok(!scrubbed.includes(mine) && !stderr.includes(mine), `脱敏后仍含本机信息：${mine}`);

const adapter = await adapterFor(agent);
const read = (stdout: string, said = stderr) => {
  const reading = adapter.read(stdout, exitCode, said);
  const message = readMessage(reading.text ?? "");
  return {
    reading: { text: reading.text ?? null },
    message: Object.fromEntries(
      ["outcome", "summary", "error", "problem"].map((key) => [key, message[key as keyof typeof message] ?? null]),
    ),
    receipt: message.receipt ?? null,
  };
};
const expected = read(scrubbed);
// What the Agent said may name the run's folder too, so the raw reading is compared with the same replacement.
assert.deepEqual(expected, JSON.parse(place(JSON.stringify(read(raw, rawStderr)))), "脱敏改变了解析结果");

mkdirSync(fixture, { recursive: true });
writeFileSync(join(fixture, "stdout.log"), scrubbed);
if (stderr) writeFileSync(join(fixture, "stderr.log"), stderr);
writeFileSync(join(fixture, "expected.json"), `${JSON.stringify({ exitCode, ...expected }, null, 2)}\n`);
console.log(JSON.stringify(expected, null, 2));
