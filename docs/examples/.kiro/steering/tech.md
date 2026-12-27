# Technology Stack

## Architecture

Next.js の App Router による単一の Web アプリケーション。画面とサーバー処理（Route Handler / Server Action）を同じリポジトリで管理し、データは PostgreSQL に保存する。外部サービスとの連携は `src/lib/` の共通モジュール経由に限定する。

## Core Technologies

- Next.js 15 (App Router) / TypeScript strict
- **Runtime**: Node.js 22
- **Database**: PostgreSQL 16（Prisma 経由でアクセス）
- メール送信は既存の MailService 経由

## Key Libraries

- **Prisma**: スキーマ定義とマイグレーション、DB アクセス
- **Zod**: 入力値の検証（フォームと API の両方で同じスキーマを使う）
- **bcrypt**: パスワードのハッシュ化

## Development Standards

### Type Safety
- TypeScript strict mode。`any` は使わない
- 外部から来る値はすべて Zod で検証してから型を付ける

### Code Quality
- ESLint（next/core-web-vitals）と Prettier
- 関数はサーバー専用（`server-only`）とクライアント用を分ける

### Testing
- 単体・結合テストは Vitest、E2E は Playwright
- DB を使うテストは、テストごとにトランザクションを巻き戻す

## Development Environment

### Required Tools
- Node.js 22、pnpm 9、Docker（ローカルの PostgreSQL 用）

### Common Commands
```bash
# Dev: pnpm dev
# Build: pnpm build
# Test: pnpm test
# E2E: pnpm test:e2e
```

## Key Technical Decisions

- メール送信は必ず `MailService`（`src/lib/mail/`）を通す。各機能から SMTP やメール配信 API を直接呼ばない
- 認証は自前のセッション（DB に保存するセッション ID と HttpOnly Cookie）。外部の認証サービスは使わない

---
_Document standards and patterns, not every dependency_
