# Brief: two-factor-auth

## Problem
パスワードが漏れると、第三者がそのままアカウントにログインできてしまう。チームのタスクには取引先名や納期などの社外秘の情報が含まれるため、管理者から 2 段階認証を求める声が上がっている。

## Current State
ログインはメールアドレスとパスワードだけで完結する。パスワード再設定（`password-reset`）はあるが、ログインそのものを守る仕組みはない。

## Desired Outcome
利用者が希望すれば、ログイン時にパスワードに加えて認証アプリの 6 桁のコードを求められる。スマートフォンをなくしても、復旧コードでログインを回復できる。

## Approach
TOTP（RFC 6238）方式の認証アプリ（Google Authenticator など）を使う。設定画面で QR コードを表示し、確認コードの入力で有効化する。有効化時に、1 回だけ使える復旧コードを 10 個発行する。

## Scope
- **In**: 2 段階認証の有効化・無効化、ログイン時のコード確認、復旧コードの発行と使用
- **Out**: SMS 認証、管理者による 2 段階認証の強制、ハードウェアキー（WebAuthn）

## Boundary Candidates
- 2 段階認証の設定（秘密鍵の保存、有効・無効の状態）
- ログイン時のコード確認（パスワード確認のあとに挟む段階）
- 復旧コードの発行と使用

## Out of Boundary
- ログイン履歴の記録と表示（`login-history` が担当）
- パスワード再設定の流れ（`password-reset` が担当）

## Upstream / Downstream
- **Upstream**: 既存のログイン処理とセッションの仕組み
- **Downstream**: `login-history`（2 段階認証の成功・失敗を記録する）

## Existing Spec Touchpoints
- **Extends**: なし
- **Adjacent**: `password-reset`（再設定後のログインでも 2 段階認証を求める）

## Constraints
- セッションの仕組みは変えない。パスワード確認後、コード確認が終わるまでは「仮ログイン」の状態として扱う
- TOTP の秘密鍵は暗号化して保存する
