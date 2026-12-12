# UserSessionRepository

定義: [domains/account.md#UserSessionRepository](../../domains/account.md#usersessionrepository)。セッションの `userId` の利用者（u1・u2）は、呼び出し側が担保する前提として、各行の前に `UserRepository.insert` で加えてある

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-ports-userSessionRepository-01 | セッションなし | `insert(S: tokenHash h1, userId u1, createdAt 2026-01-01T10:00Z)` | `find(h1)` が S と全フィールドが同じセッションを返す |
| TC-ports-userSessionRepository-02 | セッションなし | `find(h1)` | null |
| TC-ports-userSessionRepository-03 | `insert` で u1 のセッション h1 と h2 を加えてある | `delete(h1)` | 成功する。`find(h1)` が null、`find(h2)` がセッションを返す |
| TC-ports-userSessionRepository-04 | セッションなし | `delete(h1)` | エラーなく成功する |
| TC-ports-userSessionRepository-05 | `insert` で u1 のセッション h1・h2、u2 のセッション h3 を加えてある | `deleteByUser(u1)` | 2 を返す。`find(h1)` と `find(h2)` が null、`find(h3)` がセッションを返す |
| TC-ports-userSessionRepository-06 | `insert` で u2 のセッション h1 を加えてある | `deleteByUser(u1)` | 0 を返す。`find(h1)` がセッションを返す |
| TC-ports-userSessionRepository-07 | `insert` で u1 のセッション h1 を加えてある | `deleteByUser(u1)` の直後に `find(h1)` | null |
