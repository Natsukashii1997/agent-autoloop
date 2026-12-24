import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';

// AGENTS.md keeps only what no check can tell (#30); how the work is done moved to docs/OPERATIONS.md word for word. Failure cases:
// what the move left behind breaks: a heading looked up from outside is gone, the delivery plugin can't cut its review points
// out of AGENTS.md, a sentence that limits what an agent may do or touch is lost in the next trim;
// what a check took over isn't checked: comments in English, a test file that opens with the failure it prevents.
// CI runs this before npm ci, so it uses nothing but Node. The size limit is checkRules.budgets in scripts/hooks.json.
// The files and sections that documents point at are checked by the rule all our repositories share: docrefs in agent-kit (#32).
const read = file => readFileSync(file, 'utf8');
const listed = (...patterns) => execFileSync('git', ['ls-files', '-z', ...patterns], { encoding: 'utf8' }).split('\0').filter(f => f && existsSync(f));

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

test('仓库外按标题找的小节还在', () => {
  // The matt-flow skill and the one that installs it look for this heading from outside the repository
  assert.match(read('AGENTS.md'), /^## Agent skills$/m, '仓库外引用的「Agent skills」不在了');
});

test('交付插件抠得到审查要点', () => {
  const POINTS = /^## 审查要点\r?\n([\s\S]*?)(?=^## |$(?![\s\S]))/m;
  assert.ok(read('plugins/delivery/review.ts').includes(String(POINTS)), 'plugins/delivery/review.ts 换了抠法，这里跟着改');
  const points = read('AGENTS.md').match(POINTS)?.[1] ?? '';
  for (const want of [/只给它代码，不给作者的结论/, /审查报的问题只修必须修的/, /这些算出错：/, /没有密钥、拿错种类的密钥也能进门/, /事件里别人写的文字进了提示词/, /内核里出现了对外请求、产品名字或界面/]) assert.match(points, want);
});

test('代码注释用英文，测试文件开头写了它防的失败方式', () => {
  // Written in Chinese on purpose: examples/ is for people to copy; the hooks and the handoff check come from the skeleton our repositories share.
  // This file holds bad samples
  const files = listed('*.ts', '*.js', '*.mjs', '*.sh', '*.ps1', '*.yml').filter(f => !/^(examples\/|scripts\/hooks\/|tests\/(handoff-format|agents-doc)\.test\.mjs$)/.test(f));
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
  const ts = '// 每天跑一次 job\n// Runs daily (每天 18:00) unless paused\n// "已停止" → "已恢复"\nconst a = "// 不是注释";\nconst b = 1; // 默认值\n/*\n 整块说明\n*/\nconst c = `\n* 模板里的列表\n`;';
  assert.deepEqual(chineseComments('a.ts', ts), [1, 5, 7].map(n => `a.ts:${n} 代码注释用英文`));
  assert.deepEqual(chineseComments('a.sh', '#!/bin/sh\n# 先装依赖\necho "$#" # Installs the 中台\nnpm ci # 装'), [2, 4].map(n => `a.sh:${n} 代码注释用英文`));
  assert.deepEqual([...noOpening('a.test.ts', '// Failure: x\nimport a;'), ...noOpening('b.test.ts', 'import a;\n// late')], ['b.test.ts:1 测试文件开头先写它防的失败方式（一段行注释）']);
});
