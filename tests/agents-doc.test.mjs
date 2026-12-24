import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

// AGENTS.md keeps only what no check can tell (#30); how the work is done moved to docs/OPERATIONS.md word for word. Failure cases:
// what the move left behind breaks: a file or a section a document points at is gone, the delivery plugin can't cut its review points
// out of AGENTS.md, a sentence that limits what an agent may do or touch is lost in the next trim;
// what a check took over isn't checked: comments in English, a test file that opens with the failure it prevents.
// CI runs this before npm ci, so it uses nothing but Node. The size limit is checkRules.budgets in scripts/hooks.json.
const read = file => readFileSync(file, 'utf8');
const listed = (...patterns) => execFileSync('git', ['ls-files', '-z', ...patterns], { encoding: 'utf8' }).split('\0').filter(f => f && existsSync(f));
// CURRENT.md and docs/history/ are records: they keep the words of their day. This file holds bad samples.
const kept = files => files.filter(f => !/^(CURRENT\.md|docs\/history\/.*|tests\/agents-doc\.test\.mjs)$/.test(f));

const headings = md => md.split('\n').filter(l => /^#{2,4} /.test(l)).map(l => l.replace(/^#+ /, '').trim());
const anchor = heading => heading.toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, '').replace(/\s/g, '-');

// A section may be named by the start of its heading, up to a colon or a bracket: 「本人」 for "本人：看全局、回答、结案、停止"
const hasSection = (md, name) => headings(md).some(h => h === name || (h.startsWith(name) && /^[：（]/.test(h.slice(name.length))));

// What a document points at, as [file, section]: its links, and its backticked paths that start with a top folder of this repository.
// Left out: addresses, absolute paths, patterns and placeholders, docs/adr/ and docs/history/ (made when needed), and a path right
// after the name of another repository (agent-kit `docs/…`).
export const linksIn = (file, md) => [...md.matchAll(/\]\(([^)#\s]*)(?:#([^)]*))?\)/g)]
  .filter(([, to]) => !/^([a-z]+:|[/~])/.test(to)).map(([, to, hash]) => [to ? join(dirname(file), to) : file, hash]);
export const pathsIn = md => [...md.matchAll(/(?<!\w-\w+ )`((?:bin|cli|docs|examples|host|kernel|plugins|protocol|scripts|sim|skills|tests|worker)\/[^`\s*<>{}#]*)(?:#([^`\s]*))?`/g)]
  .filter(([, to]) => !/^docs\/(adr|history)\/$/.test(to)).map(([, to, hash]) => [to, hash]);
// The ones whose file or section is gone. A line number after the path is dropped.
export const broken = (refs, readDoc) => [...new Set(refs.filter(([path, hash]) => {
  const target = readDoc(path.replace(/:\d+(?:-\d+)?$/, ''));
  return target === null || (hash && !headings(target).map(anchor).includes(decodeURIComponent(hash)));
}).map(([path, hash]) => (hash ? `${path}#${hash}` : path)))].sort();

// Sections named after a document that has no such heading: AGENTS.md「A」「B」, [OPERATIONS](docs/OPERATIONS.md)「A」, see AGENTS 的「A」.
// Behind another repository's name (agent-kit `AGENTS.md`) or inside a longer path (~/x/AGENTS.md) it's somebody else's file.
const DOCS = { AGENTS: 'AGENTS.md', OPERATIONS: 'docs/OPERATIONS.md', protocol: 'docs/protocol.md' };
const NAMED = /(?<![\w/-])(?<!\w-\w+\s?`?)(?:docs\/)?(AGENTS|OPERATIONS|protocol(?=\.md))(?:\.md)?(?:\]\([^)]*\))?`?\s?(?:的\s?)?((?:[、和]?「[^」]+」)+)/g;
export const danglingSections = (text, readDoc) => [...text.matchAll(NAMED)].flatMap(([, doc, names]) =>
  [...names.matchAll(/「([^」]+)」/g)].map(m => m[1]).filter(name => !hasSection(readDoc(DOCS[doc]), name)).map(name => `${doc}「${name}」`));

// Comments with more Chinese characters than Latin letters. Quoted interface text doesn't count.
export function chineseComments(file, text) {
  const mark = /\.(sh|ps1|ya?ml)$/.test(file) ? /(?:^|\s)#(?!!)(.*)$/ : /(?:^|\s)\/\/(.*)$/;
  let block = false;
  return text.split('\n').flatMap((line, i) => {
    const inBlock = block || /^\s*\/\*/.test(line);
    if (inBlock) block = !line.includes('*/');
    const comment = (inBlock ? line : line.match(mark)?.[1] ?? '').replace(/"[^"]*"|`[^`]*`|“[^”]*”|「[^」]*」/g, '');
    const count = pattern => (comment.match(pattern) || []).length;
    return count(/\p{Script=Han}/gu) > count(/[A-Za-z]/g) ? [`${file}:${i + 1} 代码注释用英文`] : [];
  });
}
export const noOpening = (file, text) => (/^\/\/ \S/.test(text) ? [] : [`${file}:1 测试文件开头先写它防的失败方式（一段行注释）`]);

test('文档指到的文件和小节都在', () => {
  const readDoc = path => (!existsSync(path) ? null : /\.md$/.test(path) ? read(path) : '');
  const files = kept(listed('*.md'));
  assert.ok(['AGENTS.md', 'CONTRIBUTING.md', 'README.md', 'docs/OPERATIONS.md'].every(f => files.includes(f)), '没扫到该扫的文档');
  assert.deepEqual(files.flatMap(f => broken(linksIn(f, read(f)), readDoc).map(to => `${f} → ${to}`)), []);
  // Elsewhere a backticked path may be a file of the user's own project, or one that a lesson remembers
  for (const f of ['AGENTS.md', 'CONTRIBUTING.md', 'docs/OPERATIONS.md']) assert.deepEqual(broken(pathsIn(read(f)), readDoc), [], f);
});

test('按标题引用的小节都在', () => {
  // The matt-flow skill and the one that installs it look for this heading from outside the repository
  assert.ok(headings(read('AGENTS.md')).includes('Agent skills'), '仓库外引用的「Agent skills」不在了');
  const files = kept(listed('*.md', '*.mjs', '*.ts', '*.json', '*.sh', '*.yml'));
  assert.deepEqual(files.flatMap(f => danglingSections(read(f), read).map(name => `${f} → ${name}`)), []);
});

test('交付插件抠得到审查要点', () => {
  const POINTS = /^## 审查要点\r?\n([\s\S]*?)(?=^## |$(?![\s\S]))/m;
  assert.ok(read('plugins/delivery/review.ts').includes(String(POINTS)), 'plugins/delivery/review.ts 换了抠法，这里跟着改');
  const points = read('AGENTS.md').match(POINTS)?.[1] ?? '';
  for (const want of [/只给它代码，不给作者的结论/, /审查报的问题只修必须修的/, /这些算出错：/, /没有密钥、拿错种类的密钥也能进门/, /事件里别人写的文字进了提示词/, /内核里出现了对外请求、产品名字或界面/]) assert.match(points, want);
});

test('代码注释用英文，测试文件开头写了它防的失败方式', () => {
  // Written in Chinese on purpose: examples/ is for people to copy; the hooks and the handoff check come from the skeleton our repositories share
  const files = kept(listed('*.ts', '*.js', '*.mjs', '*.sh', '*.ps1', '*.yml')).filter(f => !/^(examples\/|scripts\/hooks\/|tests\/handoff-format\.test\.mjs$)/.test(f));
  assert.ok(['kernel/decide.ts', 'install.sh', 'install.ps1', '.github/workflows/check.yml'].every(f => files.includes(f)), '没扫到该扫的文件');
  assert.deepEqual(files.flatMap(f => chineseComments(f, read(f))), []);
  assert.deepEqual(files.filter(f => f.endsWith('.test.ts')).flatMap(f => noOpening(f, read(f))), []);
});

test('授权和数据的边界还在', () => {
  for (const [file, want] of [
    ['AGENTS.md', /2026-11-20 起不再与上游同步/],
    ['AGENTS.md', /外部事件只能带资料。Agent、目录、权限、交付仓库、审查命令由可信规则与项目 main 决定。/],
    ['AGENTS.md', /交付进程不能检出或运行 PR 的代码、测试、配置、hooks；只能把裸 Git 对象变成文字快照/],
    ['AGENTS.md', /会创建并删除指定私有测试仓库；只有用户明确要求运行时才执行/],
    ['AGENTS.md', /飞书用假 CLI；不能拿已在线的应用再开一个事件监听。通道不发真消息/],
    ['AGENTS.md', /要不要升级本机中台、什么时候升，单独问常浩/],
    ['AGENTS.md', /打不打、什么时候打由常浩定；发出去的 tag 不挪不删/],
    ['AGENTS.md', /证据放 `~\/Library\/Application Support\/agent-autoloop\/evidence\/`，不放 `\/tmp`；私人数据、真实配置和完整日志不进仓库/],
    ['AGENTS.md', /测试一律用临时 `AGENT_AUTOLOOP_HOME`/],
    ['AGENTS.md', /不用 --no-verify 绕过/],
    ['AGENTS.md', /不征集外部贡献；不同步上游，也不向上游提 PR/],
    ['docs/OPERATIONS.md', /设置只来自 main；分支自己的改动才审查；冲突解决保留；草稿检查不放行；提交或 main 变化不合并；自动合并确认关闭；丢失的合并响应读回；Ship 成功与健康版本一起验证；后续文档提交不掩盖未发布代码；已完成的交付不被后续发布倒退。/],
    ['docs/OPERATIONS.md', /升级前完整备份到证据目录，写好回滚步骤/],
  ]) assert.match(read(file), want, `${file} 少了一条边界`);
});

test('各项检查抓得到坏样本，好样本不误报', () => {
  const docs = { 'AGENTS.md': '# 标题\n\n## 怎么改\n', 'docs/OPERATIONS.md': '## 检查范围\n\n## 报告与验收（都照做）\n', 'docs/b.md': '## 版本与兼容\n\n### `a` 和 B：说明\n', 'scripts/a.sh': '' };
  const md = '[a](没有.md) [b](../AGENTS.md#怎么改) [c](../AGENTS.md#旧节) [d](b.md#版本与兼容) [e](b.md#a-和-b说明) [f](https://x.y/z.md#q) `scripts/a.sh:12` `scripts/没有.sh` `docs/b.md#版本与兼容` `docs/b.md#旧节` agent-kit `tests/x.mjs` digital-twin `docs/x.md` `plugins/<名字>/{a}.ts` `docs/history/` `~/x/docs/y.md`';
  assert.deepEqual(broken(linksIn('docs/a.md', md), p => docs[p] ?? null), ['AGENTS.md#旧节', 'docs/没有.md']);
  assert.deepEqual(broken(pathsIn(md), p => docs[p] ?? null), ['docs/b.md#旧节', 'scripts/没有.sh']);

  const named = 'AGENTS.md「怎么改」「旧一」、AGENTS「旧二」、[AGENTS.md](../AGENTS.md)「旧三」、see AGENTS.md「旧四」、AGENTS.md 的「旧五」、docs/OPERATIONS.md「检查范围」「报告与验收」「报告」、[OPERATIONS](docs/OPERATIONS.md)「旧六」；agent-kit AGENTS.md「别家」、agent-kit `AGENTS.md`「别家」、~/x/AGENTS.md「别处」';
  assert.deepEqual(danglingSections(named, p => docs[p]), ['AGENTS「旧一」', 'AGENTS「旧二」', 'AGENTS「旧三」', 'AGENTS「旧四」', 'AGENTS「旧五」', 'OPERATIONS「报告」', 'OPERATIONS「旧六」']);

  const ts = '// 每天跑一次 job\n// Runs daily (每天 18:00) unless paused\n// "已停止" → "已恢复"\nconst a = "// 不是注释";\nconst b = 1; // 默认值\n/*\n 整块说明\n*/\nconst c = `\n* 模板里的列表\n`;';
  assert.deepEqual(chineseComments('a.ts', ts), [1, 5, 7].map(n => `a.ts:${n} 代码注释用英文`));
  assert.deepEqual(chineseComments('a.sh', '#!/bin/sh\n# 先装依赖\necho "$#" # Installs the 中台\nnpm ci # 装'), [2, 4].map(n => `a.sh:${n} 代码注释用英文`));
  assert.deepEqual([...noOpening('a.test.ts', '// Failure: x\nimport a;'), ...noOpening('b.test.ts', 'import a;\n// late')], ['b.test.ts:1 测试文件开头先写它防的失败方式（一段行注释）']);
});
