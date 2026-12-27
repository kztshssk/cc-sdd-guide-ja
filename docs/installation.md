# cc-sdd インストールガイド

cc-sdd は、AI コーディングエージェント（Claude Code / Codex / Cursor など）に **Kiro 方式の仕様駆動開発（Spec-Driven Development）** のワークフローを導入する npm パッケージです。
スキル、仕様書テンプレート、プロジェクトメモリ（`CLAUDE.md`）をプロジェクトにコピーするだけで、グローバルな常駐プロセスや依存パッケージは追加されません。

- リポジトリ: <https://github.com/gotalab/cc-sdd>
- このプロジェクトで使用したバージョン: **v3.1.0**（2026-12-27 時点の `@latest`）

---

## 1. 前提条件

| 項目 | 必要なもの | このプロジェクトでの確認値 |
|---|---|---|
| Node.js / npm | `npx` が使えること | Node v26.13.0 / npm 11.20.0 |
| git | 必須ではないが推奨（生成物の差分確認・ロールバック用） | git 2.56.0 |
| OS | macOS / Linux / Windows（自動判定） | Windows 11 |

---

## 2. このプロジェクトで実施した手順

`E:\cc-sdd-analyze`（空ディレクトリ）に対して、以下を順に実行しました。

### 2.1 git リポジトリの初期化

```bash
git init
```

生成されるファイルを差分で追跡し、問題があればすぐ戻せるようにするためです。

### 2.2 dry-run で生成内容を確認

```bash
npx cc-sdd@latest --claude-skills --lang ja --dry-run
```

`--dry-run` は「予行演習」モードです。何が作られるかを表示するだけで、ディスクには何も書き込みません。出力は次のとおりでした。

```
Installed:
  Skills  33 file(s) → .claude/skills/  new
  Project Memory document  1 file(s) → CLAUDE.md  new
  Settings templates and rules  16 file(s) → .kiro/settings/  new

- [templateDir] skills: templates/agents/claude-code-skills/skills -> .claude/skills
- [templateFile] doc_main: templates/agents/claude-code-skills/docs/CLAUDE.md -> ./CLAUDE.md
- [templateDir] settings_templates: templates/shared/settings/templates -> .kiro/settings/templates
```

### 2.3 本番インストール

```bash
npx cc-sdd@latest --claude-skills --lang ja
```

結果は `50/50 files written` でした。完了時には次のメッセージも表示されます。

- 推奨モデル: 計画・レビューは Claude Opus 4.6 以降、実装は Claude Sonnet 4.6 以降
- 始め方: `/kiro-discovery <idea>` → `/kiro-spec-init <what-to-build>` など

> **非対話環境での注意**
> Claude Code の Bash/PowerShell ツールのように、TTY（キーボードから対話的に入力できる端末）がない環境で実行すると、上書きポリシーは自動的に `skip`（既存ファイルを残す）になります。今回は空ディレクトリだったため影響はありませんでした。既存ファイルを置き換えたい場合は `--yes` または `--overwrite=force` を付けます。

### 2.4 コミット

```bash
git add -A
git commit -m "Install cc-sdd v3.1.0 (Claude Code Skills, ja)"
```

Windows では `LF will be replaced by CRLF` という警告が出ますが、`core.autocrlf` による改行変換の通知なので動作には影響しません。

### 2.5 生成されたファイル構成

```
E:\cc-sdd-analyze
├── CLAUDE.md                      # プロジェクトメモリ（ワークフロー・ルールの要約）
├── .claude/
│   └── skills/                    # 17 スキル / 33 ファイル
│       ├── kiro-discovery/
│       ├── kiro-steering/  ...    # 詳細は docs/skills.md
└── .kiro/
    └── settings/
        └── templates/             # 16 ファイル
            ├── specs/             # spec.json / requirements / design / tasks / research
            ├── steering/          # product / tech / structure
            └── steering-custom/   # api-standards / testing / security など 7 種
```

`.kiro/steering/` と `.kiro/specs/` はまだ存在しません。`/kiro-steering` や `/kiro-spec-init` を実行したときに作られます。

### 2.6 使い始める

スキルは **Claude Code の起動時に読み込まれる** ため、インストール後はこのディレクトリで Claude Code を開き直してください。

```text
/kiro-discovery <アイデア>        # 何を作るか固まっていない場合の入口
/kiro-spec-init <作りたいもの>     # 作るものが決まっている場合
```

---

## 3. CLI オプション一覧

`npx cc-sdd@latest --help`（v3.1.0）の内容を整理したものです。

### 3.1 エージェント選択

Skills モードが推奨です。従来の「コマンド」「サブエージェント」形式（legacy モード）は非推奨になりました。

| エージェント | Skills モード（推奨） | 安定度 | Legacy モード |
|---|---|---|---|
| Claude Code | `--claude-skills`（**デフォルト**） | Stable | `--claude` / `--claude-agent`（非推奨） |
| Codex | `--codex-skills` | Stable | `--codex`（ブロック済み） |
| Cursor IDE | `--cursor-skills` | Beta | `--cursor`（非推奨） |
| GitHub Copilot | `--copilot-skills` | Beta | `--copilot`（非推奨） |
| Devin Local / CLI | `--devin` / `--devin-skills` | Beta | — |
| Windsurf / Cascade | `--windsurf-skills`（非推奨、`--devin` へ移行） | Deprecated | `--windsurf`（非推奨） |
| OpenCode | `--opencode-skills` | Beta | `--opencode` / `--opencode-agent`（非推奨） |
| Gemini CLI | `--gemini-skills` | Beta | `--gemini`（非推奨） |
| Antigravity | `--antigravity` | Beta | — |
| Qwen Code | — | — | `--qwen` |

`--agent <名前>` という形式でも指定できます（例: `--agent claude-code-skills`）。
複数のエージェントで使う場合は、エージェントごとにコマンドを実行します。

### 3.2 その他のオプション

| オプション | 説明 | デフォルト |
|---|---|---|
| `--lang <code>` | 生成される文書・応答の言語。`ja, en, zh-TW, zh, es, pt, de, fr, ru, it, ko, ar, el, vi` | （`--help` に記載なし） |
| `--kiro-dir <path>` | 仕様・steering のルートディレクトリ（例: `--kiro-dir docs`） | `.kiro` |
| `--overwrite <prompt\|skip\|force>` | 既存ファイルとぶつかったときの扱い。`prompt`=1 件ずつ確認、`skip`=上書きしない、`force`=常に上書き | `prompt`（非 TTY では `skip`） |
| `--yes`, `-y` | プロンプトを省略する（`prompt` を `force` 扱いにする） | — |
| `--backup[=<dir>]` | 上書き前にバックアップを作る。保存先ディレクトリも指定可 | 無効 |
| `--dry-run` | 実行計画だけを表示し、書き込みはしない | — |
| `--profile <full\|minimal>` | テンプレートの量（フル／最小構成） | `full` |
| `--os <auto\|mac\|windows\|linux>` | 対象 OS。通常は `auto` で十分（古い自動化スクリプト向け） | `auto` |
| `--manifest <path>` | 計画に使うマニフェスト JSON を指定（上級者向け） | — |
| `-v`, `--version` / `-h`, `--help` | バージョン／ヘルプを表示 | — |

### 3.3 よく使う組み合わせ

```bash
# 変更内容を確認してから（バックアップ付き）
npx cc-sdd@latest --lang ja --dry-run --backup

# 仕様の置き場所を docs/ にする
npx cc-sdd@latest --lang ja --kiro-dir docs

# Codex 用にも追加で入れる
npx cc-sdd@latest --codex-skills --lang ja
```

---

## 4. アップデート・再インストール

同じコマンドを `@latest` で再実行すれば最新版に更新されます。

```bash
# 何が変わるかを確認
npx cc-sdd@latest --claude-skills --lang ja --dry-run

# バックアップを取りつつ上書き更新
npx cc-sdd@latest --claude-skills --lang ja --overwrite=force --backup
```

注意点:

- **テンプレートを自分で編集している場合**、`--overwrite=force` を付けると上書きされてしまいます。`--backup` を併用するか、git で差分を確認してから取り込んでください。
- テンプレートのカスタマイズが反映されないなど、初期状態に戻したいときも `--overwrite=force` を使います（公式カスタマイズガイドより）。
- `.kiro/steering/` と `.kiro/specs/` はインストーラの管理外なので、更新しても変更されません。
- 古い legacy モード（`--claude` / `--claude-agent` など）から移行する場合は、`--claude-skills` で入れ直します。

---

## 5. アンインストール

専用のアンインストールコマンドはありません。インストーラが作ったファイルを削除してください。

```bash
rm -rf .claude/skills/kiro-* .kiro/settings CLAUDE.md
```

`.kiro/steering/` と `.kiro/specs/` には自分で作った仕様が入っているので、必要に応じて残してください。
