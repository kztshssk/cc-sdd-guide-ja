// サンプルファイル（.md / .json）を、ブラウザで読みやすい HTML に変換して html/ に書き出す。
// 使い方: node docs/examples/build-html.mjs （依存パッケージなし。Markdown の描画はブラウザ側で marked を使う）
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join, relative, posix } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(fileURLToPath(import.meta.url));
const OUT = join(ROOT, 'html');

// [元ファイル, 作るコマンド, 見どころ]
const PAGES = [
  ['README.md', null, 'サンプル全体の舞台設定と、ファイルの一覧です。'],
  ['.kiro/steering/product.md', '/kiro-steering', '何のためのアプリか。機能の全リストではなく目的を書く。'],
  ['.kiro/steering/tech.md', '/kiro-steering', '技術スタックと「メールは MailService 経由」などの決めごと。'],
  ['.kiro/steering/structure.md', '/kiro-steering', 'ディレクトリの分け方と命名のパターン。'],
  ['.kiro/steering/roadmap.md', '/kiro-discovery（パス D）', '2 つ目の依頼を 2 つの spec に分けた全体計画。「Specs (dependency order)」が依存順の一覧。'],
  ['.kiro/specs/password-reset/brief.md', '/kiro-discovery', '誰が何に困っているか、範囲（In / Out）、境界の候補。'],
  ['.kiro/specs/password-reset/spec.json', '/kiro-spec-init（以降のコマンドが更新）', '実装途中の状態。phase は tasks-generated、approvals はすべて true、ready_for_implementation は false のまま。'],
  ['.kiro/specs/password-reset/requirements.md', '/kiro-spec-requirements', 'EARS 形式の受け入れ基準。番号 1.1〜2.4 が要件 ID。'],
  ['.kiro/specs/password-reset/research.md', '/kiro-validate-gap、/kiro-spec-design', '既存コードとのギャップ分析と、設計判断の理由。'],
  ['.kiro/specs/password-reset/design.md', '/kiro-spec-design', 'Boundary Commitments、File Structure Plan、要件 ID との対応表、TokenService。'],
  ['.kiro/specs/password-reset/tasks.md', '/kiro-spec-tasks（/kiro-impl が [x] を付ける）', '_Requirements:_・_Boundary:_・(P) の付き方、完了済みの [x]、末尾の Implementation Notes。'],
  ['.kiro/specs/two-factor-auth/brief.md', '/kiro-discovery（パス D）', 'Out of Boundary で、隣の spec login-history との分担を明記している。'],
  ['.kiro/specs/login-history/brief.md', '/kiro-discovery（パス D）', '上流（Upstream）に two-factor-auth を挙げている。']
];

const outPath = src => src === 'README.md' ? 'index.html' : src.replace(/^\.kiro\//, 'kiro/').replace(/\.(md|json)$/, '.html');
const sources = new Set(PAGES.map(p => p[0]));
// html/ の中の from ディレクトリから、html/ 直下を基準にした to への相対パス
const rel = (from, to) => (from === "." ? "" : "../".repeat(from.split("/").length)) + to;

function rewriteLinks(md, src) {
  const from = posix.dirname(outPath(src));
  return md.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, text, target) => {
    if (/^https?:/.test(target)) return m;
    const [path, hash = ''] = target.split('#');
    const resolved = posix.normalize(posix.join(posix.dirname(src), path));
    if (sources.has(resolved)) return `[${text}](${rel(from, outPath(resolved))}${hash ? '#' + hash : ''})`;
    if (resolved === '../workflow.md') return `[${text}](${rel(from, '../../workflow.html')})`;
    return text; // サンプル以外（テンプレート本体など）へのリンクは、HTML 版では文字だけ残す
  });
}

const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function page(src, command, note) {
  const out = outPath(src);
  const up = rel(posix.dirname(out), 'index.html');
  let md = readFileSync(join(ROOT, src), 'utf8').replace(/\r\n/g, '\n');
  if (src.endsWith('.json')) md = '```json\n' + md.trimEnd() + '\n```\n';
  md = rewriteLinks(md, src);
  const real = src === 'README.md' ? 'docs/examples/README.md' : src;
  const title = src === 'README.md' ? 'cc-sdd サンプル一覧' : posix.basename(src) + '（サンプル）';
  return `<!doctype html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<style>
:root { --bg: #fbfaf7; --surface: #ffffff; --text: #1f2328; --muted: #5d636b; --line: #e3e0d8; --sunken: #f2f0ea; --accent: #1f6f5c; --accent-soft: #e3f1ec; }
@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) { --bg: #16181b; --surface: #1d2024; --text: #e6e6e3; --muted: #a2a7ad; --line: #30343a; --sunken: #25292e; --accent: #6cc4a8; --accent-soft: #1f3a32; } }
:root[data-theme="dark"] { --bg: #16181b; --surface: #1d2024; --text: #e6e6e3; --muted: #a2a7ad; --line: #30343a; --sunken: #25292e; --accent: #6cc4a8; --accent-soft: #1f3a32; }
* { box-sizing: border-box; }
body { margin: 0; background: var(--bg); color: var(--text); font: 15px/1.75 system-ui, -apple-system, "Segoe UI", "Hiragino Sans", "Yu Gothic UI", sans-serif; }
.wrap { max-width: 860px; margin: 0 auto; padding: 24px 16px 64px; }
.top { border-bottom: 1px solid var(--line); padding-bottom: 16px; margin-bottom: 8px; }
.top nav { font-size: 13px; margin-bottom: 10px; }
.eyebrow { font-size: 12px; color: var(--muted); letter-spacing: .06em; }
.path { font: 600 18px/1.4 ui-monospace, "Cascadia Code", Consolas, monospace; margin: 4px 0 8px; overflow-wrap: anywhere; }
.meta { display: grid; gap: 4px; font-size: 13.5px; color: var(--muted); }
.meta b { color: var(--text); font-weight: 600; }
.note { background: var(--accent-soft); border-radius: 8px; padding: 8px 12px; font-size: 13px; margin-top: 10px; }
a { color: var(--accent); }
h1, h2, h3, h4 { line-height: 1.4; margin: 1.6em 0 .5em; }
h1 { font-size: 24px; } h2 { font-size: 20px; border-bottom: 1px solid var(--line); padding-bottom: 4px; } h3 { font-size: 17px; } h4 { font-size: 15px; }
code { font-family: ui-monospace, "Cascadia Code", Consolas, monospace; font-size: .9em; background: var(--sunken); padding: 1px 5px; border-radius: 4px; }
pre { background: var(--sunken); border-radius: 8px; padding: 12px 14px; overflow-x: auto; line-height: 1.55; }
pre code { background: none; padding: 0; font-size: 13px; }
pre.mermaid { background: var(--surface); border: 1px solid var(--line); text-align: center; }
table { border-collapse: collapse; display: block; overflow-x: auto; max-width: 100%; font-size: 14px; }
th, td { border: 1px solid var(--line); padding: 6px 10px; text-align: left; vertical-align: top; }
th { background: var(--sunken); }
blockquote { margin: 1em 0; padding: 4px 14px; border-left: 4px solid var(--line); color: var(--muted); }
li > input[type="checkbox"] { margin-right: 6px; }
hr { border: 0; border-top: 1px solid var(--line); }
</style>
</head>
<body>
<div class="wrap">
  <header class="top">
    ${src === 'README.md' ? '' : `<nav><a href="${up}">← サンプル一覧</a></nav>`}
    <div class="eyebrow">cc-sdd v3.1.0 · 生成ファイルのサンプル</div>
    <div class="path">${esc(real)}</div>
    <div class="meta">
      ${command ? `<div><b>作るコマンド</b>：${esc(command)}</div>` : ''}
      <div><b>見どころ</b>：${esc(note)}</div>
    </div>
    ${src === 'README.md' ? '' : '<div class="note">これは cc-sdd が生成するファイルのサンプルを、読みやすく表示したものです。実際のプロジェクトでは、上のパスに同じ内容の Markdown ファイルとして置かれます。</div>'}
  </header>
  <main id="content"><pre>${esc(md)}</pre></main>
</div>
<script>
const SRC = ${JSON.stringify(md).replace(/</g, '\\u003c')};
</script>
<script src="https://cdnjs.cloudflare.com/ajax/libs/marked/12.0.2/marked.min.js"></script>
<script>
// 読み込みに失敗したときは、上の <pre> に元の Markdown がそのまま表示される
if (window.marked) {
  const escapeHtml = s => s.replace(/[&<>]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));
  marked.use({ renderer: { code(code, lang) { return lang === "mermaid" ? '<pre class="mermaid">' + escapeHtml(code) + "</pre>" : false; } } });
  document.getElementById("content").innerHTML = marked.parse(SRC);
  if (document.querySelector("pre.mermaid")) {
    const s = document.createElement("script");
    s.src = "https://cdnjs.cloudflare.com/ajax/libs/mermaid/10.9.1/mermaid.min.js";
    s.onload = () => {
      const t = document.documentElement.dataset.theme;
      const dark = t === "dark" || (t !== "light" && matchMedia("(prefers-color-scheme: dark)").matches);
      mermaid.initialize({ startOnLoad: false, theme: dark ? "dark" : "default" });
      mermaid.run({ querySelector: "pre.mermaid" });
    };
    document.head.appendChild(s);
  }
}
</script>
</body>
</html>
`;
}

for (const [src, command, note] of PAGES) {
  const dest = join(OUT, outPath(src));
  mkdirSync(dirname(dest), { recursive: true });
  writeFileSync(dest, page(src, command, note));
  console.log(relative(ROOT, dest));
}
