# cc-sdd 作業ループ ガイド

cc-sdd（v3.1.0、Claude Code Skills 版）で開発を進めるときに、**どのコマンドを打てば、何を入力にして、何ができあがるか** を図で説明します。チームで使い始める人向けの資料です。

- 各スキルの詳しい説明: [skills.md](skills.md)
- インストール方法: [installation.md](installation.md)
- 生成ファイルのサンプル: [examples/](examples/README.md)（説明と現物を見比べられます。ブラウザで読むなら [HTML 版](examples/html/index.html)）
- 操作できる HTML 版: `workflow.html`（コマンドをクリックすると入出力の詳細が開きます）

---

## 0. はじめに：3 つだけ覚えておくこと

### なぜ仕様駆動開発（SDD）か

AI にいきなり「作って」と頼むと、前提の食い違いや作業範囲の膨らみがコードの中に埋もれてしまいます。cc-sdd では、**要件 → 設計 → タスク** を先にファイルとして書き出し、人間が確認してから実装に進みます。前提がファイルに残るので、セッションをまたいでも、担当者が変わっても同じ前提で作業を続けられます。

### steering と spec の違い

| | steering | spec |
|---|---|---|
| 置き場所 | `.kiro/steering/` | `.kiro/specs/<機能名>/`（[例](examples/.kiro/specs/password-reset/)） |
| 単位 | プロジェクトに 1 セット | 機能ごとに 1 セット |
| 中身 | プロダクトの目的、技術スタック、構成ルール（**ずっと有効な前提知識**） | その機能の要件、設計、タスク（**作るものの約束事**） |
| 寿命 | 長い（コードに合わせて更新し続ける） | 機能の実装が終われば役目を終える |

### フェーズと承認

**フェーズとは**：1 つの spec は、requirements → design → tasks の 3 段階に分けて書き進め、最後に実装します。この段階のことを「フェーズ」と呼びます。フェーズごとに専用のコマンドがあり、それぞれ 1 つのファイルができます。

**spec.json とは**：spec ごとに 1 つある状態ファイルです。いまどのフェーズまで進んだか（`phase`）と、各フェーズが承認されたか（`approvals`）を記録します。コマンドはこのファイルを見て、前のフェーズが承認済みかどうかを判断します。

| フェーズ | 決めること | コマンド | できるファイル | 終わったときの `spec.json` の `phase` |
|---|---|---|---|---|
| （準備） | spec の器を作る | `/kiro-spec-init` | `spec.json`、`requirements.md` の雛形 | `initialized` |
| **requirements**（要件） | 何を作るか | `/kiro-spec-requirements` | `requirements.md` | `requirements-generated` |
| **design**（設計） | どう作るか | `/kiro-spec-design` | `design.md` | `design-generated` |
| **tasks**（タスク） | どの順で作るか | `/kiro-spec-tasks` | [`tasks.md`](examples/.kiro/specs/password-reset/tasks.md) | `tasks-generated` |
| 実装 | 作る | `/kiro-impl` | コードとコミット | （変わらない） |

**基本ルール**：requirements・design・tasks の 3 フェーズでは、それぞれ人間が内容を確認・承認してから次のフェーズへ進みます。コマンドに付ける `-y` は「前のフェーズを承認済みにしてから進む」という指定で、急ぐときにだけ使います（下の「承認のしかた」を参照）。

> `CLAUDE.md` には「Phase 0 / 1 / 2」という別の番号も出てきます。こちらはもっと大きな区切りで、Phase 0 は steering の準備、Phase 1 は上の 3 フェーズ（spec を書く）、Phase 2 は実装です。このガイドで「フェーズ」と書いたときは、上の表の意味です。

> **承認のしかた（重要）**
> 要件と設計については、「承認する」ための専用コマンドがありません。承認するには次のどちらかを行います。
> 1. `.kiro/specs/<機能名>/spec.json` の `approvals.<フェーズ>.approved`（`<フェーズ>` は `requirements` か `design`）を `true` に書き換えてから、次のコマンドを実行する
> 2. 内容を確認したうえで、次のコマンドを `-y` 付きで実行する。`-y` で承認されるのは **ひとつ前のフェーズ** です（例: `/kiro-spec-design <機能名> -y` は requirements を承認してから design を作ります。これから作る design は承認されません）
>
> タスクだけは、`/kiro-spec-tasks` を実行すると最後に「承認しますか？」と聞かれ、その場で承認できます。`/kiro-spec-tasks <機能名> -y` の場合だけは例外で、requirements と design に加えて、できあがった tasks も確認なしで承認されます。

### まとめ：最短の打ち方

新しい機能を 1 つ作るときの、いちばん基本的なコマンドの順番です。各コマンドのあとに、できたファイルを読んで承認します。

```text
/kiro-steering                          # 最初の 1 回だけ：プロジェクトの前提を書き出す
/kiro-discovery <作りたいものの説明>     # 進め方を決める（spec が 1 つで済むか など）
/kiro-spec-init <機能の説明>             # spec の器を作る（ここで機能名が決まる）
/kiro-spec-requirements <機能名>         # requirements.md を作る → 読んで承認
/kiro-spec-design <機能名>               # design.md を作る → 読んで承認
/kiro-spec-tasks <機能名>                # tasks.md を作る → 最後の質問で承認
/kiro-impl <機能名>                      # タスクを 1 つずつ実装・コミットし、最後に検証まで行う
```

迷ったら `/kiro-spec-status <機能名>` で現在地と次にやることを確認できます。

---

## 1. 概念モデル

**押さえておきたい 3 点**

1. **feature と spec は同じものを指します。** `/kiro-spec-init` で決めた機能名（例: `password-reset`）が、そのまま `.kiro/specs/password-reset/` というディレクトリ名と、`spec.json` の `feature_name` になります。spec は、1 つの feature について書いた文書一式のことです。
2. **要件 ID は「受け入れ基準」の番号です。** `requirements.md` は「Requirement 1, 2 …（要件のまとまり）」の下に「受け入れ基準 1.1, 1.2 …」を持ちます。design や tasks が参照するのは、この `N.M` です。
3. **要件 ID とタスク ID は同じ形をしています。** `_Requirements: 1.2_` の「1.2」は受け入れ基準の番号、「タスク 1.2」はサブタスクの番号です。会話やレビューでは「要件 1.2」「タスク 1.2」と言い分けてください。

### 1.1 何が何に含まれるか

```mermaid
flowchart TB
    subgraph Project["プロジェクト（リポジトリ）"]
        direction TB
        subgraph Steering[".kiro/steering/ … steering（全 spec 共通の前提知識）"]
            direction LR
            Core["product.md・tech.md・structure.md"]
            Custom["カスタム<br/>api-standards.md など"]
            Roadmap["roadmap.md<br/>複数 spec に分けたときだけ"]
        end
        subgraph Spec[".kiro/specs/機能名/ … spec（＝1 つの feature）"]
            direction LR
            SpecJson["spec.json<br/>状態と承認<br/>ここを書き換えて承認する"]
            Req["requirements.md<br/>何を作るか"]
            Des["design.md<br/>どう作るか"]
            Tasks["tasks.md<br/>どの順で作るか"]
            Req --> Des --> Tasks
        end
        Code[("ソースコード<br/>タスクを 1 つずつ実装してコミット")]
    end
    Steering -. 前提として参照 .-> Spec
    Roadmap -. spec を依存順に並べる .-> Spec
    Tasks --> Code
    style Roadmap stroke-dasharray: 5 5
```

- steering はプロジェクトに 1 セット、spec は機能の数だけあります。
- `roadmap.md`（点線）は、discovery で「複数の spec に分ける」と判定されたときだけ作られます。

### 1.2 具体例でたどるつながり

5 章の「パスワード再設定機能」で、要件がコミットになるまでをたどります。図の `_Boundary: TokenService_` は、そのタスクが担当する設計上のコンポーネント（＝作業してよい範囲、**境界**）を示す印です。

```mermaid
flowchart LR
    AC["requirements.md<br/>受け入れ基準 1.1<br/>登録済みメールなら<br/>30 分有効のリンクを送る"]
    Comp["design.md<br/>TokenService<br/>token.ts"]
    Task["tasks.md<br/>タスク 2.1<br/>リンク発行フロー"]
    Commit["コミット<br/>feat(password-reset):<br/>リンク発行フロー"]
    AC -->|このコンポーネントが満たす| Comp
    AC -->|#95;Requirements: 1.1#95;| Task
    Comp -->|#95;Boundary: TokenService#95;| Task
    Task -->|/kiro-impl が実装| Commit
```

レビューでは、このコミットが受け入れ基準 1.1 を満たしているか、`TokenService` の範囲からはみ出していないかを確認します。

### 1.3 用語集

**ファイルにまつわる用語**

| 用語 | 意味 | 置き場所 |
|---|---|---|
| steering | すべての spec が前提にする知識（目的、技術、構成ルール、領域別の規約） | `.kiro/steering/*.md`（例: [product.md](examples/.kiro/steering/product.md)、[tech.md](examples/.kiro/steering/tech.md)、[structure.md](examples/.kiro/steering/structure.md)） |
| roadmap | 複数の spec に分けるときの全体計画。spec を依存順に並べ、終わったものに `[x]` を付ける | `.kiro/steering/roadmap.md`（[例](examples/.kiro/steering/roadmap.md)） |
| feature / spec | 1 つの機能と、それについての文書一式。機能名＝ディレクトリ名 | `.kiro/specs/<機能名>/`（[例](examples/.kiro/specs/password-reset/)） |
| spec.json | spec の状態（`phase`）と承認（`approvals`）。要件と設計は、ここを書き換えて承認する | `.kiro/specs/<機能名>/spec.json`（[例](examples/.kiro/specs/password-reset/spec.json)） |
| requirements | 何を作るか（WHAT）。ユーザーから見た振る舞い | `requirements.md`（[例](examples/.kiro/specs/password-reset/requirements.md)） |
| 受け入れ基準 | EARS 形式（下記）で書いた、検証できる振る舞い。番号 `N.M` が要件 ID になる | `requirements.md` の各 Requirement の下 |
| design | どう作るか（HOW）。境界、コンポーネント、ファイル構成 | `design.md`（[例](examples/.kiro/specs/password-reset/design.md)） |
| tasks | どの順で作るか。サブタスクを並べた実装計画 | `tasks.md`（[例](examples/.kiro/specs/password-reset/tasks.md)） |
| サブタスク | 1〜3 時間の実行単位。番号 `N.M`（要件 ID と同じ形）。`_Requirements:_` と `_Boundary:_` を持つ | `tasks.md` |
| コード（コミット） | `/kiro-impl` がサブタスク 1 つにつき 1 コミットずつ作る | リポジトリ |

**進め方にまつわる用語**

| 用語 | 意味 |
|---|---|
| EARS 形式 | 要件を「When（〜したとき）… the（システム）shall（〜する）」のような決まった型で書く方式。曖昧さを減らし、テストに落としやすくする。`When`・`If`・`shall` などのキーワードは英語のまま書き、それ以外を日本語で書く |
| Boundary（境界） | 「この spec・このコンポーネントが責任を持つ範囲」。design.md の `Boundary Commitments` で決め、tasks.md の `_Boundary:_` で各タスクに割り当てる。範囲外を触るとレビューで指摘される |
| パス（A〜E） | `/kiro-discovery` が決める進め方の種類。2 章を参照 |
| レビューゲート | requirements・design・tasks を書き出す前に、コマンド自身が行う自己チェック。問題があれば自分で直す（最大 2 回）。`-y` を付けても省略されない |
| GO / NO-GO | 検証コマンド（`/kiro-validate-design`、`/kiro-validate-impl`）の判定。GO＝次へ進んでよい、NO-GO＝直してからやり直す |

brief、research などその他のファイルは、3 章の早見表と [skills.md](skills.md) を参照してください。

---

## 2. メインループ（全体図）

実線の矢印が通常の流れ、点線の矢印が戻り道（ループ）です。🧑 は人間が判断するポイントを表します。

```mermaid
flowchart TD
    Idea([アイデア・依頼]) --> Disc["/kiro-discovery"]
    Steer["/kiro-steering<br/>/kiro-steering-custom"] -. 前提知識として参照 .-> Disc

    Disc -->|🧑 進め方を確認| Route{パス判定}
    Route -->|A: 既存 spec を拡張| Req
    Route -->|B: spec 不要| Direct([直接実装])
    Route -->|C: spec 1 つ| Init["/kiro-spec-init"]
    Route -->|D/E: 複数 spec・roadmap の順に 1 つずつ| Init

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
    G3 --> Impl["/kiro-impl<br/>4 章参照"]
    Impl --> VI["/kiro-validate-impl"]
    VI -->|GO| Done([機能完成])
    VI -. NO-GO .-> Impl

    Des -. 要件に欠落 .-> Req
    Tasks -. 要件・設計に欠落 .-> Des
    Impl -. STOP_FOR_HUMAN<br/>計画の見直し .-> Tasks
    Done -. 次の機能 .-> Disc
    Done -. コードが変わったら Sync .-> Steer
```

**パス判定**：`/kiro-discovery` は依頼の大きさを見て、次のどの進め方にするかを提案します。

| パス | どんなとき | 次にやること |
|---|---|---|
| A | 既存の spec の範囲内に収まる | その spec の `/kiro-spec-requirements` から更新する |
| B | バグ修正や設定変更など、spec がいらない | そのまま実装する |
| C | 新しい機能で、spec 1 つに収まる | `/kiro-spec-init` から始める（いちばん基本の流れ） |
| D | 大きくて複数の spec に分けるべき | `roadmap.md` を作り、spec を 1 つずつ作る |
| E | 既存 spec の拡張・新しい spec・直接実装が混ざっている | D と同様に、分けて順に進める |

**ループのまとめ**

| ループ | どこから → どこへ | きっかけ |
|---|---|---|
| 欠落差し戻し | design → requirements、tasks → design | 各フェーズのレビューゲート（1.3 参照）で、前のフェーズにあるべき情報が欠けていると分かったとき（その状態のまま書き進めずに止まる） |
| 設計レビュー | validate-design → design | GO/NO-GO 判定が NO-GO |
| タスク内ループ | impl の内部 | レビューで差し戻されたら実装し直す（最大 2 回）→ それでもだめなら原因調査（debug、最大 2 ラウンド）。4 章参照 |
| 計画の見直し | impl → tasks | 原因調査の結果が `STOP_FOR_HUMAN`（人間の判断が必要）だった。タスクの順序や分け方に問題があるとき |
| 最終検証 | validate-impl → impl | NO-GO（修正は最大 3 回まで） |
| 次の機能 | 完成 → discovery | `roadmap.md` に次の spec が残っているとき（もう一度 discovery を実行して続きから進める） |
| steering 同期 | 完成 → steering | コードに新しいパターンが増えたとき（`/kiro-steering` は既存ファイルがあると自動で Sync モードになり、コードとのずれを調べて steering に追記する） |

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

「順」は実行する順番です。「できあがるもの」のリンクから、[サンプル](examples/README.md)の現物を開けます。「任意」の行は、必要なときだけ実行するコマンドです。

| 順 | コマンド | 主な入力 | できあがるもの | spec.json の変化 | 🧑 人間がやること |
|---|---|---|---|---|---|
| 0 | `/kiro-steering` | ソースコード、README、設定ファイル | [`steering/product.md`](examples/.kiro/steering/product.md)、[`tech.md`](examples/.kiro/steering/tech.md)、[`structure.md`](examples/.kiro/steering/structure.md) | — | 生成された steering を読んで確認する |
| 任意 | `/kiro-steering-custom` | 領域名（実行後に質問される）、ソースコード | `steering/<名前>.md` | — | 領域を答える |
| 1 | `/kiro-discovery <アイデア>` | アイデア文、既存 spec 一覧、steering | [`specs/<機能名>/brief.md`](examples/.kiro/specs/password-reset/brief.md)、（複数 spec なら）[`steering/roadmap.md`](examples/.kiro/steering/roadmap.md) | — | 質問に 1 問ずつ答え、進め方と方式を選ぶ |
| 2 | `/kiro-spec-init <説明>` | 説明文または `brief.md` | [`spec.json`](examples/.kiro/specs/password-reset/spec.json)、`requirements.md`（説明欄だけが入った雛形） | `phase: initialized` | 説明が足りなければ質問に答える |
| 3 | `/kiro-spec-requirements <機能名>` | `requirements.md` の説明欄、`brief.md`、steering | [`requirements.md`](examples/.kiro/specs/password-reset/requirements.md)（EARS 形式の要件） | `requirements-generated` | **要件を読んで承認する** |
| 任意 | `/kiro-validate-gap <機能名>` | `requirements.md`、既存コード | [`research.md`](examples/.kiro/specs/password-reset/research.md) に追記（既存コードとの差の分析、実装案 A/B/C） | — | 読んで設計の参考にする |
| 4 | `/kiro-spec-design <機能名> [-y]` | 承認済みの `requirements.md`、`research.md`、steering | [`design.md`](examples/.kiro/specs/password-reset/design.md)、[`research.md`](examples/.kiro/specs/password-reset/research.md) | `design-generated` | **設計を読んで承認する** |
| 任意 | `/kiro-validate-design <機能名>` | `requirements.md`、`design.md` | （チャットに表示）指摘 3 件以内と GO/NO-GO | — | 議論して直すかどうかを決める |
| 5 | `/kiro-spec-tasks <機能名> [-y] [--sequential]` | 承認済みの `requirements.md` と `design.md` | `tasks.md` | `tasks-generated` → 承認すると `tasks.approved: true` | **最後の質問に答えてタスクを承認する** |
| 6 | `/kiro-impl <機能名> [番号] [--review ...]` | 承認済みの `tasks.md`、要件、設計、steering | 実装コードとテスト、[`tasks.md`](examples/.kiro/specs/password-reset/tasks.md) の `[x]`、タスクごとのコミット | — | Blocked（自動では解決できず保留になったタスク）や STOP_FOR_HUMAN（人間の判断待ちで停止）に対応する |
| 7 | `/kiro-validate-impl <機能名>` | spec 一式、コード、テスト結果 | （チャットに表示）Validation Report: GO / NO-GO / MANUAL_VERIFY_REQUIRED（自動では確かめきれず、人の確認が必要） | — | 判定に応じて次の行動を決める |
| いつでも | `/kiro-spec-status <機能名>` | spec 一式 | （チャットに表示）進捗レポート | — | — |

**注意点**

- `/kiro-spec-design` と `/kiro-spec-tasks` は、前のフェーズが承認されていないと **止まります**。0 章の「承認のしかた」を参照してください。
- `-y` を付けても、各コマンド内部の自己レビュー（レビューゲート）は省略されません。省けるのは人間の承認だけです。
- `spec.json` には `ready_for_implementation` という項目がありますが、v3.1.0 ではどのスキルもこの値を更新しません（常に `false` のままです）。実装に進めるかどうかは `approvals.tasks.approved` で判断します。

---

## 4. `/kiro-impl` の内部ループ

先にこの章で使う言葉を押さえておきます。

- **自律モード／手動モード**：`/kiro-impl <機能名>` のようにタスク番号を付けないと自律モードになり、残りのタスクを最後まで自動で進めます。`/kiro-impl <機能名> 1.1,1.2` のように番号を付けると手動モードになり、指定したタスクだけを今の会話の中で実装します。
- **サブエージェント**：Claude が仕事ごとに立ち上げる別の Claude です。それまでの会話を持たない状態で、渡された 1 つの仕事だけをします。下の「実装担当」「レビュー担当」「デバッグ担当」はそれぞれ別のサブエージェントなので、実装した本人が自分の実装をレビューすることはありません。
- **TDD（テスト駆動開発）**：先にテストを書いてから実装する進め方です。RED（まだ実装がないので失敗するテストを書く）→ GREEN（テストが通る最小限の実装をする）→ REFACTOR（動作を変えずにコードを整える）の順に進めます。
- **Implementation Notes**：`tasks.md` の末尾にある欄です。実装中に分かった注意点を書き足し、次のタスクの担当に引き継ぎます。
- **`(P)`**：tasks.md でタスク名の前に付く印で、「ほかのタスクと並行して進められる」という意味です。ただし実装は、git の衝突を避けるため 1 つずつ順に行います。

自律モードでは、タスク 1 つごとに次のサイクルを回します。

```mermaid
flowchart TD
    Pick["tasks.md から次の未完了タスクを選ぶ"] --> Imp["実装担当<br/>TDD: RED → GREEN → REFACTOR"]
    Imp -->|READY_FOR_REVIEW| Rev["レビュー担当<br/>kiro-review"]
    Imp -->|BLOCKED / NEEDS_CONTEXT| Dbg["デバッグ担当<br/>kiro-debug"]
    Rev -->|APPROVED| Ver["kiro-verify-completion<br/>今のコードで改めて確認"]
    Rev -. REJECTED 1〜2 回目 .-> Imp
    Rev -->|REJECTED 3 回目| Dbg
    Dbg -. RETRY_TASK .-> Imp
    Dbg -->|BLOCK_TASK| Blk["tasks.md に #95;Blocked:#95; を記録<br/>次のタスクへ"]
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

---

## 5. 具体例：「パスワード再設定機能」を作る

既存の Web アプリに、パスワード再設定機能を追加する流れを順に追います。ファイルの中身は、各テンプレートの形式に沿った **例** です。各 Step の「📄 サンプル」から、抜粋ではない完全なファイルを開けます（[examples/](examples/README.md)）。

### Step 0 — steering を用意する（最初の 1 回だけ）

```text
/kiro-steering
```

→ `.kiro/steering/tech.md` などができます。例えば次のような内容です。

📄 サンプル: [product.md](examples/.kiro/steering/product.md)、[tech.md](examples/.kiro/steering/tech.md)、[structure.md](examples/.kiro/steering/structure.md)

```markdown
## Core Technologies
- Next.js 15 (App Router) / TypeScript strict
- メール送信は既存の MailService 経由
```

### Step 1 — 何を spec にするか決める

```text
/kiro-discovery パスワードを忘れたユーザーが自分で再設定できるようにしたい
```

→ 1 問ずつ質問されます（誰が困っているか、範囲外は何か、など）。spec 1 つで済む（2 章のパス C）と判定されると、次のファイルができます。

📄 サンプル: [brief.md](examples/.kiro/specs/password-reset/brief.md)（パス D になった場合の例: [roadmap.md](examples/.kiro/steering/roadmap.md)）

```markdown
# .kiro/specs/password-reset/brief.md
## Problem
パスワードを忘れたユーザーはサポートへの問い合わせが必要で、平均 1 日待たされる
## Scope
- **In**: メールでの再設定リンク発行、新パスワードの設定
- **Out**: SMS 認証、管理者による強制リセット
```

### Step 2 — spec を初期化する

```text
/kiro-spec-init password-reset
```

→ `spec.json`（`"phase": "initialized"`、`"language": "ja"`）と、説明欄だけの `requirements.md` ができます。

📄 サンプル: [spec.json](examples/.kiro/specs/password-reset/spec.json)（サンプルは実装途中の状態なので、`phase` と `approvals` は先まで進んでいます）

### Step 3 — 要件を作る

```text
/kiro-spec-requirements password-reset
```

→ `requirements.md` に EARS 形式の要件が入ります。`When`・`If`・`shall` などのキーワードは英語のまま残り、残りの部分が日本語で書かれます（1.3 の用語集を参照）。受け入れ基準の 1 番目が「要件 1.1」、2 番目が「要件 1.2」です。

📄 サンプル: [requirements.md](examples/.kiro/specs/password-reset/requirements.md)、[research.md](examples/.kiro/specs/password-reset/research.md)（`/kiro-validate-gap` の結果を含む）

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

→ `design.md` ができます。境界（この spec が持つもの・持たないもの）、ファイル構成の計画、コンポーネント、要件番号との対応表などが入ります。

📄 サンプル: [design.md](examples/.kiro/specs/password-reset/design.md)

```markdown
## Boundary Commitments
### This Spec Owns
- 再設定トークンの発行・検証・失効
### Out of Boundary
- メール送信の仕組み自体（既存 MailService を利用）
## File Structure Plan
- `src/features/password-reset/token.ts` — トークン生成と検証
- `src/app/reset-password/page.tsx` — 新パスワード入力画面
## Components and Interfaces
### TokenService
- 再設定トークンの発行・検証・失効を担う（`token.ts`）
- Requirements: 1.1, 1.2
```

🧑 確認して `approvals.design.approved` を `true` にします（任意で `/kiro-validate-design password-reset` によるレビューも挟めます）。

### Step 5 — タスクに分解する

```text
/kiro-spec-tasks password-reset
```

→ `tasks.md` ができ、最後に「承認しますか？」と聞かれます。

📄 サンプル: [tasks.md](examples/.kiro/specs/password-reset/tasks.md)

```markdown
- [ ] 1. 基盤: トークン保存用のスキーマとテスト環境
- [ ] 1.1 再設定トークンを保存できるようにする
  - トークン・有効期限・使用済みフラグを保持する
  - マイグレーション適用後、テストからトークンを保存・取得できる
  - _Requirements: 1.1_
- [ ] 2. コア機能
- [ ] 2.1 (P) リンク発行フロー
  - _Boundary: TokenService_
  - _Requirements: 1.1, 1.3_
```

`1.`・`2.` は作業のまとまり、`1.1`・`2.1` が実際に実装するサブタスクです。`_Requirements:_` はそのタスクが満たす要件の番号、`_Boundary:_` は担当するコンポーネント、`(P)` は並行して進められるという印です。

🧑 「はい」と答えると `approvals.tasks.approved: true` になります。

### Step 6 — 実装する

```text
/kiro-impl password-reset
```

→ タスク 1 つごとに「テストを書く → 実装する → レビュー → コミット」を繰り返します。コミットメッセージの例は `feat(password-reset): 再設定トークンを保存できるようにする` です。完了したタスクには `tasks.md` で `[x]` が付きます。

📄 サンプル: [tasks.md](examples/.kiro/specs/password-reset/tasks.md)（1.1 と 2.1 が完了し、末尾の `Implementation Notes` に 2 行追記された状態）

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

GO なら完成です。新しく増えたパターンを記録するため、必要に応じて `/kiro-steering` を実行して steering を同期します。

---

## 6. `spec.json` の状態遷移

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

`spec.json` で実際に書き換わる項目は次のとおりです（図の `tasks_approved` と `implementing` は説明のための状態で、`phase` の値には存在しません）。`approvals` の列は「generated（ファイルができたか）/ approved（承認されたか）」の順に書いています。

| タイミング | `phase` | `approvals.requirements` | `approvals.design` | `approvals.tasks` |
|---|---|---|---|---|
| init 直後 | `initialized` | generated: false / approved: false | false / false | false / false |
| requirements 完了 | `requirements-generated` | **true** / false | false / false | false / false |
| 🧑 要件を承認 | 〃 | true / **true**（手で書き換え、または次のコマンドに `-y`） | 〃 | 〃 |
| design 完了 | `design-generated` | true / true | **true** / false | false / false |
| 🧑 設計を承認 | 〃 | 〃 | true / **true**（手で書き換え、または次のコマンドに `-y`） | 〃 |
| tasks 完了 | `tasks-generated` | true / true | true / true | **true** / false |
| 🧑 タスクを承認 | 〃 | 〃 | 〃 | true / **true** |
