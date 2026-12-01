import { readFileSync, writeFileSync } from "node:fs";
import { SCHEMA_LIMITS } from "../protocol/limits.ts";

const file = new URL("../protocol/schema.json", import.meta.url);
const source = readFileSync(file, "utf8");
const spans: { start: number; end: number; value: number }[] = [];
const actualPaths = new Set<string>();
let cursor = 0;

function whitespace() {
  while (/\s/.test(source[cursor] ?? "")) cursor++;
}

function string() {
  const start = cursor++;
  while (cursor < source.length) {
    if (source[cursor] === "\\") cursor += 2;
    else if (source[cursor++] === '"') break;
  }
  return JSON.parse(source.slice(start, cursor)) as string;
}

function value(path: string[]) {
  whitespace();
  if (source[cursor] === "{") {
    cursor++;
    whitespace();
    while (source[cursor] !== "}") {
      const key = string();
      whitespace();
      cursor++;
      const child = [...path, key];
      whitespace();
      if (key === "maxLength" || key === "maxItems") {
        const start = cursor;
        while (/\d/.test(source[cursor] ?? "")) cursor++;
        const pointer = `/${child.join("/")}`;
        actualPaths.add(pointer);
        const expected = SCHEMA_LIMITS[pointer as keyof typeof SCHEMA_LIMITS];
        if (expected === undefined) throw new Error(`schema 限制表缺少路径：${pointer}`);
        spans.push({ start, end: cursor, value: expected });
      } else value(child);
      whitespace();
      if (source[cursor] === ",") cursor++;
      whitespace();
    }
    cursor++;
  } else if (source[cursor] === "[") {
    cursor++;
    whitespace();
    let index = 0;
    while (source[cursor] !== "]") {
      value([...path, String(index++)]);
      whitespace();
      if (source[cursor] === ",") cursor++;
      whitespace();
    }
    cursor++;
  } else if (source[cursor] === '"') string();
  else while (cursor < source.length && !/[\s,}\]]/.test(source[cursor])) cursor++;
}

value([]);
const wanted = Object.keys(SCHEMA_LIMITS);
if (actualPaths.size !== wanted.length || wanted.some((path) => !actualPaths.has(path))) {
  throw new Error("schema 限制路径与 protocol/limits.ts 不一致");
}
const updated = spans
  .sort((a, b) => b.start - a.start)
  .reduce((text, edit) => text.slice(0, edit.start) + edit.value + text.slice(edit.end), source);
if (!process.argv.includes("--write"))
  throw new Error("运行 node scripts/schema-limits.ts --write 更新 schema.json 中的限制数字");
writeFileSync(file, updated);
