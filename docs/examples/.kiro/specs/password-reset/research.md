# Research & Design Decisions

## Summary
- **Feature**: `password-reset`
- **Discovery Scope**: Extension
- **Key Findings**:
  - 既存の MailService はテンプレート名と宛先を渡すだけで送信でき、そのまま流用できる
  - セッションは `sessions` テーブルで管理されており、ユーザー単位の一括削除関数がすでにある
  - トークンは平文で保存せず、ハッシュ値だけを保存すれば、DB が漏えいしてもリンクを再現できない

## Research Log

### 既存コードとのギャップ（/kiro-validate-gap の結果）
- **Context**: 要件 1.1〜2.4 を、既存コードでどこまで満たせるかを確認した
- **Sources Consulted**: `src/lib/mail/mail-service.ts`、`src/features/auth/session.ts`、`prisma/schema.prisma`
- **Findings**:
  - メール送信（1.1）: `MailService.send(template, to, params)` で対応できる。新しいテンプレート `password-reset` の追加だけが必要
  - トークンの保存（1.1、1.3、2.1）: 該当するテーブルがない。新しく作る必要がある
  - ログイン状態の終了（2.4）: `revokeAllSessions(userId)` が既存。そのまま使える
  - パスワードの規則（2.3）: 登録画面の Zod スキーマ `passwordSchema` を共通化すれば流用できる
- **Implications**: 実装案は「C. 既存を活かしつつ、トークン部分だけ新しく作る」が最も小さい。工数 M、リスク Low

### トークンの生成と保存方式
- **Context**: リンクに含めるトークンを、推測されず、漏えいしても悪用されにくい形で扱う必要がある
- **Sources Consulted**: OWASP Forgot Password Cheat Sheet、Node.js `crypto` のドキュメント
- **Findings**:
  - `crypto.randomBytes(32)` で生成し、URL には base64url で載せる
  - DB には SHA-256 のハッシュ値だけを保存する
- **Implications**: 検証時は、受け取ったトークンをハッシュ化して照合する

## Architecture Pattern Evaluation

| Option | Description | Strengths | Risks / Limitations | Notes |
|--------|-------------|-----------|---------------------|-------|
| 署名付き URL（JWT） | DB に保存せず、署名で正当性を確認する | テーブルが不要 | 使用済みにできず、要件 1.3・2.1 を満たせない | 不採用 |
| DB 保存トークン | ハッシュ値をテーブルに保存して照合する | 失効・使用済みを管理できる | テーブルとマイグレーションが必要 | 採用 |

## Design Decisions

### Decision: `トークンは DB に保存し、ハッシュ値で照合する`
- **Context**: 要件 1.3（古いリンクの無効化）と 2.1（使用済みにする）を満たす必要がある
- **Alternatives Considered**:
  1. 署名付き URL（JWT） — 保存不要だが、発行後に無効化できない
  2. DB 保存トークン — 状態を管理できる
- **Selected Approach**: `password_reset_tokens` テーブルにハッシュ値・有効期限・使用日時を保存する
- **Rationale**: 無効化と使用済みの管理が要件に含まれているため
- **Trade-offs**: テーブルが 1 つ増えるが、既存の Prisma の運用に乗る
- **Follow-up**: 期限切れトークンの定期削除は、本 spec の範囲外として運用で扱う

## Risks & Mitigations
- 再設定リンクの大量要求によるメール送信の乱用 — 同じアドレスへの要求は 1 分に 1 回までに制限する
- 登録済みかどうかの推測 — 応答の内容と応答時間を、登録の有無で変えない

## References
- [OWASP Forgot Password Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html) — トークンの扱いと応答の統一
