# Design Document

## Overview
**Purpose**: パスワードを忘れたユーザーに、サポートを介さずにログインを回復する手段を提供する。
**Users**: TaskBoard の登録ユーザーが、ログインできなくなったときに使う。
**Impact**: ログイン画面に再設定への導線を追加し、再設定トークンを保存するテーブルを 1 つ追加する。

### Goals
- 登録済みメールアドレスに、30 分有効の再設定リンクを送れる
- リンクから新しいパスワードを設定し、そのままログインできる
- 登録の有無を外部から推測できない

### Non-Goals
- SMS や秘密の質問による本人確認
- 管理者による強制リセット
- 期限切れトークンの定期削除（運用で扱う）

## Boundary Commitments

### This Spec Owns
- 再設定トークンの発行・検証・失効
- 新しいパスワードの検証と保存
- 再設定用の 2 画面（リンク要求画面、新パスワード入力画面）
- `password_reset_tokens` テーブル

### Out of Boundary
- メール送信の仕組み自体（既存 MailService を利用）
- ログイン処理とセッションの仕組み（既存の `revokeAllSessions` を呼ぶだけ）
- パスワードの規則の内容（既存の `passwordSchema` を使う）

### Allowed Dependencies
- `src/lib/mail/` の MailService
- `src/features/auth/` が公開する `revokeAllSessions`、`passwordSchema`、`hashPassword`
- `src/lib/db` の Prisma クライアント

### Revalidation Triggers
- MailService の送信インターフェースが変わったとき
- セッションの仕組みが変わったとき（2 段階認証の導入など）
- `passwordSchema` の規則が変わったとき

## Architecture

### Existing Architecture Analysis
- 機能ごとに `src/features/<機能名>/` に分け、画面は `src/app/` から呼ぶだけにする（steering/structure.md）
- メール送信は MailService 経由に限定されている（steering/tech.md）

### Architecture Pattern & Boundary Map

```mermaid
flowchart LR
    RequestPage[リンク要求画面] --> ResetService[PasswordResetService]
    ResetPage[新パスワード入力画面] --> ResetService
    ResetService --> TokenService
    ResetService --> Mail[MailService]
    ResetService --> Auth[auth 機能]
    TokenService --> DB[password_reset_tokens]
```

**Architecture Integration**:
- Selected pattern: 既存の feature-first 構成に、新しい機能モジュール `password-reset` を追加する
- Domain/feature boundaries: トークンの状態管理は TokenService だけが行い、画面からは直接触らない
- Existing patterns preserved: `app → features → lib` の依存方向
- New components rationale: トークンの状態管理を 1 か所に集めるため TokenService を分ける

### Technology Stack

| Layer | Choice / Version | Role in Feature | Notes |
|-------|------------------|-----------------|-------|
| Frontend / CLI | Next.js 15 App Router | 2 画面 | Server Action でフォームを送信 |
| Backend / Services | TypeScript / Node.js 22 | トークン発行と再設定 | `crypto.randomBytes` を使用 |
| Data / Storage | PostgreSQL 16 / Prisma | トークンの保存 | テーブルを 1 つ追加 |

## File Structure Plan

### Directory Structure
```
src/
├── features/password-reset/
│   ├── token.ts               # トークン生成と検証（TokenService）
│   ├── reset.ts               # 再設定の流れ全体（PasswordResetService）
│   ├── index.ts               # 画面から使う関数の公開
│   └── *.test.ts              # 各ファイルの単体テスト
└── app/
    ├── forgot-password/page.tsx   # リンク要求画面
    └── reset-password/page.tsx    # 新パスワード入力画面
```

### Modified Files
- `prisma/schema.prisma` — `PasswordResetToken` モデルを追加
- `src/app/login/page.tsx` — 「パスワードを忘れた場合」のリンクを追加
- `src/lib/mail/templates/` — `password-reset` テンプレートを追加

## Requirements Traceability

| Requirement | Summary | Components | Interfaces | Flows |
|-------------|---------|------------|------------|-------|
| 1.1 | 30 分有効のリンクを送信 | TokenService, PasswordResetService | `issueToken`, `requestReset` | リンク要求 |
| 1.2 | 未登録でも同じ画面 | PasswordResetService | `requestReset` | リンク要求 |
| 1.3 | 古いリンクを無効化 | TokenService | `issueToken` | リンク要求 |
| 2.1 | パスワード更新と使用済み化 | TokenService, PasswordResetService | `consumeToken`, `resetPassword` | 再設定 |
| 2.2 | 期限切れ・使用済みの案内 | TokenService | `verifyToken` | 再設定 |
| 2.3 | 規則違反の表示 | PasswordResetService | `resetPassword` | 再設定 |
| 2.4 | 既存ログイン状態の終了 | PasswordResetService | `resetPassword` | 再設定 |

## Components and Interfaces

| Component | Domain/Layer | Intent | Req Coverage | Key Dependencies (P0/P1) | Contracts |
|-----------|--------------|--------|--------------|--------------------------|-----------|
| TokenService | password-reset / Service | トークンの発行・検証・失効 | 1.1, 1.3, 2.1, 2.2 | Prisma (P0) | Service, State |
| PasswordResetService | password-reset / Service | 再設定の流れ全体 | 1.1, 1.2, 2.1, 2.3, 2.4 | TokenService (P0), MailService (P0), auth (P0) | Service |
| ForgotPasswordPage | app / UI | リンク要求フォーム | 1.2 | PasswordResetService (P0) | — |
| ResetPasswordPage | app / UI | 新パスワード入力フォーム | 2.2, 2.3 | PasswordResetService (P0) | — |

### password-reset / Service

#### TokenService

| Field | Detail |
|-------|--------|
| Intent | 再設定トークンの発行・検証・失効を担う（`token.ts`） |
| Requirements | 1.1, 1.3, 2.1, 2.2 |

**Responsibilities & Constraints**
- トークンの平文は発行時に 1 回だけ返し、DB にはハッシュ値だけを保存する
- 新しいトークンを発行するとき、同じユーザーの未使用トークンをすべて失効させる

**Contracts**: Service [x] / API [ ] / Event [ ] / Batch [ ] / State [x]

##### Service Interface
```typescript
interface TokenService {
  issueToken(userId: string): Promise<{ token: string; expiresAt: Date }>;
  verifyToken(token: string): Promise<Result<{ userId: string }, 'expired' | 'used' | 'not_found'>>;
  consumeToken(token: string): Promise<void>;
}
```
- Preconditions: `userId` は存在するユーザーである
- Postconditions: `issueToken` のあと、そのユーザーの有効なトークンは 1 つだけになる
- Invariants: 平文のトークンは DB に保存されない

#### PasswordResetService

| Field | Detail |
|-------|--------|
| Intent | リンク要求から新パスワード設定までの流れをまとめる（`reset.ts`） |
| Requirements | 1.1, 1.2, 2.1, 2.3, 2.4 |

**Contracts**: Service [x] / API [ ] / Event [ ] / Batch [ ] / State [ ]

##### Service Interface
```typescript
interface PasswordResetService {
  requestReset(email: string): Promise<void>;
  resetPassword(token: string, newPassword: string): Promise<Result<void, ResetError>>;
}
```
- `requestReset` は登録の有無にかかわらず同じ結果を返し、例外も投げない（1.2）

## Data Models

### Physical Data Model

| Column | Type | Notes |
|--------|------|-------|
| id | uuid | 主キー |
| user_id | uuid | `users.id` への外部キー |
| token_hash | char(64) | SHA-256 の 16 進表記。一意 |
| expires_at | timestamptz | 発行から 30 分後 |
| used_at | timestamptz | 使用済みなら日時、未使用なら NULL |

## Error Handling

### Error Categories and Responses
**User Errors** (4xx): 期限切れ・使用済みのリンク → 新しいリンクの要求を促す（2.2）。規則違反のパスワード → 満たしていない規則を表示（2.3）
**System Errors** (5xx): メール送信の失敗 → ログに記録し、利用者には登録済みの場合と同じ画面を表示する（1.2 を守るため）

## Testing Strategy

- Unit Tests: トークンの発行と失効、期限切れの判定、使用済みの判定、`requestReset` が未登録でも同じ結果を返すこと
- Integration Tests: リンク要求からメール送信まで、再設定後にセッションがすべて削除されること
- E2E/UI Tests: リンク要求 → メールのリンクを開く → 新パスワード設定 → ログイン

## Optional Sections

### Security Considerations
- トークンは 32 バイトの乱数。DB にはハッシュ値だけを保存する
- 同じメールアドレスへのリンク要求は 1 分に 1 回までに制限する
