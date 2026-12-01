// Failure cases: a non-test source adds another text truncation, or fit() cuts code points using the wrong length rule.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { test } from "node:test";
import { fit } from "../protocol/fit.ts";

const root = process.env.TEXT_FIT_SCAN_ROOT ? resolve(process.env.TEXT_FIT_SCAN_ROOT) : join(import.meta.dirname, "..");

test("fit counts Unicode code points like protocol schema and keeps the last whole character", () => {
  const text = `${"x".repeat(299)}😀`;
  assert.equal(fit(text, 300), text);
  assert.equal(fit(`${text}y`, 300), text);
  assert.equal(fit(`a${"😀".repeat(600)}`, 500, "units").length, 499);
});

const whitelist = [
  [
    "cli/main.ts",
    "String(health.commit).slice(0, 12)",
    "A commit identifier is displayed as its conventional short hash.",
  ],
  [
    "cli/main.ts",
    'toISOString().replace(/[:.]/g, "-").slice(0, 19)',
    "A normalized timestamp is limited to its date and time fields.",
  ],
  ["cli/main.ts", "args.slice(0, 1)", "Command arguments are selected by position, not truncated."],
  ["cli/status.ts", "skipped?.events.slice(0, 5)", "Only the first five event records are displayed."],
  ["cli/status.ts", "state.runs.filter(finished).slice(0, 8)", "Only the eight most recent run records are displayed."],
  ["cli/status.ts", "state.recentCards.slice(0, 5)", "Only the first five card records are displayed."],
  ["cli/status.ts", "state.unrouted.slice(0, 5)", "Only the first five event records are displayed."],
  [
    "host/service.ts",
    'createHash("sha256").update(HOME).digest("hex").slice(0, 8)',
    "A stable service name uses a short hash of its home path.",
  ],
  [
    "host/version.ts",
    "return releaseOf(root) ?? commitOf(root).slice(0, 12);",
    "A commit identifier is displayed as its conventional short hash.",
  ],
  [
    "host/version.ts",
    "（提交 ${commitOf(root).slice(0, 12)}）",
    "A commit identifier is displayed as its conventional short hash.",
  ],
  [
    "kernel/decide.ts",
    "digest(`${card.title}\\n${card.text}`).slice(0, 32)",
    "A card key uses a digest prefix, not a truncated message.",
  ],
  [
    "kernel/decide.ts",
    "digest(`${question.title}\\n${question.text}`).slice(0, 32)",
    "A card key uses a digest prefix, not a truncated message.",
  ],
  ["kernel/query.ts", ".slice(0, 20);", "A query returns at most twenty records."],
  [
    "plugins/delivery/github.ts",
    "installed.slice(0, 12)",
    "A Git commit identifier is displayed as its conventional short hash.",
  ],
  [
    "plugins/delivery/github.ts",
    "latest.slice(0, 12)",
    "A Git commit identifier is displayed as its conventional short hash.",
  ],
  [
    "plugins/delivery/handoff.ts",
    "head.slice(0, 12)",
    "A Git commit identifier is included as its conventional short hash.",
  ],
  [
    "plugins/delivery/input.ts",
    "result.head?.slice(0, 12)",
    "A Git commit identifier is included as its conventional short hash.",
  ],
  [
    "plugins/delivery/handoff.ts",
    ".slice(0, 64);",
    "A sanitized idempotency key is limited to the receiving system's key length.",
  ],
  ["plugins/delivery/poll.ts", ".slice(0, 100);", "Only the first hundred poll records are processed."],
  ["plugins/delivery/project.ts", '.split(" ").slice(0, 2)', "Only the first two parsed mode tokens are used."],
  [
    "plugins/feishu/channel.ts",
    "args.slice(0, 3)",
    "A command display includes its executable and first two arguments.",
  ],
] as const;

function sourceFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    if (entry.isDirectory()) {
      if (entry.name.startsWith(".") || entry.name === "node_modules" || entry.name === "tests") return [];
      return sourceFiles(join(directory, entry.name));
    }
    return entry.name.endsWith(".ts") ? [join(directory, entry.name)] : [];
  });
}

test("all non-test text truncation uses fit(), with only documented non-text slices allowed", () => {
  const files = sourceFiles(root);
  for (const folder of ["examples", "scripts", "sim"])
    assert.ok(
      files.some((path) => relative(root, path).startsWith(`${folder}/`)),
      `${folder}/ TypeScript files are scanned`,
    );
  const allowed = new Map<string, string>();
  for (const [file, fragment, reason] of whitelist) {
    const path = join(root, file);
    const text = readFileSync(path, "utf8");
    const start = text.indexOf(fragment);
    assert.ok(
      start !== -1 && text.indexOf(fragment, start + 1) === -1,
      `${file}: whitelist fragment must occur exactly once: ${fragment}`,
    );
    const slices = [...text.matchAll(/\.slice\(\s*0\s*,\s*\d+\s*\)/g)].filter(
      (match) => match.index! >= start && match.index! < start + fragment.length,
    );
    assert.equal(slices.length, 1, `${file}: whitelist fragment must identify exactly one slice: ${fragment}`);
    allowed.set(`${file}:${slices[0].index}`, reason);
  }

  const unexpected: string[] = [];
  const foundWhitelist = new Set<string>();
  for (const path of files) {
    const file = relative(root, path);
    const text = readFileSync(path, "utf8");
    for (const match of text.matchAll(/\.slice\(\s*0\s*,\s*\d+\s*\)/g)) {
      const key = `${file}:${match.index}`;
      if (allowed.has(key)) foundWhitelist.add(key);
      else {
        const line = text.slice(0, match.index).split("\n").length;
        const excerpt = text.split("\n")[line - 1].trim();
        unexpected.push(`${file}:${line}: ${excerpt}`);
      }
    }
  }
  assert.deepEqual(unexpected, [], `Use fit() for text truncation; review these slices:\n${unexpected.join("\n")}`);
  assert.deepEqual(
    [...allowed.keys()].filter((key) => !foundWhitelist.has(key)),
    [],
    "stale text-slice whitelist entries",
  );
});
