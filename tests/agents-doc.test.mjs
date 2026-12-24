import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';

// AGENTS.md 只留机器查不了的（#30），操作细节原样搬进 docs/OPERATIONS.md。这里守两类事：
// 一是搬家之后不能坏的：文档指到的文件和小节要在，交付插件要抠得到「审查要点」，授权和数据的边界句不能在下次精简时丢掉。
// 二是删掉的文字换成的检查：代码注释用英文，测试文件开头先写它防的失败方式。
// CI 在 npm ci 之前就跑这个文件，只能用 Node 自带的模块。篇幅上限在 scripts/hooks.json 的 checkRules.budgets。
const read = file => readFileSync(file, 'utf8');
const DOCS = ['AGENTS.md', 'CONTRIBUTING.md', 'docs/OPERATIONS.md'];

const headings = md => md.split('\n').filter(l => /^#{2,4} /.test(l)).map(l => l.replace(/^#+ /, '').trim());
const anchor = heading => heading.toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, '').replace(/\s/g, '-');

// 文档指到的本仓库路径和小节：链接（带 #小节 的，那一节也要在），和反引号里以仓库顶层目录开头的路径。
// 外部地址、绝对路径、通配和占位（<…>、{…}）不查；`ops/delivery.json` 在用交付插件的项目里，不在本仓库；docs/adr/、docs/history/ 用到时才建，不查；写着「agent-kit `…`」的是别的仓库，不查；
// 路径后面带的行号去掉再查。
export function brokenLinks(file, md, readDoc) {
  const bad = [], bare = to => to.replace(/:\d+(?:-\d+)?$/, '');
  for (const [, to, hash] of md.matchAll(/\]\(([^)#\s]*)(?:#([^)]*))?\)/g)) {
    if (/^([a-z]+:|[/~])/.test(to)) continue;
    const path = to ? join(dirname(file), bare(to)) : file;
    const target = readDoc(path);
    if (target === null) bad.push(path);
    else if (hash && !headings(target).map(anchor).includes(decodeURIComponent(hash))) bad.push(`${path}#${hash}`);
  }
  for (const [, to] of md.matchAll(/(?<!agent-kit )`((?:bin|cli|docs|examples|host|kernel|plugins|protocol|scripts|sim|skills|tests|worker)\/[^`\s*<>{}]*)`/g))
    if (!/^docs\/(adr|history)\/$/.test(to) && readDoc(bare(to)) === null) bad.push(bare(to));
  return [...new Set(bad)].sort();
}

// 写着「AGENTS.md「某节」」或「AGENTS「某节」」、但 AGENTS.md 里没有这个标题的。前面带着路径或别的仓库名的说的不是这一份，不查
export const danglingSections = (text, agents) =>
  [...text.matchAll(/(?<![\w/-]\s?)AGENTS(?:\.md)?(?:\]\([^)]*\))?`?\s?「([^」]+)」/g)].map(m => m[1]).filter(name => !headings(agents).includes(name));

// 整行注释里中文字比英文字母多的：代码注释用英文（引用界面文字、举中文例子不算）
export const chineseComments = (file, text) => text.split('\n').flatMap((line, i) => {
  if (!/^\s*(\/\/|\/\*|\*)/.test(line)) return [];
  const count = pattern => (line.match(pattern) || []).length;
  return count(/\p{Script=Han}/gu) > count(/[A-Za-z]/g) ? [`${file}:${i + 1} 代码注释用英文`] : [];
});
export const noOpening = (file, text) => (/^\/\/ \S/.test(text) ? [] : [`${file}:1 测试文件开头先写它防的失败方式（一段 // 注释）`]);

const listed = pattern => execFileSync('git', ['ls-files', '-z', ...pattern], { encoding: 'utf8' }).split('\0').filter(f => f && existsSync(f));

test('文档指到的文件和小节都在', () => {
  const readDoc = path => (!existsSync(path) ? null : /\.md$/.test(path) ? read(path) : '');
  for (const file of DOCS) assert.deepEqual(brokenLinks(file, read(file), readDoc), [], file);
});

test('别处引用的 AGENTS.md 小节都在', () => {
  const agents = read('AGENTS.md');
  // 仓库外按标题认的：matt-flow 和它的安装技能认「Agent skills」
  assert.ok(headings(agents).includes('Agent skills'), '仓库外引用的「Agent skills」不在了');
  // CURRENT.md 是历史记录，保留当时的写法
  for (const file of listed(['*.md', '*.mjs', '*.ts', '*.json', '*.sh', '*.yml']).filter(f => !/^(CURRENT\.md|docs\/history\/.*|tests\/agents-doc\.test\.mjs)$/.test(f)))
    assert.deepEqual(danglingSections(read(file), agents), [], file);
});

test('交付插件抠得到审查要点', () => {
  const POINTS = /^## 审查要点\r?\n([\s\S]*?)(?=^## |$(?![\s\S]))/m;
  assert.ok(read('plugins/delivery/review.ts').includes(String(POINTS)), 'plugins/delivery/review.ts 换了抠法，这里跟着改');
  const points = read('AGENTS.md').match(POINTS)?.[1] ?? '';
  assert.match(points, /这些算出错：/);
  assert.ok(points.split('\n').filter(l => l.startsWith('- ')).length >= 9, '审查要点少了条目');
});

test('代码注释用英文，测试文件开头写了它防的失败方式', () => {
  const files = listed(['*.ts']).filter(f => !f.startsWith('examples/')); // examples/ 是给使用者抄的样板，注释用中文
  assert.ok(files.includes('kernel/decide.ts') && files.some(f => f.startsWith('plugins/')), '没扫到该扫的文件');
  assert.deepEqual(files.flatMap(f => chineseComments(f, read(f))), []);
  assert.deepEqual(files.filter(f => f.endsWith('.test.ts')).flatMap(f => noOpening(f, read(f))), []);
});

test('授权和数据的边界还在', () => {
  for (const [file, want] of [
    ['AGENTS.md', /2026-11-20 起不再与上游同步/],
    ['AGENTS.md', /外部事件只能带资料。Agent、目录、权限、交付仓库、审查命令由可信规则与项目 main 决定。/],
    ['AGENTS.md', /交付进程不能检出或运行 PR 的代码、测试、配置、hooks/],
    ['AGENTS.md', /会创建并删除指定私有测试仓库；只有用户明确要求运行时才执行/],
    ['AGENTS.md', /不能拿已在线的应用再开一个事件监听。通道不发真消息/],
    ['AGENTS.md', /要不要升级本机中台、什么时候升，单独问常浩/],
    ['AGENTS.md', /打不打、什么时候打由常浩定；发出去的 tag 不挪不删/],
    ['AGENTS.md', /私人数据、真实配置和完整日志不进仓库/],
    ['AGENTS.md', /测试一律用临时 `AGENT_AUTOLOOP_HOME`/],
    ['AGENTS.md', /不用 --no-verify 绕过/],
    ['AGENTS.md', /不征集外部贡献；不同步上游，也不向上游提 PR/],
    ['docs/OPERATIONS.md', /必须保住的事故逻辑，只收真实运行或真实用户碰到过的：设置只来自 main；.*已完成的交付不被后续发布倒退。/],
    ['docs/OPERATIONS.md', /升级前完整备份到证据目录，写好回滚步骤/],
  ]) assert.match(read(file), want, `${file} 少了一条边界`);
});

test('各项检查抓得到坏样本，好样本不误报', () => {
  const docs = { 'AGENTS.md': '# 标题\n\n## 怎么改\n', 'docs/b.md': '## 版本与兼容\n\n### `a` 和 B：说明\n', 'scripts/a.sh': '' };
  const md = '[a](没有.md) [b](../AGENTS.md#怎么改) [c](../AGENTS.md#旧节) [d](b.md#版本与兼容) [e](b.md#a-和-b说明) [f](https://x.y/z.md#q) `scripts/a.sh:12` `scripts/没有.sh:3-5` agent-kit `tests/x.mjs` `plugins/<名字>/{a}.ts` `docs/history/` `~/x/docs/y.md`';
  assert.deepEqual(brokenLinks('docs/a.md', md, p => docs[p] ?? null), ['AGENTS.md#旧节', 'docs/没有.md', 'scripts/没有.sh']);
  assert.deepEqual(danglingSections('AGENTS.md「怎么改」、AGENTS「旧节」、[AGENTS.md](../AGENTS.md)「内核边界」、agent-kit AGENTS.md「别家」、~/x/AGENTS.md「别处」', docs['AGENTS.md']), ['旧节', '内核边界']);
  assert.deepEqual(chineseComments('a.ts', '// 每天跑一次 job\n// Runs daily (每天 18:00) unless paused\nconst a = "// 不是注释";\n  * 说明\n/** 提示词从标准输入读 */'), ['a.ts:1 代码注释用英文', 'a.ts:4 代码注释用英文', 'a.ts:5 代码注释用英文']);
  assert.deepEqual([...noOpening('a.test.ts', '// Failure: x\nimport a;'), ...noOpening('b.test.ts', 'import a;\n// late')], ['b.test.ts:1 测试文件开头先写它防的失败方式（一段 // 注释）']);
});
