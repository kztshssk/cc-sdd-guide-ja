# cc-sdd-guide-ja

[cc-sdd](https://github.com/gotalab/cc-sdd)（v3.1.0、Claude Code Skills 版）を使った仕様駆動開発（Spec-Driven Development）を、チームで使い始める人向けに日本語で解説する資料です。

## 中身

| ファイル | 内容 |
|---|---|
| [docs/workflow.md](docs/workflow.md) | 作業ループのガイド。どのコマンドを打てば、何を入力にして、何ができあがるか。概念モデル、用語集、具体例つき |
| [docs/workflow.html](docs/workflow.html) | 上のガイドの操作できる HTML 版（コマンドをクリックすると入出力の詳細が開く）。ダウンロードしてブラウザで開く |
| [docs/skills.md](docs/skills.md) | cc-sdd がインストールする 17 スキル、テンプレート、`CLAUDE.md` の解説 |
| [docs/installation.md](docs/installation.md) | インストール手順と CLI オプション |
| [docs/examples/](docs/examples/README.md) | cc-sdd が生成するファイル（steering、spec 一式、roadmap）のサンプル。`docs/examples/html/` にブラウザ用の HTML 版 |

はじめて読む場合は、[docs/workflow.md](docs/workflow.md) の 0 章「はじめに」から読んでください。

## cc-sdd 本体について

このリポジトリには cc-sdd 本体（`.claude/skills/kiro-*`、`.kiro/settings/templates/`、`CLAUDE.md`）は含めていません。手元で試す場合は、次のコマンドでインストールしてください（詳しくは [docs/installation.md](docs/installation.md)）。

```bash
npx cc-sdd@latest --claude-skills --lang ja
```

資料の内容は cc-sdd v3.1.0 のスキル定義（`SKILL.md`）とテンプレートにもとづいています。cc-sdd は MIT License で公開されています。
