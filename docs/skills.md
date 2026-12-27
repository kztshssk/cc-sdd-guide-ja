# cc-sdd スキル解説

cc-sdd v3.1.0（`--claude-skills --lang ja`）でインストールされる 17 スキルと、関連するテンプレートや `CLAUDE.md` を解説します。
内容は `.claude/skills/kiro-*/` 配下の全 33 ファイルを読んで整理したものです。

- インストール方法: [installation.md](installation.md)
- 原典: インストール後の `.claude/skills/<スキル名>/SKILL.md`。各スキルの表の「原典」行から、cc-sdd リポジトリ（v3.1.0）にある元のファイルにリンクしています
- 生成ファイルのサンプル: [examples/](examples/README.md)

---

## 1. 全体像

### 1.1 基本の考え方

cc-sdd は、**requirements（要件）→ design（設計）→ tasks（タスク）** の 3 つのフェーズで仕様を書き、フェーズごとに人間の承認を挟んでから実装に進むワークフローです。「フェーズ」はこの 3 段階を指し、実装はフェーズに含めません。コマンドや `spec.json` の `phase` との対応は [workflow.md の 0 章](workflow.md#0-はじめに3-つだけ覚えておくこと) にまとめています。

| 概念 | 置き場所 | 役割 |
|---|---|---|
| **steering** | `.kiro/steering/*.md`（[例](examples/.kiro/steering/)） | プロジェクト全体の「記憶」。目的・技術スタック・構成ルールなど、すべての仕様が参照する前提知識 |
| **spec** | `.kiro/specs/<機能名>/`（[例](examples/.kiro/specs/password-reset/)） | 機能 1 つ分の仕様一式。`spec.json`（状態）、`brief.md`、`requirements.md`、`design.md`、`research.md`、`tasks.md` |
| **roadmap** | `.kiro/steering/roadmap.md`（[例](examples/.kiro/steering/roadmap.md)） | 複数 spec に分割する場合の全体計画と依存順序 |

### 1.2 ワークフロー図

ワークフロー全体の図（概念モデル、メインループ、コマンドごとの入出力、`kiro-impl` の内部ループ、`spec.json` の状態遷移）は **[workflow.md](workflow.md)** にまとめています。用語の意味は [workflow.md の用語集](workflow.md#13-用語集) を参照してください。

### 1.3 スキル一覧

| 分類 | スキル | 一言で | 引数 |
|---|---|---|---|
| 入口 | [kiro-discovery](#kiro-discovery) | 依頼を分析して進め方（パス）を決める | `<idea-or-request>` |
| steering | [kiro-steering](#kiro-steering) | product/tech/structure を生成・同期 | なし |
| | [kiro-steering-custom](#kiro-steering-custom) | 領域別（API・テストなど）の steering を作る | なし |
| 仕様作成 | [kiro-spec-init](#kiro-spec-init) | spec のディレクトリと `spec.json` を作る | `<project-description>` |
| | [kiro-spec-requirements](#kiro-spec-requirements) | EARS 形式の要件を生成 | `<機能名>` |
| | [kiro-spec-design](#kiro-spec-design) | 技術設計を生成 | `<機能名> [-y]` |
| | [kiro-spec-tasks](#kiro-spec-tasks) | 実装タスクに分解 | `<機能名> [-y] [--sequential]` |
| 一括作成 | [kiro-spec-quick](#kiro-spec-quick) | init〜tasks を連続実行 | `<description> [--auto]` |
| | [kiro-spec-batch](#kiro-spec-batch) | roadmap の全 spec を並列作成 | なし |
| 検証（任意） | [kiro-validate-gap](#kiro-validate-gap) | 要件と既存コードのギャップを分析 | `<機能名>` |
| | [kiro-validate-design](#kiro-validate-design) | 設計を対話レビューし GO/NO-GO を判定 | `<機能名>` |
| 実装 | [kiro-impl](#kiro-impl) | TDD でタスクを実装 | `<機能名> [tasks] [--review ...]` |
| | [kiro-validate-impl](#kiro-validate-impl) | 機能全体の統合検証（GO/NO-GO） | `<機能名> [tasks]` |
| 内部プロトコル | [kiro-review](#kiro-review) | タスク単位の厳格なコードレビュー | `<task-id>` |
| | [kiro-debug](#kiro-debug) | 根本原因を先に特定するデバッグ | `<failure-summary>` |
| | [kiro-verify-completion](#kiro-verify-completion) | 「完了した」と言う前に新しい証拠で確認 | `<claim-type> <claim>` |
| 状況確認 | [kiro-spec-status](#kiro-spec-status) | spec の進捗とブロッカーを表示 | `<機能名>` |

### 1.4 スキル全体に共通する設計

各 SKILL.md を読むと、次の考え方が共通して使われています。

- **Boundary（責務境界）を全フェーズで受け渡す**
  discovery で `Boundary Candidates` → requirements で含める／含めない範囲 → design で `Boundary Commitments` → tasks で `_Boundary:_` → review/validate で `Boundary Violations` を検出、という流れで、同じ概念が最後まで引き継がれます。
- **レビューゲート付きの生成**
  requirements・design・tasks はどれも「下書き → レビューゲート → 必要なら修正（最大 2 回）→ 書き込み」の順に進みます。仕様に本当の欠落が見つかった場合は、ごまかして書かずに前のフェーズへ戻します。
- **サブエージェントでの調査**
  コードベースの探索や Web 調査はサブエージェントに任せ、要約だけをメインのコンテキストに戻します。
- **ファイルを正とする**
  会話はセッションが終わると消えるため、分析結果は必ず `brief.md`・`research.md` などのファイルに書き出します。
- **数値 ID の徹底**
  要件 ID は `1.1`、`2.3` のような数値だけを使い、`REQ-*` のような別名は作りません。設計・タスク・レビューはすべてこの数値 ID で要件をたどります。
- **出力言語**
  すべての生成物は `spec.json` の `language`（今回は `ja`）で書かれます。インストール時に `--lang ja` を付けたので、テンプレートの `language` 欄は最初から `ja` になっています。
- **ユーザー専用のスキル**
  `kiro-discovery` と `kiro-impl` には `disable-model-invocation: true` が設定されています。そのため Claude が自分の判断で起動することはなく、ユーザーが `/kiro-discovery` や `/kiro-impl` と入力したときだけ動きます。

---

## 2. 入口と steering

<a id="kiro-discovery"></a>
### kiro-discovery

| 項目 | 内容 |
|---|---|
| 原典 | [`.claude/skills/kiro-discovery/SKILL.md`](https://github.com/gotalab/cc-sdd/blob/v3.1.0/tools/cc-sdd/templates/agents/claude-code-skills/skills/kiro-discovery/SKILL.md) |
| 目的 | 新しい作業の入口。依頼を分析し、最適な進め方（パス）を決めて、アイデアを対話で具体化する |
| 使う場面 | 何を spec にすべきか決まっていないとき、依頼が大きく分割が必要そうなとき |
| 引数 | `<idea-or-request>` |
| 使えるツール | Read, Write, Glob, Grep, Agent, WebSearch, WebFetch, AskUserQuestion |
| 出力 | `.kiro/specs/<機能名>/brief.md`、（複数 spec の場合）`.kiro/steering/roadmap.md` |

**処理の流れ**

1. **軽量スキャン**: `spec.json` の一覧、steering の有無、`roadmap.md`、ルート直下のファイル構成だけを見る（中身はまだ読まない）
2. **パスの判定**

   | パス | 条件 | 次のアクション |
   |---|---|---|
   | A | 既存 spec の範囲内で収まる | `/kiro-spec-requirements <既存feature>` |
   | B | バグ修正や設定変更など、spec が不要 | 直接実装を推奨 |
   | C | 新しい機能で、spec 1 つに収まる | `/kiro-spec-init`（急ぐなら `/kiro-spec-quick`） |
   | D | 複数の領域にまたがる、またはタスクが 20 個以上になる | `/kiro-spec-batch` |
   | E | 既存 spec の拡張・新規 spec・直接実装が混在する | 新規 spec の数に応じて init か batch |

3. **深い読み込み**（C/D/E のみ）: `product.md` と `tech.md` を読み、コード探索はサブエージェントに任せる（メインに読み込むのは約 500 行まで）
4. **アイデアの具体化**: 「誰が困っているか → 望む結果 → 境界の候補 → 範囲外 → 既存か新規か → 上流と下流 → 制約」の順に **1 問ずつ** 質問する
5. **アプローチの提案**: 2〜3 案を長所・短所・規模つきで示し、1 つを推奨する。選ばれたら、サブエージェントで実現可能性（保守状況・ライセンス・既知の致命的問題）を確認する
6. **方針の確定**: D/E では依存順序つきの分解案を示す
7. **ファイルへの書き出し**（必須）: `brief.md`（Problem / Current State / Desired Outcome / Approach / Scope / Boundary Candidates / Out of Boundary / Upstream・Downstream / Existing Spec Touchpoints / Constraints）と `roadmap.md`
8. 次に実行するコマンドを提案して **止まる**（後続のフェーズは自動では実行しない）

`roadmap.md` がすでにあれば「再入（re-entry）」として扱い、次の spec の `brief.md` だけを作ります。

---

<a id="kiro-steering"></a>
### kiro-steering

| 項目 | 内容 |
|---|---|
| 原典 | [`.claude/skills/kiro-steering/SKILL.md`](https://github.com/gotalab/cc-sdd/blob/v3.1.0/tools/cc-sdd/templates/agents/claude-code-skills/skills/kiro-steering/SKILL.md) |
| 目的 | `.kiro/steering/` をプロジェクトの永続的な記憶として作成・維持する |
| 使う場面 | 最初のセットアップ時（特に既存プロジェクト）、コードが変わって steering が古くなったとき |
| 引数 | なし |
| 使えるツール | Read, Write, Edit, Glob, Grep, Bash |
| 補助ファイル | `rules/steering-principles.md` |
| 出力 | `.kiro/steering/product.md`、`tech.md`、`structure.md` |

**2 つのモード**

- **Bootstrap**（コアファイルがないとき）: テンプレートを読み込み、製品（README など）・技術（設定ファイルや依存関係）・構造（ディレクトリや命名）の 3 方向を並行して調べ、**パターン** を抜き出して 3 ファイルを作る
- **Sync**（コアファイルがそろっているとき）: 既存の steering とコードを比べてずれを検出する。steering にあってコードにないものは警告、コードに新しく出てきたパターンは更新候補として扱う。更新は **追記が基本** で、ユーザーが書いた部分は残す

**steering-principles.md の要点**

- 黄金律: 「新しいコードが既存のパターンに従っているなら、steering を更新する必要はないはず」
- 書くもの: 構成のパターン、命名規則、import の方針、アーキテクチャ上の判断、技術標準
- 書かないもの: ファイルの完全な一覧、全コンポーネントの説明、全依存関係、`.claude/` などエージェント専用のディレクトリ、`.kiro/settings/` の詳細
- API キーやパスワードなどの秘密情報は絶対に書かない
- 1 ファイルの目安は 100〜200 行

---

<a id="kiro-steering-custom"></a>
### kiro-steering-custom

| 項目 | 内容 |
|---|---|
| 原典 | [`.claude/skills/kiro-steering-custom/SKILL.md`](https://github.com/gotalab/cc-sdd/blob/v3.1.0/tools/cc-sdd/templates/agents/claude-code-skills/skills/kiro-steering-custom/SKILL.md) |
| 目的 | product/tech/structure 以外の、特定領域についての steering を作る |
| 使う場面 | API 規約、テスト方針、セキュリティなどを明文化したいとき |
| 引数 | なし（実行後に領域を質問される） |
| 使えるツール | Read, Write, Edit, Glob, Grep, Bash |
| 補助ファイル | `rules/steering-principles.md`（kiro-steering と同じ内容） |
| 出力 | `.kiro/steering/<name>.md` |

処理の流れは「ユーザーに領域を聞く → テンプレートがあれば使う → コードからパターンを抽出 → 100〜200 行で作成」です。
用意されているテンプレートは `api-standards`、`testing`、`security`、`database`、`error-handling`、`authentication`、`deployment` の 7 種類です。テンプレートがない領域は一から作ります。作ったファイルはコアファイルと同じ重みで、すべてのスキルから参照されます。

---

## 3. 仕様作成（3 フェーズ）

<a id="kiro-spec-init"></a>
### kiro-spec-init

| 項目 | 内容 |
|---|---|
| 原典 | [`.claude/skills/kiro-spec-init/SKILL.md`](https://github.com/gotalab/cc-sdd/blob/v3.1.0/tools/cc-sdd/templates/agents/claude-code-skills/skills/kiro-spec-init/SKILL.md) |
| 目的 | 新しい spec の器（ディレクトリ、`spec.json`、`requirements.md` の雛形）を作る |
| 引数 | `<project-description>` |
| 使えるツール | Bash, Read, Write, Glob, AskUserQuestion |
| 使うテンプレート | `specs/init.json`、`specs/requirements-init.md` |
| 出力 | `.kiro/specs/<機能名>/spec.json`、`requirements.md` |

**処理の流れ**

1. `brief.md` があれば読み、内容を説明文として使う
2. 説明文に「誰が困っているか／現状／何を変えたいか」の 3 つがそろっていなければ、推測で埋めずに質問する
3. 説明文から kebab-case の機能名を作る。同じ名前がすでにあれば `-2` などを付ける。`brief.md` だけがあるディレクトリはそのまま使う
4. テンプレートの `{{FEATURE_NAME}}`、`{{TIMESTAMP}}`、`{{PROJECT_DESCRIPTION}}` を置き換えて書き出す

**要件・設計・タスクはここでは作りません。** 終わると次のコマンドとして `/kiro-spec-requirements <機能名>` を案内します。

---

<a id="kiro-spec-requirements"></a>
### kiro-spec-requirements

| 項目 | 内容 |
|---|---|
| 原典 | [`.claude/skills/kiro-spec-requirements/SKILL.md`](https://github.com/gotalab/cc-sdd/blob/v3.1.0/tools/cc-sdd/templates/agents/claude-code-skills/skills/kiro-spec-requirements/SKILL.md) |
| 目的 | プロジェクトの説明と steering をもとに、EARS 形式の要件を作る |
| 引数 | `<機能名>` |
| 使えるツール | Read, Write, Edit, Glob, Grep, Agent, WebSearch, WebFetch, AskUserQuestion |
| 補助ファイル | `rules/ears-format.md`、`rules/requirements-review-gate.md` |
| 使うテンプレート | `specs/requirements.md` |
| 出力 | `requirements.md`。`spec.json` は `phase: requirements-generated` になる |

**処理の流れ**: コンテキストを集める（既存コードがあればサブエージェントで探索、必要ならドメイン調査）→ 下書き → レビューゲート（最大 2 回修正）→ 書き込み

**要件に書くのは WHAT（何を）だけです。**

- 質問するのは、機能の範囲、ユーザーから見える振る舞い、業務ルールと境界ケース、ユーザーが体感する非機能要件
- 技術選定、アーキテクチャ、API や DB の設計は質問しない（設計フェーズで決める）
- 判断基準: 「技術名を出さずに受け入れ基準を書けるなら要件、技術の選択が必要なら設計」

**EARS 形式（ears-format.md）**

| パターン | 書式 |
|---|---|
| イベント駆動 | `When [event], the [system] shall [response]` |
| 状態駆動 | `While [precondition], the [system] shall ...` |
| 異常系 | `If [trigger], the [system] shall ...` |
| オプション機能 | `Where [feature is included], the [system] shall ...` |
| 常時 | `The [system] shall ...` |

`When` / `If` / `shall` などの **キーワードは英語のまま** にして、角かっこの中だけを日本語にします。

**レビューゲート（requirements-review-gate.md）**: 機械的に次の 3 点を確認したあと、範囲の網羅性・テストできるか・曖昧な言葉の具体化を判断します。

- 見出しに数値 ID があるか
- どの要件にも EARS 形式の受け入れ基準があるか
- DB 名やフレームワーク名などの技術用語が混ざっていないか

---

<a id="kiro-spec-design"></a>
### kiro-spec-design

| 項目 | 内容 |
|---|---|
| 原典 | [`.claude/skills/kiro-spec-design/SKILL.md`](https://github.com/gotalab/cc-sdd/blob/v3.1.0/tools/cc-sdd/templates/agents/claude-code-skills/skills/kiro-spec-design/SKILL.md) |
| 目的 | 要件（WHAT）を技術設計（HOW）に落とし込む |
| 引数 | `<機能名> [-y]`（`-y` を付けると要件を自動承認して進む） |
| 使えるツール | Read, Write, Edit, Grep, Glob, WebSearch, WebFetch, Agent |
| 補助ファイル | `rules/design-principles.md`、`design-discovery-full.md`、`design-discovery-light.md`、`design-synthesis.md`、`design-review-gate.md` |
| 使うテンプレート | `specs/design.md`、`specs/research.md` |
| 出力 | `design.md`、`research.md`。`spec.json` は `phase: design-generated` になる |

**処理の流れ**

1. **前提の確認**: 要件が承認済みでなければ止まる（`-y` なら自動で承認）
2. **調査（Discovery）**: 機能の種類によって深さを変える
   - 新機能や複雑な統合 → **Full**（`design-discovery-full.md`）: 要件の分析、既存実装、技術の調査、外部依存（API・バージョン・レート制限）、アーキテクチャパターンの比較、リスク評価
   - 既存機能の拡張 → **Light**（`design-discovery-light.md`）: 拡張ポイント、依存関係の互換性、新しいライブラリの確認。アーキテクチャの大きな変更やセキュリティに関わる場合は Full に切り替える
   - 単純な追加 → パターンを軽く確認するだけ
   - 結果は `research.md` に記録する
3. **統合（Synthesis、`design-synthesis.md`）**: 3 つの観点で調査結果を整理する
   - **一般化**: 複数の要件が同じ問題の変形なら、インターフェースだけを一般化する
   - **作るか採用するか**: 既存の標準やライブラリで足りるなら採用する
   - **簡素化**: 「念のため」のコンポーネントや不要な抽象化を削る
4. **設計の下書き**: **境界を最初に決める**（この spec が持つもの／持たないもの／許可する依存／再検証が必要になる条件）。**File Structure Plan**（具体的なファイルパスと責務）は必須
5. **レビューゲート（`design-review-gate.md`）**: すべての要件 ID が設計に出てくるか、境界の欄が空でないか、File Structure Plan に具体的なパスがあるか、どのファイルにも対応しないコンポーネントがないかを機械的に確認し、そのあと判断によるレビューをする
6. 書き込み

**design-principles.md の主なルール**

- Boundary First（責務の所有者は任意だが、境界は必須）
- 型安全は必須（TypeScript で `any` を使わない）
- 書くのは WHAT（契約・インターフェース）までで、アルゴリズムは書かない
- 依存の方向を明示する（例: Types → Config → Repository → Service → Runtime → UI）。違反はエラーとして扱う
- 図は装飾なしの Mermaid だけを使う。ラベルに `()`、`[]`、`/` を入れない
- 文体は断定形（「〜すべき」ではなく「〜する」）

---

<a id="kiro-spec-tasks"></a>
### kiro-spec-tasks

| 項目 | 内容 |
|---|---|
| 原典 | [`.claude/skills/kiro-spec-tasks/SKILL.md`](https://github.com/gotalab/cc-sdd/blob/v3.1.0/tools/cc-sdd/templates/agents/claude-code-skills/skills/kiro-spec-tasks/SKILL.md) |
| 目的 | 要件と設計から、実装できる単位のタスクリストを作る |
| 引数 | `<機能名> [-y] [--sequential]` |
| 使えるツール | Read, Write, Edit, Glob, Grep, Agent |
| 補助ファイル | `rules/tasks-generation.md`、`rules/tasks-parallel-analysis.md` |
| 使うテンプレート | `specs/tasks.md` |
| 出力 | `tasks.md`。`spec.json` は `phase: tasks-generated` になる |

**処理の流れ**: 承認を確認 → タスクの下書き → Task Plan Review Gate（最大 2 回修正）→ **タスクグラフの健全性レビュー**（可能なら新しいサブエージェントで独立に行う。判定は `PASS` / `NEEDS_FIXES` / `RETURN_TO_DESIGN`）→ 書き込み → ユーザーの承認

`-y` を付けても **レビューゲートは省略されません**（承認の手順が省けるだけです）。

**タスク生成ルール（tasks-generation.md）**

- 階層は 2 段まで（`1.` → `1.1`）。サブタスクは 1 つ 1〜3 時間
- 順序は Foundation → Core → Integration → Validation。並び順そのものが依存関係を表す
- 書くのは「何ができるようになるか」で、ファイル名や関数名は書かない（それらは design.md の役割）
- どのサブタスクにも、**完了した状態を観察できる形で書いた項目** を最低 1 つ入れる
- 末尾に `_Requirements: 1.1, 2.3_` を付ける（数値 ID だけ）。必要に応じて `_Boundary: X_` と `_Depends: 1.2_` も付ける
- 対象はコード・テスト・技術的なセットアップだけ。デプロイやドキュメント作成はタスクにしない
- MVP では、後回しにできるテストを `- [ ]*` で任意扱いにできる

**並列マーカー `(P)`（tasks-parallel-analysis.md）**

次の 5 条件をすべて満たすタスクにだけ `- [ ] 2.1 (P) ...` と付けます。`--sequential` を指定すると付けません。

- 未完了のタスクとデータの依存がない
- 同じファイルや共有リソースを触らない
- 他のタスクのレビューや承認を待つ必要がない
- 必要な Foundation のタスクが終わっている
- `_Boundary:_` が他のタスクと重ならない

---

## 4. 一括作成

<a id="kiro-spec-quick"></a>
### kiro-spec-quick

| 項目 | 内容 |
|---|---|
| 原典 | [`.claude/skills/kiro-spec-quick/SKILL.md`](https://github.com/gotalab/cc-sdd/blob/v3.1.0/tools/cc-sdd/templates/agents/claude-code-skills/skills/kiro-spec-quick/SKILL.md) |
| 目的 | init → requirements → design → tasks を 1 コマンドで続けて実行する |
| 引数 | `<project-description> [--auto]` |
| 使えるツール | Read, Skill, Bash, Write, Glob, Agent |

- **対話モード**（デフォルト）: フェーズごとに「次へ進むか」を確認する
- **自動モード**（`--auto`）: init から tasks までを止まらずに実行する
- init は自分で行い、requirements・design・tasks の 3 フェーズは Skill ツールで `kiro-spec-requirements`、`kiro-spec-design -y`、`kiro-spec-tasks -y` を呼んで進める
- 最後に、要件・設計・タスクの筋が通っているかを確認する **最終健全性レビュー** を行う
- **省略されるもの**: `/kiro-validate-gap`、`/kiro-validate-design`、各フェーズでの人間の承認。各フェーズ内部のレビューゲートは省略されない

CLAUDE.md とインストーラの案内では、「意図して急ぎたいときだけ使う」という位置づけです。

---

<a id="kiro-spec-batch"></a>
### kiro-spec-batch

| 項目 | 内容 |
|---|---|
| 原典 | [`.claude/skills/kiro-spec-batch/SKILL.md`](https://github.com/gotalab/cc-sdd/blob/v3.1.0/tools/cc-sdd/templates/agents/claude-code-skills/skills/kiro-spec-batch/SKILL.md) |
| 目的 | `roadmap.md` に並んだすべての spec を、依存の「波（wave）」ごとに並列で作る |
| 引数 | なし |
| 使えるツール | Read, Glob, Grep, Agent |
| 前提 | `/kiro-discovery` で作った `roadmap.md` と、各 spec の `brief.md` |

**処理の流れ**

1. `roadmap.md` の `## Specs (dependency order)` を読む。`brief.md` が欠けていれば止まる
2. 依存関係から波を組み立てる（Wave 1 = 依存なし、Wave 2 = Wave 1 だけに依存、…）。依存が循環していれば止まる
3. 波ごとに、各 spec へサブエージェントを **並列** に割り当てる。各サブエージェントは init → requirements → design `-y` → tasks `-y` の各 SKILL.md を自分で読んで実行する
4. **spec 横断レビュー**: 1 つのサブエージェントが、データモデル、インターフェース、機能の重複、依存、命名、共通基盤、境界の重なりなどを全 spec にわたって確認する。問題があれば修正用のサブエージェントを出す（最大 3 回）
5. `roadmap.md` の完了した spec に `[x]` を付ける

メインのコンテキストを軽く保つため、spec の生成はすべてサブエージェントが行います。

---

## 5. 検証（任意）

<a id="kiro-validate-gap"></a>
### kiro-validate-gap

| 項目 | 内容 |
|---|---|
| 原典 | [`.claude/skills/kiro-validate-gap/SKILL.md`](https://github.com/gotalab/cc-sdd/blob/v3.1.0/tools/cc-sdd/templates/agents/claude-code-skills/skills/kiro-validate-gap/SKILL.md) |
| 目的 | 要件と既存コードの間にあるギャップを分析し、実装方針の材料をそろえる |
| 使う場面 | 要件ができたあと、設計の前。**既存コードがあるプロジェクトで推奨**（新規プロジェクトなら省略してよい） |
| 引数 | `<機能名>` |
| 使えるツール | Read, Write, Grep, Glob, WebSearch, WebFetch |
| 補助ファイル | `rules/gap-analysis.md` |
| 出力 | `research.md` に追記（既存の内容は `---` で区切って残す） |

**gap-analysis.md の枠組み**

1. 現状の調査（関連資産、規約、統合ポイント）
2. 要件の実現可能性（技術的に必要なもの、足りないもの、要調査の項目）
3. 実装案の比較: **A. 既存を拡張する** / **B. 新しく作る** / **C. 両方を組み合わせる**（それぞれの長所と短所）
4. 工数を S/M/L/XL、リスクを High/Medium/Low で見積もる

方針は「**決めるのではなく情報を出す**」で、最終的な選択は設計フェーズに任せます。

---

<a id="kiro-validate-design"></a>
### kiro-validate-design

| 項目 | 内容 |
|---|---|
| 原典 | [`.claude/skills/kiro-validate-design/SKILL.md`](https://github.com/gotalab/cc-sdd/blob/v3.1.0/tools/cc-sdd/templates/agents/claude-code-skills/skills/kiro-validate-design/SKILL.md) |
| 目的 | 設計を対話しながらレビューし、実装に進めるかどうか（GO/NO-GO）を判定する |
| 使う場面 | 設計のあと、タスク化の前 |
| 引数 | `<機能名>` |
| 使えるツール | Read, Grep, Glob, AskUserQuestion |
| 補助ファイル | `rules/design-review.md` |

**design-review.md の要点**

- 目指すのは「品質保証」で、「完璧さの追求」ではない
- 指摘は **最も重要な 3 件まで**。それぞれ Concern / Impact / Suggestion / Traceability（要件 ID）/ Evidence（design.md の該当箇所）の形で書く
- 評価の観点は、既存アーキテクチャとの整合（最重要）、一貫性と標準、拡張性と保守性、型安全とインターフェース
- 良い点も 1〜2 件挙げる
- 最後に GO または NO-GO を明確に出す。全体で約 400 語を目安にする

---

## 6. 実装と最終検証

<a id="kiro-impl"></a>
### kiro-impl

| 項目 | 内容 |
|---|---|
| 原典 | [`.claude/skills/kiro-impl/SKILL.md`](https://github.com/gotalab/cc-sdd/blob/v3.1.0/tools/cc-sdd/templates/agents/claude-code-skills/skills/kiro-impl/SKILL.md) |
| 目的 | 承認済みのタスクを TDD で実装する |
| 引数 | `<機能名> [task-numbers] [--review required\|inline\|off]` |
| 使えるツール | Read, Write, Edit, MultiEdit, Bash, Glob, Grep, Agent, WebSearch, WebFetch |
| 補助ファイル | `templates/implementer-prompt.md`、`reviewer-prompt.md`、`debugger-prompt.md` |
| 前提 | `spec.json` でタスクが承認済みであること |

**2 つのモード**

| モード | 起動条件 | 動き |
|---|---|---|
| 自律モード | タスク番号を指定しない | タスク 1 つごとに新しい実装サブエージェント → 独立したレビュー → コミット、を繰り返す |
| 手動モード | `1.1,1.2` のように番号を指定する | メインのコンテキストで直接実装する（レビューは同じ基準で行う） |

**レビューモード**: `required`（デフォルト。新しいレビュー用サブエージェントで行う）/ `inline`（メインのコンテキストでレビュー）/ `off`（レビューを省略。その場合は `/kiro-validate-impl` が実質的な品質ゲートになる）。
「skip review」のような自然な言い方も `off` として受け付けます。

**事前準備（Preflight）**: `package.json`、`Makefile`、CI 設定などから、テスト・ビルド・スモークテストのコマンドを見つけておきます。`git status` で、作業前から存在する変更も記録します。

**自律モードの 1 サイクル**

```mermaid
flowchart LR
    A[実装サブエージェント] -->|READY_FOR_REVIEW| B[レビュー用サブエージェント]
    A -->|BLOCKED / NEEDS_CONTEXT| D[デバッグ用サブエージェント]
    B -->|APPROVED| V[kiro-verify-completion]
    B -->|REJECTED 1-2回目| A
    B -->|REJECTED 3回目| D
    D -->|RETRY_TASK| A
    D -->|BLOCK_TASK| S[Blocked を付けて次へ]
    D -->|STOP_FOR_HUMAN| H[停止して人間が確認]
    V --> C[チェックを付けて選択的にコミット]
```

- **実装サブエージェント**（implementer-prompt.md）: まず Task Brief（受け入れ基準・完了の定義・設計上の制約・検証方法）を作る。仕様から決められなければ `NEEDS_CONTEXT` を返す。そのあと TDD で実装し、RED フェーズの失敗出力を証拠として残す。モックやスタブ、TODO を残すことは禁止。`tasks.md` の更新やコミットは行わない
- **Feature Flag Protocol**: 振る舞いが変わるタスクでは、フラグ OFF の状態でテストが失敗する（RED）→ フラグ ON にして実装しテストが通る（GREEN）→ フラグを取り除く、の順に進め、テストが本当に新しい振る舞いを検証していることを確かめる
- **コミット**: `git add -A` は **禁止**。変更したファイルを明示して指定する。メッセージは `feat(<機能名>): <task>`
- **上限**: レビュー差し戻しは 2 回まで、デバッグは 2 ラウンドまで、最終検証の修正は 3 回まで
- **禁止事項**: `git reset --hard` などの破壊的な巻き戻し。仕様と現実が食い違うときに黙って回避すること（その場合はタスクに `_Blocked:_` を付ける）
- **学びの共有**: 気づいた点は `tasks.md` の末尾にある `## Implementation Notes` に 1 行ずつ追記し、後のタスクに引き継ぐ
- `(P)` マーカーは計画上の情報です。実装は git の衝突を避けるため **1 つずつ順に** 行います
- すべてのタスクが終わったら `/kiro-validate-impl` を実行し、GO/NO-GO を判定する

---

<a id="kiro-validate-impl"></a>
### kiro-validate-impl

| 項目 | 内容 |
|---|---|
| 原典 | [`.claude/skills/kiro-validate-impl/SKILL.md`](https://github.com/gotalab/cc-sdd/blob/v3.1.0/tools/cc-sdd/templates/agents/claude-code-skills/skills/kiro-validate-impl/SKILL.md) |
| 目的 | 全タスクが終わったあと、**タスク同士の間** に問題がないかを機能単位で検証する |
| 引数 | `<機能名> [task-numbers]`（省略すると会話履歴と `[x]` の付いたタスクから対象を推定） |
| 使えるツール | Read, Bash, Grep, Glob, Agent |
| 判定 | `GO` / `NO-GO` / `MANUAL_VERIFY_REQUIRED` |

**機械的なチェック**

| | チェック | 結果 |
|---|---|---|
| A | テストスイート全体 | 失敗したら NO-GO。テストコマンドが分からなければ MANUAL_VERIFY_REQUIRED |
| B | TBD/TODO/FIXME/HACK/XXX の残り | 警告 |
| C | パスワードなどのハードコード | Critical |
| D | スモークテスト（実際に起動して最初の画面まで到達するか） | クラッシュしたら NO-GO |

**判断によるチェック**: タスク間の統合（インターフェースやデータの形が合っているか）、要件の網羅（どのタスクにも完全には含まれていない要件がないか）、設計どおりか（依存の方向、File Structure Plan と実際のファイル配置）、境界の監査、Blocked のタスク。

問題が見つかったら、その原因がどこにあるか（`LOCAL` / `UPSTREAM` / `UNCLEAR`）を分類します。上流の spec に原因がある場合は、この機能の中で取り繕わず、上流側で直すよう案内します。
タスク単位の受け入れ基準はもう一度確認しません（それは kiro-review の役割です）。

---

## 7. 内部プロトコル

以下の 3 つは、主に `kiro-impl` や `kiro-validate-impl` の中から呼ばれる品質ゲートです。単独で呼び出すこともできます。

<a id="kiro-review"></a>
### kiro-review

| 項目 | 内容 |
|---|---|
| 原典 | [`.claude/skills/kiro-review/SKILL.md`](https://github.com/gotalab/cc-sdd/blob/v3.1.0/tools/cc-sdd/templates/agents/claude-code-skills/skills/kiro-review/SKILL.md) |
| 目的 | タスク単位の **厳しいレビュー**。実装が本物か、完全か、境界の内側に収まっているか、仕様どおりかを確認する |
| 引数 | `<task-id>` |
| 使えるツール | Read, Bash, Grep, Glob |
| 判定 | `APPROVED` / `REJECTED` |

最初に `git diff` を読み、**実装者の報告は信用しない** という前提で進めます。

- **機械的なチェック**: テストの回帰がないか、TODO などの残り、秘密情報、`_Boundary:_` からはみ出していないか、RED フェーズの証拠があるか、型だけの import を値として使うなど実行時に壊れるパターンがないか
- **判断によるチェック**: 本物の実装か、受け入れ基準を満たすか、要件や設計と合っているか、境界の監査、テストの質（実装を消したらテストが失敗するか）、エラー処理
- **重大度**: Critical / Important / Suggestion / FYI

「テストが通ったから承認」「便利な機能が増えたから OK」といった **言い訳を退ける表** が付いています。

---

<a id="kiro-debug"></a>
### kiro-debug

| 項目 | 内容 |
|---|---|
| 原典 | [`.claude/skills/kiro-debug/SKILL.md`](https://github.com/gotalab/cc-sdd/blob/v3.1.0/tools/cc-sdd/templates/agents/claude-code-skills/skills/kiro-debug/SKILL.md) |
| 目的 | **根本原因を先に** 突き止めるデバッグ。思いつきでパッチを当てることを禁じる |
| 使う場面 | 実装者が BLOCKED を返したとき、レビュー差し戻しが繰り返されたとき、同じ失敗が 2 回以上続いたとき |
| 引数 | `<failure-summary>` |
| 使えるツール | Read, Bash, Grep, Glob, WebSearch, WebFetch |

**手順**: エラーを正確に読む → リポジトリと実行環境の状態を調べる → エラーメッセージで Web 検索する → 原因を分類する → 最小限の修正計画を立てる → タスク計画がまだ有効かを判断する

**原因の分類**: `MISSING_DEPENDENCY`、`RUNTIME_MISMATCH`、`MODULE_FORMAT`、`NATIVE_ABI`、`CONFIG_GAP`、`LOGIC_ERROR`、`TASK_ORDERING_PROBLEM`、`TASK_DECOMPOSITION_PROBLEM`、`SPEC_CONFLICT`、`EXTERNAL_DEPENDENCY`

**次のアクション**

- `RETRY_TASK`: リポジトリ内で直せる
- `BLOCK_TASK`: このタスクだけを止め、ほかのタスクは続ける
- `STOP_FOR_HUMAN`: タスク計画の見直しや、人間の判断・認証情報が必要

「いくつか修正を試してみよう」という、当てずっぽうに複数の修正を試すやり方は禁止されています。

---

<a id="kiro-verify-completion"></a>
### kiro-verify-completion

| 項目 | 内容 |
|---|---|
| 原典 | [`.claude/skills/kiro-verify-completion/SKILL.md`](https://github.com/gotalab/cc-sdd/blob/v3.1.0/tools/cc-sdd/templates/agents/claude-code-skills/skills/kiro-verify-completion/SKILL.md) |
| 目的 | 「完了した」「直った」「テストが通った」と主張する前に、**今のコードで取った新しい証拠** で確かめる |
| 引数 | `<claim-type> <claim>`（種類は `TASK` / `FIX` / `TEST_OR_BUILD` / `FEATURE_GO`） |
| 使えるツール | Read, Bash, Grep, Glob |
| 判定 | `VERIFIED` / `NOT_VERIFIED` / `MANUAL_VERIFY_REQUIRED` |

- 証拠より大きい主張は退ける（例: lint が通っただけでは「ビルド成功」とは言えない）
- `FEATURE_GO` には、テストスイート全体・スモークテスト・要件の網羅・統合・設計との整合・Blocked タスクの確認が **すべて** 必要。テストが通っただけでは不十分
- 「サブエージェントが成功したと言っている」「さっきは通った」は証拠として認めない

---

## 8. 状況確認

<a id="kiro-spec-status"></a>
### kiro-spec-status

| 項目 | 内容 |
|---|---|
| 原典 | [`.claude/skills/kiro-spec-status/SKILL.md`](https://github.com/gotalab/cc-sdd/blob/v3.1.0/tools/cc-sdd/templates/agents/claude-code-skills/skills/kiro-spec-status/SKILL.md) |
| 目的 | spec の現在のフェーズ、進捗、ブロッカー、次にやることを表示する |
| 引数 | `<機能名>`（省略すると全 spec の一覧） |
| 使えるツール | Read, Glob, Grep（読むだけで、何も書き換えない） |

レポートには、フェーズごとの完了率、タスクの完了数と残り、境界の情報（上流と下流、範囲外、許可された依存）、**再検証が必要になりそうなもの**（この spec を変えたときに影響する下流や隣接 spec）、次のアクション、ブロッカーが含まれます。

---

## 9. テンプレート（`.kiro/settings/templates/`）

スキルが文書を作るときに読み込む雛形です。ファイル名のリンクから cc-sdd リポジトリ（v3.1.0）にあるテンプレート本体を、「サンプル」のリンクから記入済みの例（[examples/](examples/README.md)）を開けます。**チームの開発プロセスに合わせて編集してよい** とされています（インストール完了時の案内より）。

### 9.1 `specs/` — spec 用（6 ファイル）

| ファイル | 使うスキル | 内容 | サンプル |
|---|---|---|---|
| [`init.json`](https://github.com/gotalab/cc-sdd/blob/v3.1.0/tools/cc-sdd/templates/shared/settings/templates/specs/init.json) | spec-init / spec-quick | `spec.json` の雛形。`phase`、`language`（`ja`）、`approvals.{requirements,design,tasks}.{generated,approved}`、`ready_for_implementation` | [spec.json](examples/.kiro/specs/password-reset/spec.json) |
| [`requirements-init.md`](https://github.com/gotalab/cc-sdd/blob/v3.1.0/tools/cc-sdd/templates/shared/settings/templates/specs/requirements-init.md) | spec-init / spec-quick | 初期化直後の `requirements.md`（Project Description だけが入る） | — |
| [`requirements.md`](https://github.com/gotalab/cc-sdd/blob/v3.1.0/tools/cc-sdd/templates/shared/settings/templates/specs/requirements.md) | spec-requirements | Introduction / Boundary Context（任意） / Requirement N（User Story と EARS の受け入れ基準） | [requirements.md](examples/.kiro/specs/password-reset/requirements.md) |
| [`design.md`](https://github.com/gotalab/cc-sdd/blob/v3.1.0/tools/cc-sdd/templates/shared/settings/templates/specs/design.md) | spec-design | Overview → Boundary Commitments → Architecture → File Structure Plan → System Flows → Requirements Traceability → Components and Interfaces → Data Models → Error Handling → Testing Strategy … | [design.md](examples/.kiro/specs/password-reset/design.md) |
| [`research.md`](https://github.com/gotalab/cc-sdd/blob/v3.1.0/tools/cc-sdd/templates/shared/settings/templates/specs/research.md) | spec-design / validate-gap | Summary / Research Log / Architecture Pattern Evaluation / Design Decisions / Risks / References | [research.md](examples/.kiro/specs/password-reset/research.md) |
| [`tasks.md`](https://github.com/gotalab/cc-sdd/blob/v3.1.0/tools/cc-sdd/templates/shared/settings/templates/specs/tasks.md) | spec-tasks | チェックボックス形式のタスク書式（`(P)`、`_Requirements:_`、`_Boundary:_`、`_Depends:_`） | [tasks.md](examples/.kiro/specs/password-reset/tasks.md) |

**`spec.json` の `phase` の移り変わり**: `initialized` → `requirements-generated` → `design-generated` → `tasks-generated`

### 9.2 `steering/` — コア steering 用（3 ファイル）

| ファイル | 主な見出し | サンプル |
|---|---|---|
| [`product.md`](https://github.com/gotalab/cc-sdd/blob/v3.1.0/tools/cc-sdd/templates/shared/settings/templates/steering/product.md) | Core Capabilities / Target Use Cases / Value Proposition | [product.md](examples/.kiro/steering/product.md) |
| [`tech.md`](https://github.com/gotalab/cc-sdd/blob/v3.1.0/tools/cc-sdd/templates/shared/settings/templates/steering/tech.md) | Architecture / Core Technologies / Key Libraries / Development Standards / Development Environment / Key Technical Decisions | [tech.md](examples/.kiro/steering/tech.md) |
| [`structure.md`](https://github.com/gotalab/cc-sdd/blob/v3.1.0/tools/cc-sdd/templates/shared/settings/templates/steering/structure.md) | Organization Philosophy / Directory Patterns / Naming Conventions / Import Organization / Code Organization Principles | [structure.md](examples/.kiro/steering/structure.md) |

### 9.3 `steering-custom/` — カスタム steering 用（7 ファイル）

`api-standards.md`、`authentication.md`、`database.md`、`deployment.md`、`error-handling.md`、`security.md`、`testing.md`（各 46〜69 行）。`/kiro-steering-custom` を実行したときに、領域に合うものが雛形として使われます。

---

## 10. `CLAUDE.md`（プロジェクトメモリ）

Claude Code が毎回のセッション開始時に読み込むファイルです。cc-sdd 版には次の内容が書かれています。

| セクション | 内容 |
|---|---|
| Project Context | steering と spec の置き場所、それぞれの役割の違い |
| Development Guidelines | **「英語で考え、日本語で応答する」**。プロジェクトに書き出す Markdown は `spec.json.language` の言語で書く |
| Minimal Workflow | Phase 0（steering）→ Discovery → Phase 1（仕様: quick / 個別ステップ / batch）→ Phase 2（impl）→ 進捗確認 |
| Skills Structure | スキルの配置場所、内部プロトコル 3 種の役割、スキルの選び方 |
| Development Rules | 3 フェーズの承認ワークフロー。各フェーズで人間がレビューし、`-y` は意図して急ぐときだけ使う |
| Steering Configuration | デフォルトで読み込むのは `product.md`、`tech.md`、`structure.md`。カスタムは必要なときだけ |

プロジェクト固有のルールを足したい場合は、このファイルに追記します。ただし再インストールで `--overwrite=force` を使うと上書きされるので注意してください。
