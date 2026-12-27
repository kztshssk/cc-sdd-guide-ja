# Roadmap

## Overview
TaskBoard のアカウントの安全性を高める。パスワード再設定（spec `password-reset`、実装済み）に続き、ログイン時の 2 段階認証と、利用者が自分のログイン履歴を確認できる機能を追加する。どちらも「サポートに頼らず利用者が自分で守れる」という product.md の方針に沿う。

## Approach Decision
- **Chosen**: 認証アプリ（TOTP）による 2 段階認証と、ログイン履歴の画面を、別々の spec として順に作る
- **Why**: 2 段階認証はログイン処理そのものを変えるため影響が大きい。ログイン履歴はその結果（成功・失敗・2 段階認証の有無）を記録するだけなので、後から独立して作れる
- **Rejected alternatives**: SMS による 2 段階認証（送信費用と、SIM の乗っ取りへの弱さのため不採用）、1 つの spec にまとめる案（タスクが 20 を超え、レビューの単位が大きくなりすぎるため不採用）

## Scope
- **In**: TOTP による 2 段階認証の設定・解除・ログイン時の確認、復旧コード、ログイン履歴の記録と表示
- **Out**: SMS 認証、管理者による他人のログイン履歴の閲覧、不審なログインの自動検知

## Constraints
- 既存のセッションの仕組み（DB に保存するセッション ID と HttpOnly Cookie）を変えずに組み込む
- メールでの通知は MailService 経由で送る

## Boundary Strategy
- **Why this split**: 2 段階認証は「ログインを通すかどうか」の判定を持ち、ログイン履歴は「起きたことの記録と表示」だけを持つ。判定と記録を分けることで、片方を変えてももう片方の再検証が小さく済む
- **Shared seams to watch**: ログイン処理が発行するイベント（成功・失敗・2 段階認証の要求）の形。`login-history` はこれを受け取るだけにする

## Specs (dependency order)
- [ ] two-factor-auth -- 認証アプリ（TOTP）による 2 段階認証の設定とログイン時の確認. Dependencies: none
- [ ] login-history -- ログインの成功・失敗の記録と、利用者向けの履歴画面. Dependencies: two-factor-auth
