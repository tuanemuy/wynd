# SessionRepository

定義: [domains/account.md#SessionRepository](../../domains/account.md#sessionrepository)

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-ports-sessionRepository-01 | セッションなし | `insert(S: tokenHash h1, subject user u1, createdAt 2026-01-01T10:00Z, expiresAt 2027-01-01T10:00Z)` | `find(h1)` が S と全フィールドが同じセッションを返す |
| TC-ports-sessionRepository-02 | セッションなし | `insert(S: tokenHash h1, subject owner（identity { provider "instagram", accountId "17841400000000001" }, handle "cafe_wynd"）, createdAt 10:00, expiresAt 22:00)` の後、`find(h1)` | S と全フィールドが同じセッション（`OwnerActor` の identity と handle を含む） |
| TC-ports-sessionRepository-03 | セッションなし | `find(h1)` | null |
| TC-ports-sessionRepository-04 | `insert` で h1 のセッション（expiresAt 2020-01-01T10:00Z、すでに過ぎた日時）を加えてある | `find(h1)` | expiresAt 2020-01-01T10:00Z のセッションを返す |
| TC-ports-sessionRepository-05 | `insert` で h1 と h2 のセッションを加えてある | `delete(h1)` | 成功する。`find(h1)` が null、`find(h2)` がセッションを返す |
| TC-ports-sessionRepository-06 | セッションなし | `delete(h1)` | エラーなく成功する |
| TC-ports-sessionRepository-07 | `insert` で u1 のセッション h1・h2、u2 のセッション h3、店の人のセッション h4 を加えてある | `deleteByUser(u1)` | 2 を返す。`find(h1)` と `find(h2)` が null、`find(h3)` と `find(h4)` がセッションを返す |
| TC-ports-sessionRepository-08 | `insert` で u2 のセッション h1 を加えてある | `deleteByUser(u1)` | 0 を返す。`find(h1)` がセッションを返す |
| TC-ports-sessionRepository-09 | `insert` で、利用者のセッション h1（expiresAt 09:00）、店の人のセッション h2（expiresAt 09:59）、h3（expiresAt 10:00）、h4（expiresAt 10:01）を加えてある | `deleteExpired(10:00, 1000)` | 3 を返す。`find(h1)`・`find(h2)`・`find(h3)` が null、`find(h4)` がセッションを返す |
| TC-ports-sessionRepository-10 | `insert` で h1（expiresAt 11:00）を加えてある | `deleteExpired(10:00, 1000)` | 0 を返す。`find(h1)` がセッションを返す |
| TC-ports-sessionRepository-11 | セッションなし | `deleteExpired(10:00, 1000)` | 0 を返す |
| TC-ports-sessionRepository-12 | `insert` で h1（expiresAt 09:00）を加えてある | `deleteExpired(10:00, 1)` | 1 を返す。`find(h1)` が null |
| TC-ports-sessionRepository-13 | `insert` で expiresAt 09:00 のセッションを 3 件加えてある | `deleteExpired(10:00, 3)` | 3 を返す。3 件とも `find` が null |
| TC-ports-sessionRepository-14 | `insert` で expiresAt 09:00 のセッションを 4 件と、h9（expiresAt 11:00）を加えてある | `deleteExpired(10:00, 3)` を 2 回 | 1 回目が 3、2 回目が 1 を返す。期限の切れた 4 件とも `find` が null、`find(h9)` がセッションを返す |
| TC-ports-sessionRepository-15 | `insert` で expiresAt 09:00 のセッションを 1001 件加えてある | `deleteExpired(10:00, 1000)` を 2 回 | 1 回目が 1000、2 回目が 1 を返す |
| TC-ports-sessionRepository-16 | `insert` で u1 のセッション h1 を加えてある | `deleteByUser(u1)` の直後に `find(h1)` | null |
| TC-ports-sessionRepository-17 | `insert` で h1（expiresAt 09:00）を加えてある | `deleteExpired(10:00, 1001)` | 例外を投げる。`find(h1)` がセッションを返す |
