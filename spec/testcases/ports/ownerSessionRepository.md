# OwnerSessionRepository

定義: [domains/account.md#OwnerSessionRepository](../../domains/account.md#ownersessionrepository)。O1 は `OwnerActor`（identity { provider "instagram", accountId "17841400000000001" }, handle "cafe_wynd"）。「セッション h1（expiresAt 09:00）」は `owner` O1、`createdAt` が `expiresAt` より前のセッション

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-ports-ownerSessionRepository-01 | セッションなし | `insert(S: tokenHash h1, owner O1, createdAt 10:00, expiresAt 22:00)` の後、`find(h1)` | S と全フィールドが同じセッション（`OwnerActor` の identity と handle を含む） |
| TC-ports-ownerSessionRepository-02 | セッションなし | `find(h1)` | null |
| TC-ports-ownerSessionRepository-03 | `insert` で h1（expiresAt 2020-01-01T10:00Z、すでに過ぎた日時）を加えてある | `find(h1)` | expiresAt 2020-01-01T10:00Z のセッションを返す |
| TC-ports-ownerSessionRepository-04 | `insert` で h2（expiresAt 09:59）、h3（expiresAt 10:00）、h4（expiresAt 10:01）を加えてある | `deleteExpired(10:00, 1000)` | 2 を返す。`find(h2)`・`find(h3)` が null、`find(h4)` がセッションを返す |
| TC-ports-ownerSessionRepository-05 | `insert` で h1（expiresAt 11:00）を加えてある | `deleteExpired(10:00, 1000)` | 0 を返す。`find(h1)` がセッションを返す |
| TC-ports-ownerSessionRepository-06 | セッションなし | `deleteExpired(10:00, 1000)` | 0 を返す |
| TC-ports-ownerSessionRepository-07 | `insert` で h1（expiresAt 09:00）を加えてある | `deleteExpired(10:00, 1)` | 1 を返す。`find(h1)` が null |
| TC-ports-ownerSessionRepository-08 | `insert` で expiresAt 09:00 のセッションを 3 件加えてある | `deleteExpired(10:00, 3)` | 3 を返す。3 件とも `find` が null |
| TC-ports-ownerSessionRepository-09 | `insert` で expiresAt 09:00 のセッションを 4 件と、h9（expiresAt 11:00）を加えてある | `deleteExpired(10:00, 3)` を 2 回 | 1 回目が 3、2 回目が 1 を返す。期限の切れた 4 件とも `find` が null、`find(h9)` がセッションを返す |
| TC-ports-ownerSessionRepository-10 | `insert` で expiresAt 09:00 のセッションを 1001 件加えてある | `deleteExpired(10:00, 1000)` を 2 回 | 1 回目が 1000、2 回目が 1 を返す |
| TC-ports-ownerSessionRepository-11 | `insert` で h1（expiresAt 09:00）を加えてある | `deleteExpired(10:00, 1001)` | 例外を投げる。`find(h1)` がセッションを返す |
