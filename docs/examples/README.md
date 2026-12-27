# cc-sdd 生成ファイルのサンプル

ここにあるファイルは、cc-sdd が生成するファイルの **サンプル** です。架空の Web アプリに「パスワード再設定機能」を追加する場合を例に、各コマンドを実行するとどんなファイルができるかを示しています。ファイルの構成と書式は、cc-sdd v3.1.0 のテンプレートとスキルの規則に沿っています。

- 説明: [workflow.md](../workflow.md)（5 章がこのサンプルの流れに対応します）、[skills.md](../skills.md)
- テンプレート本体: インストール後の `.kiro/settings/templates/`（[cc-sdd リポジトリ v3.1.0 にある元のファイル](https://github.com/gotalab/cc-sdd/tree/v3.1.0/tools/cc-sdd/templates/shared/settings/templates)）

> このディレクトリは本物の `.kiro/` と同じ構成にしてありますが、`docs/examples/` の下にあるので cc-sdd のコマンドからは参照されません。

## 舞台設定

- **アプリ**: 小規模チーム向けのタスク管理 Web アプリ「TaskBoard」（Next.js 15 / TypeScript / PostgreSQL）
- **1 つ目の依頼**: 「パスワードを忘れたユーザーが自分で再設定できるようにしたい」→ `/kiro-discovery` がパス C（spec 1 つ）と判定 → spec `password-reset`
- **2 つ目の依頼**（password-reset の完成後）: 「2 段階認証とログイン履歴も追加したい」→ パス D（複数の spec に分ける）と判定 → `roadmap.md` と 2 つの `brief.md`

## ファイル一覧

### steering（プロジェクト全体で 1 セット）

| ファイル | 作るコマンド | 見どころ |
|---|---|---|
| [product.md](.kiro/steering/product.md) | `/kiro-steering` | 何のためのアプリか。機能の全リストではなく目的を書く |
| [tech.md](.kiro/steering/tech.md) | `/kiro-steering` | 技術スタックと「メールは MailService 経由」などの決めごと |
| [structure.md](.kiro/steering/structure.md) | `/kiro-steering` | ディレクトリの分け方と命名のパターン |
| [roadmap.md](.kiro/steering/roadmap.md) | `/kiro-discovery`（パス D） | 2 つ目の依頼を 2 つの spec に分けた全体計画。`## Specs (dependency order)` が依存順の一覧 |

### spec `password-reset`（実装の途中の状態）

タスクを承認して `/kiro-impl` を実行し、タスク 1.1 と 2.1 まで終わった時点のファイルです。

| ファイル | 作るコマンド | 見どころ |
|---|---|---|
| [brief.md](.kiro/specs/password-reset/brief.md) | `/kiro-discovery` | 誰が何に困っているか、範囲（In / Out）、境界の候補 |
| [spec.json](.kiro/specs/password-reset/spec.json) | `/kiro-spec-init`（以降のコマンドが更新） | `phase` は `tasks-generated`、`approvals` はすべて `true`。`ready_for_implementation` は `false` のまま |
| [requirements.md](.kiro/specs/password-reset/requirements.md) | `/kiro-spec-requirements` | EARS 形式の受け入れ基準。番号 1.1〜2.4 が要件 ID |
| [research.md](.kiro/specs/password-reset/research.md) | `/kiro-validate-gap`、`/kiro-spec-design` | 既存コードとのギャップ分析と、設計判断の理由 |
| [design.md](.kiro/specs/password-reset/design.md) | `/kiro-spec-design` | `Boundary Commitments`、`File Structure Plan`、要件 ID との対応表、`TokenService` |
| [tasks.md](.kiro/specs/password-reset/tasks.md) | `/kiro-spec-tasks`（`/kiro-impl` が `[x]` を付ける） | `_Requirements:_`・`_Boundary:_`・`(P)` の付き方、完了済みの `[x]`、末尾の `Implementation Notes` |

### spec `two-factor-auth` と `login-history`（discovery の直後の状態）

`roadmap.md` を作ったときに、spec ごとに `brief.md` だけが作られた状態です。`spec.json` などは、`/kiro-spec-init` を実行するまでできません。

| ファイル | 作るコマンド | 見どころ |
|---|---|---|
| [two-factor-auth/brief.md](.kiro/specs/two-factor-auth/brief.md) | `/kiro-discovery`（パス D） | `Out of Boundary` で、隣の spec `login-history` との分担を明記している |
| [login-history/brief.md](.kiro/specs/login-history/brief.md) | `/kiro-discovery`（パス D） | 上流（Upstream）に `two-factor-auth` を挙げている |

## 見比べ方の例

1. [requirements.md](.kiro/specs/password-reset/requirements.md) の受け入れ基準 1.1 を読む
2. [design.md](.kiro/specs/password-reset/design.md) の `Requirements Traceability` で、1.1 を満たすコンポーネント（`TokenService`）を探す
3. [tasks.md](.kiro/specs/password-reset/tasks.md) で `_Requirements:_` に 1.1 を含むタスク（1.1、2.1、2.2）を探す

これが [workflow.md の 1.2「具体例でたどるつながり」](../workflow.md#12-具体例でたどるつながり) の図を、実際のファイルでたどる手順です。

## HTML 版について

`html/` には、このディレクトリのサンプルをブラウザで読みやすく表示した HTML 版があります（入口は `html/index.html`）。サンプルを書き換えたら、次のコマンドで HTML 版を作り直してください。

```bash
node docs/examples/build-html.mjs
```
