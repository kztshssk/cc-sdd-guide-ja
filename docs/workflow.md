# cc-sdd 作業ループ ガイド

cc-sdd（v3.1.0、Claude Code Skills 版）で開発を進めるときに、**どのコマンドを打てば、何を入力にして、何ができあがるか** を図で説明します。チームで使い始める人向けの資料です。

- 各スキルの詳しい説明: [skills.md](skills.md)
- インストール方法: [installation.md](installation.md)
- 操作できる HTML 版: `workflow.html`（コマンドをクリックすると入出力の詳細が開きます）

---

## 0. はじめに：3 つだけ覚えておくこと

### なぜ仕様駆動開発（SDD）か

AI にいきなり「作って」と頼むと、前提の食い違いや作業範囲の膨らみがコードの中に埋もれてしまいます。cc-sdd では、**要件 → 設計 → タスク** を先にファイルとして書き出し、人間が確認してから実装に進みます。前提がファイルに残るので、セッションをまたいでも、担当者が変わっても同じ前提で作業を続けられます。

### ステアリングとスペックの違い

| | ステアリング（Steering） | スペック（Spec） |
|---|---|---|
| 置き場所 | `.kiro/steering/` | `.kiro/specs/<機能名>/` |
| 単位 | プロジェクトに 1 セット | 機能ごとに 1 セット |
| 中身 | プロダクトの目的、技術スタック、構成ルール（**ずっと有効な前提知識**） | その機能の要件、設計、タスク（**作るものの約束事**） |
| 寿命 | 長い（コードに合わせて更新し続ける） | 機能の実装が終われば役目を終える |

### 基本ルール：各フェーズで人間が承認する

**要件 → 設計 → タスク** の 3 段階で、それぞれ人間が内容を確認・承認してから次へ進みます。`-y` は承認を省く近道で、急ぐときにだけ使います。

> **承認のしかた（重要）**
> 要件と設計については、「承認する」ための専用コマンドがありません。承認するには次のどちらかを行います。
> 1. `.kiro/specs/<機能名>/spec.json` の `approvals.<フェーズ>.approved` を `true` に書き換えてから、次のコマンドを実行する
> 2. 内容を確認したうえで、次のコマンドを `-y` 付きで実行する（例: `/kiro-spec-design <機能名> -y`）
>
> タスクだけは、`/kiro-spec-tasks` を実行すると最後に「承認しますか？」と聞かれ、その場で承認できます。

---

## 1. 概念モデル

### 1.1 用語の関係（全体像）

線の両端の記号は「いくつ対応するか」を表します（`||` = ちょうど 1、`o|` = 0 か 1、`|{` = 1 以上、`o{` = 0 以上）。

```mermaid
erDiagram
    Project ||--|| Steering : "前提知識を持つ"
    Project ||--o| Roadmap : "複数 spec に分ける場合"
    Project ||--o{ Spec : "機能ごとに 1 つ"
    Roadmap ||--|{ Spec : "依存順に並べる"
    Spec ||--o| Brief : "discovery の結論"
    Spec ||--|| SpecJson : "状態と承認"
    Spec ||--|| Requirements : "WHAT"
    Spec ||--o| Research : "調査ログ"
    Spec ||--|| Design : "HOW"
    Spec ||--|| Tasks : "実装計画"
    Requirements ||--|{ RequirementArea : "Requirement N"
    RequirementArea ||--|{ AcceptanceCriterion : "N.M"
    Design ||--|{ Component : "責務の単位"
    Component ||--|{ PlannedFile : "File Structure Plan"
    Component }|--|{ AcceptanceCriterion : "満たす"
    Tasks ||--|{ MajorTask : "N"
    MajorTask ||--|{ SubTask : "N.M"
    SubTask }|--|{ AcceptanceCriterion : "_Requirements:_"
    SubTask }o--|{ Component : "_Boundary:_"
    SubTask }o--o{ SubTask : "_Depends:_"
    SubTask ||--o| Commit : "kiro-impl"
    SubTask ||--o{ ReviewVerdict : "レビュー"
    Tasks ||--o{ ImplementationNote : "学びの蓄積"
```

**押さえておきたい 3 点**

1. **feature と spec は同じものを指します。** `/kiro-spec-init` で決めた機能名（例: `password-reset`）が、そのまま `.kiro/specs/password-reset/` というディレクトリ名と、`spec.json` の `feature_name` になります。「spec」は 1 つの feature について書いた文書一式のことです。
2. **要件 ID は「受け入れ基準」の番号です。** `requirements.md` は「Requirement 1, 2 …（要件の領域）」の下に「受け入れ基準 1.1, 1.2 …」を持ちます。design・tasks・review が参照するのは、この `N.M` です。
3. **要件 ID とタスク ID は同じ形をしています。** `_Requirements: 1.2_` の「1.2」は受け入れ基準の番号、「タスク 1.2」はサブタスクの番号です。会話やレビューでは「要件 1.2」「タスク 1.2」のように、どちらの番号かを言い分けてください。

### 1.2 ID のつながり（トレーサビリティ）

要件から実装まで、番号と名前で 1 本の鎖のようにつながっています。レビューと最終検証では、この鎖が途切れていないかを確認します。

```mermaid
flowchart LR
    Area["要件の領域<br/>Requirement N"] --> AC["受け入れ基準<br/>N.M（EARS）"]
    AC -->|対応表で割り当て| Comp["コンポーネント<br/>design.md"]
    Comp -->|File Structure Plan| File["ファイル<br/>パスと責務"]
    AC -->|_Requirements: N.M_| Sub["サブタスク<br/>tasks.md"]
    Comp -->|_Boundary: 名前_| Sub
    Sub -->|kiro-impl| Commit["コミット<br/>feat(機能): …"]
    Commit --> Rev["Review Verdict"]
    Rev -. 受け入れ基準と照合 .-> AC
    Rev -. 境界と照合 .-> Comp
```

**具体例（6 章の「パスワード再設定機能」）**

| 段階 | 実物 |
|---|---|
| 要件の領域 | `Requirement 1: 再設定リンクの発行` |
| 受け入れ基準 | `1.1` When ユーザーが登録済みメールアドレスを送信する, the 認証サービス shall 有効期限 30 分の再設定リンクを送信する |
| コンポーネント | `TokenService`（design.md の Components と対応表に `1.1` を記載） |
| ファイル | `src/features/password-reset/token.ts` — トークン生成と検証 |
| サブタスク | `2.1 (P) リンク発行フロー` に `_Requirements: 1.1, 1.2_` と `_Boundary: TokenService_` |
| コミット | `feat(password-reset): リンク発行フロー` |
| レビュー | `VERDICT: APPROVED`（受け入れ基準 1.1, 1.2 を満たし、`TokenService` の範囲内に収まっていることを確認） |

### 1.3 Boundary（責務の範囲）の引き継ぎ

「この spec が何を持ち、何を持たないか」は、フェーズごとに呼び名を変えて最後まで引き継がれます。

```mermaid
flowchart LR
    B1["brief.md<br/>Boundary Candidates<br/>分け目の候補"] --> B2["requirements.md<br/>Boundary Context<br/>含む・含まない範囲"]
    B2 --> B3["design.md<br/>Boundary Commitments<br/>持つもの・持たないもの<br/>許可する依存・再検証の条件"]
    B3 --> B4["tasks.md<br/>_Boundary:_<br/>タスクが触ってよい範囲"]
    B4 --> B5["review と validate-impl<br/>Boundary Violations<br/>はみ出しを検出"]
```

### 1.4 用語集

| 用語 | 意味 | 置き場所 | 数 |
|---|---|---|---|
| プロジェクト | cc-sdd を入れたリポジトリ全体 | リポジトリのルート | 1 |
| ステアリング | すべての spec が前提にする知識（目的、技術、構成ルール、領域別の規約） | `.kiro/steering/*.md` | コア 3 ファイル＋カスタムは任意 |
| roadmap | 複数の spec に分けるときの全体計画。spec を依存順に並べる | `.kiro/steering/roadmap.md` | 0〜1（discovery のパス D/E のときに作られる） |
| feature / spec | 1 つの機能と、それについての文書一式。機能名＝ディレクトリ名 | `.kiro/specs/<機能名>/` | 機能の数だけ |
| brief | discovery で決めた問題、方針、範囲 | `brief.md` | spec ごとに 0〜1 |
| spec.json | フェーズ（`phase`）、承認（`approvals`）、言語 | `spec.json` | spec ごとに 1 |
| 要件の領域 | 関連する振る舞いのまとまり。ユーザーストーリー（Objective）を持つ | `requirements.md` の `Requirement N` | 1 以上 |
| 受け入れ基準 | EARS 形式で書いた、検証できる振る舞い。**設計・タスクが参照する要件 ID** | `requirements.md` の `N.M` | 領域ごとに 1 以上 |
| research | 調査ログ、設計判断、ギャップ分析 | `research.md` | spec ごとに 0〜1 |
| design | HOW。境界、アーキテクチャ、コンポーネント、ファイル構成の計画 | `design.md` | spec ごとに 1 |
| コンポーネント | design の中の責務の単位。どの受け入れ基準を満たすかを持つ | `design.md` の Components | 1 以上 |
| File Structure Plan | コンポーネントを実装するファイルのパスと責務 | `design.md` | 1 以上 |
| 大タスク | Foundation → Core → Integration → Validation のまとまり。**それ自体は実行単位ではない** | `tasks.md` の `N.` | 1 以上 |
| サブタスク | 1〜3 時間の実行単位。`(P)`、`_Requirements:_`、`_Boundary:_`、`_Depends:_` を持つ | `tasks.md` の `N.M` | 大タスクごとに 1 以上 |
| コミット | サブタスク 1 つにつき 1 つ | git の履歴 | サブタスクごとに 0〜1（Blocked ならなし） |
| Review Verdict | サブタスクのレビュー結果（APPROVED / REJECTED） | チャットへの出力（ファイルには残らない） | 差し戻しの回数分 |
| Implementation Notes | 実装中に分かった、タスクをまたぐ注意点 | `tasks.md` の末尾 | 0 以上 |

---

## 2. メインループ（全体図）

実線の矢印が通常の流れ、点線の矢印が戻り道（ループ）です。🧑 は人間が判断するポイントを表します。

```mermaid
flowchart TD
    Idea([アイデア・依頼]) --> Disc["/kiro-discovery"]
    Steer["/kiro-steering<br/>/kiro-steering-custom"] -. 前提知識として参照 .-> Disc

    Disc -->|🧑 進め方を確認| Route{パス判定}
    Route -->|A: 既存スペックを拡張| Req
    Route -->|B: スペック不要| Direct([直接実装])
    Route -->|C: スペック 1 つ| Init["/kiro-spec-init"]
    Route -->|D/E: 複数スペック| Batch["/kiro-spec-batch<br/>4 章参照"]

    Init --> Req["/kiro-spec-requirements"]
    Req --> G1{{"🧑 要件を承認"}}
    G1 -. 任意: 既存コードあり .-> Gap["/kiro-validate-gap"]
    G1 --> Des["/kiro-spec-design"]
    Gap --> Des
    Des --> G2{{"🧑 設計を承認"}}
    G2 -. 任意 .-> VD["/kiro-validate-design"]
    VD -. NO-GO .-> Des
    G2 --> Tasks["/kiro-spec-tasks"]
    VD -->|GO| Tasks
    Tasks --> G3{{"🧑 タスクを承認"}}
    G3 --> Impl["/kiro-impl<br/>5 章参照"]
    Impl --> VI["/kiro-validate-impl"]
    VI -->|GO| Done([機能完成])
    VI -. NO-GO .-> Impl

    Des -. 要件に欠落 .-> Req
    Tasks -. 要件・設計に欠落 .-> Des
    Impl -. STOP_FOR_HUMAN<br/>計画の見直し .-> Tasks
    Done -. 次の機能 .-> Disc
    Done -. コードが変わったら Sync .-> Steer
```

**ループのまとめ**

| ループ | どこから → どこへ | きっかけ |
|---|---|---|
| 欠落差し戻し | design → requirements、tasks → design | 各フェーズのレビューゲートで、前のフェーズにあるべき情報が欠けていると分かったとき（その状態のまま書き進めずに止まる） |
| 設計レビュー | validate-design → design | GO/NO-GO 判定が NO-GO |
| タスク内ループ | impl の内部 | レビューで差し戻されたら実装し直す（最大 2 回）→ それでもだめなら debug（最大 2 ラウンド）。5 章参照 |
| 計画の見直し | impl → tasks | debug が `STOP_FOR_HUMAN` と判断した（タスクの順序や分け方に問題がある） |
| 最終検証 | validate-impl → impl | NO-GO（修正は最大 3 回まで） |
| 次の機能 | 完成 → discovery | `roadmap.md` に次のスペックが残っているとき（もう一度 discovery を実行して続きから進める） |
| ステアリング同期 | 完成 → steering | コードに新しいパターンが増えたとき（`/kiro-steering` は既存ファイルがあると自動で Sync モードになる） |

`/kiro-spec-status <機能名>` は、どのタイミングでも実行して進捗を確認できます（ファイルは何も変更しません）。

---

## 3. コマンドごとの入力と出力

### 3.1 ファイルの流れ（図）

左が入力として読むファイル、右が作成・更新するファイルです。テンプレート（`.kiro/settings/templates/`）とスキル付属の `rules/` は、どのコマンドも読むため図では省略しています。

```mermaid
flowchart LR
    subgraph ST[".kiro/steering/"]
        product[product.md]
        tech[tech.md]
        structure[structure.md]
        custom["任意名.md"]
        roadmap[roadmap.md]
    end

    subgraph SP[".kiro/specs/機能名/"]
        brief[brief.md]
        specjson[spec.json]
        req[requirements.md]
        research[research.md]
        design[design.md]
        tasks[tasks.md]
    end

    Code[(ソースコード)]

    Code --> c_steer["/kiro-steering"] --> product & tech & structure
    Code --> c_custom["/kiro-steering-custom"] --> custom
    Code --> c_disc["/kiro-discovery"]
    c_disc --> brief
    c_disc --> roadmap
    brief --> c_init["/kiro-spec-init"]
    c_init --> specjson & req
    req --> c_req["/kiro-spec-requirements"] --> req
    req --> c_gap["/kiro-validate-gap"] --> research
    req --> c_des["/kiro-spec-design"]
    research --> c_des
    c_des --> design & research
    design --> c_tasks["/kiro-spec-tasks"] --> tasks
    tasks --> c_impl["/kiro-impl"]
    c_impl --> Code
    c_impl --> tasks
```

### 3.2 早見表

| # | コマンド | 主な入力 | できあがるもの | spec.json の変化 | 🧑 人間がやること |
|---|---|---|---|---|---|
| 0 | `/kiro-steering` | ソースコード、README、設定ファイル | `steering/product.md`、`tech.md`、`structure.md` | — | 生成されたステアリングを読んで確認する |
| 0' | `/kiro-steering-custom` | 領域名（実行後に質問される）、ソースコード | `steering/<名前>.md` | — | 領域を答える |
| 1 | `/kiro-discovery <アイデア>` | アイデア文、既存スペック一覧、ステアリング | `specs/<機能>/brief.md`、（複数スペックなら）`steering/roadmap.md` | — | 質問に 1 問ずつ答え、進め方と方式を選ぶ |
| 2 | `/kiro-spec-init <説明>` | 説明文または `brief.md` | `spec.json`、`requirements.md`（説明欄だけが入った雛形） | `phase: initialized` | 説明が足りなければ質問に答える |
| 3 | `/kiro-spec-requirements <機能>` | `requirements.md` の説明欄、`brief.md`、ステアリング | `requirements.md`（EARS 形式の要件） | `requirements-generated` | **要件を読んで承認する** |
| 3' | `/kiro-validate-gap <機能>` *任意* | `requirements.md`、既存コード | `research.md` に追記（ギャップ分析、実装案 A/B/C） | — | 読んで設計の参考にする |
| 4 | `/kiro-spec-design <機能> [-y]` | 承認済みの `requirements.md`、`research.md`、ステアリング | `design.md`、`research.md` | `design-generated`（要件の承認も `true` になる） | **設計を読んで承認する** |
| 4' | `/kiro-validate-design <機能>` *任意* | `requirements.md`、`design.md` | （チャットに表示）指摘 3 件以内と GO/NO-GO | — | 議論して直すかどうかを決める |
| 5 | `/kiro-spec-tasks <機能> [-y] [--sequential]` | 承認済みの `requirements.md` と `design.md` | `tasks.md` | `tasks-generated` → 承認すると `tasks.approved: true` | **最後の質問に答えてタスクを承認する** |
| 6 | `/kiro-impl <機能> [番号] [--review ...]` | 承認済みの `tasks.md`、要件、設計、ステアリング | 実装コードとテスト、`tasks.md` の `[x]`、タスクごとのコミット | — | Blocked になったタスクや STOP_FOR_HUMAN に対応する |
| 7 | `/kiro-validate-impl <機能>` | スペック一式、コード、テスト結果 | （チャットに表示）Validation Report: GO / NO-GO / MANUAL_VERIFY_REQUIRED | — | 判定に応じて次の行動を決める |
| * | `/kiro-spec-status <機能>` | スペック一式 | （チャットに表示）進捗レポート | — | — |

**注意点**

- `/kiro-spec-design` と `/kiro-spec-tasks` は、前のフェーズが承認されていないと **止まります**。0 章の「承認のしかた」を参照してください。
- `-y` を付けても、各コマンド内部の自己レビュー（レビューゲート）は省略されません。省けるのは人間の承認だけです。
- `spec.json` には `ready_for_implementation` という項目がありますが、v3.1.0 ではどのスキルもこの値を更新しません（常に `false` のままです）。実装に進めるかどうかは `approvals.tasks.approved` で判断します。

---

## 4. 近道コマンド：どの区間をまとめて実行するか

```mermaid
flowchart LR
    D["discovery"] --> I["init"] --> R["requirements"] --> G["validate-gap"] --> S["design"] --> V["validate-design"] --> T["tasks"] --> M["impl"]

    Q["/kiro-spec-quick"] ==>|init〜tasks を連続実行<br/>gap と validate-design は省略| I
    B["/kiro-spec-batch"] ==>|roadmap の全スペックについて<br/>init〜tasks を並列実行| I

    style G stroke-dasharray: 5 5
    style V stroke-dasharray: 5 5
```

| | `/kiro-spec-quick <説明> [--auto]` | `/kiro-spec-batch` |
|---|---|---|
| 対象 | スペック 1 つ | `roadmap.md` に載っている、まだ作っていない全スペック |
| 前提 | なし（`brief.md` があれば使う） | `/kiro-discovery` で作った `roadmap.md` と、各スペックの `brief.md` |
| 実行する区間 | init → requirements → design `-y` → tasks `-y` | 同じ区間を、依存関係の「波」ごとに並列で実行する |
| 人間の承認 | 対話モードではフェーズごとに確認される。`--auto` では確認なし | 確認なし（各フェーズを `-y` で進める） |
| 省略されるもの | validate-gap、validate-design | 同左 |
| 最後に行うチェック | 要件・設計・タスクの筋が通っているかの健全性レビュー | スペック同士の整合性レビュー（データモデル、インターフェース、境界の重なりなど） |
| 失敗したとき | そこで止まり、手動で続けるためのコマンドを案内する | 失敗したスペックだけ飛ばし、残りは続ける |

**使い分けの目安**: チームで内容を確認しながら進めたいときは、個別のコマンドを順に実行します。小さな機能を急ぐときは quick、discovery で複数のスペックに分けたときは batch を使います。

---

## 5. `/kiro-impl` の内部ループ

自律モード（タスク番号を指定しないとき）では、タスク 1 つごとに次のサイクルを回します。

```mermaid
flowchart TD
    Pick["tasks.md から次の未完了タスクを選ぶ"] --> Imp["実装担当<br/>TDD: RED → GREEN → REFACTOR"]
    Imp -->|READY_FOR_REVIEW| Rev["レビュー担当<br/>kiro-review"]
    Imp -->|BLOCKED / NEEDS_CONTEXT| Dbg["デバッグ担当<br/>kiro-debug"]
    Rev -->|APPROVED| Ver["kiro-verify-completion<br/>今のコードで改めて確認"]
    Rev -. REJECTED 1〜2 回目 .-> Imp
    Rev -->|REJECTED 3 回目| Dbg
    Dbg -. RETRY_TASK .-> Imp
    Dbg -->|BLOCK_TASK| Blk["tasks.md に _Blocked:_ を記録<br/>次のタスクへ"]
    Dbg -->|STOP_FOR_HUMAN| Hum{{"🧑 人間が確認<br/>機能全体を停止"}}
    Ver --> Commit["チェックを付けて、そのタスクで変えたファイルだけをコミット"]
    Commit --> Notes["学びを Implementation Notes に追記"]
    Notes --> Pick
    Blk --> Pick
    Pick -->|残りなし| VI["/kiro-validate-impl"]
```

| 担当 | 入力 | 出力 | 守ること |
|---|---|---|---|
| 実装担当 | タスク文、要件と設計の該当番号、`_Boundary:_`、テストコマンド、過去の Implementation Notes | コード、テスト、`## Status Report` | 最初にテストを書いて失敗させる（RED）。その失敗出力を証拠として残す。`tasks.md` の更新とコミットはしない |
| レビュー担当 | `git diff`、仕様、実装担当の報告 | `## Review Verdict`（APPROVED / REJECTED） | 実装担当の報告をうのみにしない。テスト、TODO の残り、秘密情報、境界からのはみ出しを機械的に確認する |
| デバッグ担当 | 失敗の出力、diff、レビューでの指摘 | `## Debug Report`（原因、修正計画、NEXT_ACTION） | 根本原因を先に特定する。思いつきの修正を何通りも試さない |

- レビューモードは `--review required`（デフォルト）/ `inline` / `off` から選べます。`off` にした場合は、`/kiro-validate-impl` が最後の品質の砦になります。
- `git add -A` は使わず、変更したファイルを明示してコミットします。
- `(P)` が付いたタスクも並列には実行せず、1 つずつ順に処理します。

---

## 6. 具体例：「パスワード再設定機能」を作る

既存の Web アプリに、パスワード再設定機能を追加する流れを順に追います。ファイルの中身は、各テンプレートの形式に沿った **例** です。

### Step 0 — ステアリングを用意する（最初の 1 回だけ）

```text
/kiro-steering
```

→ `.kiro/steering/tech.md` などができます。例えば次のような内容です。

```markdown
## Core Technologies
- Next.js 15 (App Router) / TypeScript strict
- メール送信は既存の MailService 経由
```

### Step 1 — 何をスペックにするか決める

```text
/kiro-discovery パスワードを忘れたユーザーが自分で再設定できるようにしたい
```

→ 1 問ずつ質問されます（誰が困っているか、範囲外は何か、など）。単一スペック（Path C）と判定されると、次のファイルができます。

```markdown
# .kiro/specs/password-reset/brief.md
## Problem
パスワードを忘れたユーザーはサポートへの問い合わせが必要で、平均 1 日待たされる
## Scope
- **In**: メールでの再設定リンク発行、新パスワードの設定
- **Out**: SMS 認証、管理者による強制リセット
```

### Step 2 — スペックを初期化する

```text
/kiro-spec-init password-reset
```

→ `spec.json`（`"phase": "initialized"`、`"language": "ja"`）と、説明欄だけの `requirements.md` ができます。

### Step 3 — 要件を作る

```text
/kiro-spec-requirements password-reset
```

→ `requirements.md` に EARS 形式の要件が入ります。

```markdown
### Requirement 1: 再設定リンクの発行
**Objective:** As a パスワードを忘れたユーザー, I want 再設定リンクをメールで受け取る, so that 自分でログインを回復できる

#### Acceptance Criteria
1. When ユーザーが登録済みメールアドレスを送信する, the 認証サービス shall 有効期限 30 分の再設定リンクを送信する
2. If 未登録のメールアドレスが送信される, the 認証サービス shall 登録済みの場合と同じ画面を表示する
```

🧑 チームで読んで問題がなければ、`spec.json` の `approvals.requirements.approved` を `true` にします。既存のコードがあるので、ここで `/kiro-validate-gap password-reset` を実行しておくと、既存の MailService を流用できるかどうかが `research.md` に書き出されます。

### Step 4 — 設計を作る

```text
/kiro-spec-design password-reset
```

→ `design.md` ができます。境界（このスペックが持つもの・持たないもの）、ファイル構成の計画、コンポーネント、要件番号との対応表などが入ります。

```markdown
## Boundary Commitments
### This Spec Owns
- 再設定トークンの発行・検証・失効
### Out of Boundary
- メール送信の仕組み自体（既存 MailService を利用）
## File Structure Plan
- `src/features/password-reset/token.ts` — トークン生成と検証
- `src/app/reset-password/page.tsx` — 新パスワード入力画面
```

🧑 確認して `approvals.design.approved` を `true` にします（任意で `/kiro-validate-design password-reset` によるレビューも挟めます）。

### Step 5 — タスクに分解する

```text
/kiro-spec-tasks password-reset
```

→ `tasks.md` ができ、最後に「承認しますか？」と聞かれます。

```markdown
- [ ] 1. 基盤: トークン保存用のスキーマとテスト環境
- [ ] 1.1 再設定トークンを保存できるようにする
  - トークン・有効期限・使用済みフラグを保持する
  - マイグレーション適用後、テストからトークンを保存・取得できる
  - _Requirements: 1.1_
- [ ] 2. コア機能
- [ ] 2.1 (P) リンク発行フロー
  - _Boundary: TokenService_
  - _Requirements: 1.1, 1.2_
```

🧑 「はい」と答えると `approvals.tasks.approved: true` になります。

### Step 6 — 実装する

```text
/kiro-impl password-reset
```

→ タスク 1 つごとに「テストを書く → 実装する → レビュー → コミット」を繰り返します。コミットメッセージの例は `feat(password-reset): 再設定トークンを保存できるようにする` です。完了したタスクには `tasks.md` で `[x]` が付きます。

### Step 7 — 最終検証

すべてのタスクが終わると、自律モードでは `/kiro-validate-impl password-reset` が自動で実行されます。

```markdown
## Validation Report
- DECISION: GO
- MECHANICAL_RESULTS:
  - Tests: PASS (npm test, exit 0)
  - Smoke boot: PASS
- COVERAGE:
  - Requirements mapped: 2/2 sections covered
```

GO なら完成です。新しく増えたパターンを記録するため、必要に応じて `/kiro-steering` を実行してステアリングを同期します。

---

## 7. `spec.json` の状態遷移

```mermaid
stateDiagram-v2
    [*] --> initialized: /kiro-spec-init
    initialized --> requirements_generated: /kiro-spec-requirements
    requirements_generated --> requirements_generated: 再実行して修正
    requirements_generated --> design_generated: /kiro-spec-design（要件の承認が必要、-y なら自動承認）
    design_generated --> design_generated: 再実行（既存の設計をもとに更新）
    design_generated --> tasks_generated: /kiro-spec-tasks（要件と設計の承認が必要、-y なら自動承認）
    tasks_generated --> tasks_approved: 🧑 最後の質問に「はい」、または -y
    tasks_approved --> implementing: /kiro-impl
    implementing --> [*]: /kiro-validate-impl が GO
```

`spec.json` で実際に書き換わる項目は次のとおりです（図の `tasks_approved` と `implementing` は説明のための状態で、`phase` の値には存在しません）。

| タイミング | `phase` | `approvals.requirements` | `approvals.design` | `approvals.tasks` |
|---|---|---|---|---|
| init 直後 | `initialized` | generated: false / approved: false | false / false | false / false |
| requirements 完了 | `requirements-generated` | **true** / false | false / false | false / false |
| 🧑 要件を承認 | 〃 | true / **true**（手で書き換え、または次のコマンドに `-y`） | 〃 | 〃 |
| design 完了 | `design-generated` | true / true | **true** / false | false / false |
| 🧑 設計を承認 | 〃 | 〃 | true / **true**（手で書き換え、または次のコマンドに `-y`） | 〃 |
| tasks 完了 | `tasks-generated` | true / true | true / true | **true** / false |
| 🧑 タスクを承認 | 〃 | 〃 | 〃 | true / **true** |
