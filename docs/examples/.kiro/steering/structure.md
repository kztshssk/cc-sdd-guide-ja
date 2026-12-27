# Project Structure

## Organization Philosophy

機能単位（feature-first）で整理する。1 つの機能に関するサーバー処理・型・テストは `src/features/<機能名>/` にまとめ、画面（ルーティング）だけを `src/app/` に置く。複数の機能から使う共通処理は `src/lib/` に置く。

## Directory Patterns

### Feature Modules
**Location**: `/src/features/<feature>/`  
**Purpose**: 機能ごとのビジネスロジック、DB アクセス、型、テスト  
**Example**: `src/features/auth/session.ts`、`src/features/auth/session.test.ts`

### Routes
**Location**: `/src/app/`  
**Purpose**: 画面と Route Handler。ロジックは持たず、`src/features/` を呼び出すだけにする  
**Example**: `src/app/login/page.tsx`

### Shared Libraries
**Location**: `/src/lib/`  
**Purpose**: メール送信、DB クライアント、ログなど、機能をまたいで使う基盤  
**Example**: `src/lib/mail/mail-service.ts`

## Naming Conventions

- **Files**: kebab-case（`mail-service.ts`）
- **Components**: PascalCase（`LoginForm`）
- **Functions**: camelCase、動詞から始める（`issueToken`）

## Import Organization

```typescript
import { prisma } from '@/lib/db'          // 共通基盤は絶対パス
import { hashPassword } from './password'  // 同じ機能内は相対パス
```

**Path Aliases**:
- `@/`: `src/`

## Code Organization Principles

- 依存の向きは `app → features → lib` の一方向。`lib` から `features` を import しない
- 機能どうしは直接 import せず、公開する関数を `src/features/<feature>/index.ts` にまとめる

---
_Document patterns, not file trees. New files following patterns shouldn't require updates_
