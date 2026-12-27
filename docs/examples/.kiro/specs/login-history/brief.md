# Brief: login-history

## Problem
利用者は、自分のアカウントに身に覚えのないログインがあっても気づく手段がない。2 段階認証を入れても、突破を試みられているかどうかが分からない。

## Current State
ログインの成功・失敗はサーバーのログに出るだけで、利用者は見られない。

## Desired Outcome
利用者が設定画面で、直近 90 日のログイン履歴（日時、成功・失敗、2 段階認証の有無、おおよその場所と端末）を確認できる。

## Approach
ログイン処理が出すイベントを受け取って記録するだけにし、ログイン処理そのものには手を入れない。表示は設定画面に 1 ページ追加する。

## Scope
- **In**: ログインの成功・失敗の記録、利用者向けの履歴画面、90 日を過ぎた記録の削除
- **Out**: 不審なログインの自動検知と通知、管理者による他人の履歴の閲覧

## Boundary Candidates
- ログインイベントの記録
- 履歴の表示
- 古い記録の削除

## Out of Boundary
- ログインを通すかどうかの判定（ログイン処理と `two-factor-auth` が担当）

## Upstream / Downstream
- **Upstream**: ログイン処理と `two-factor-auth` が出すイベント
- **Downstream**: 将来の不審ログイン検知

## Existing Spec Touchpoints
- **Extends**: なし
- **Adjacent**: `two-factor-auth`（イベントの形を合わせる）

## Constraints
- IP アドレスはそのまま表示せず、おおよその地域だけを表示する
- 記録の失敗でログインそのものを失敗させない
