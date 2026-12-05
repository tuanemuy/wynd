# LoginLinkRepository

定義: [domains/account.md#LoginLinkRepository](../../domains/account.md#loginlinkrepository)

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-ports-loginLinkRepository-01 | リンクなし | `insert(L: tokenHash h1, email "a@example.com", requestedAt 10:00, expiresAt 10:15, pending)` | `find(h1)` が L と全フィールドが同じリンクを返す |
| TC-ports-loginLinkRepository-02 | リンクなし | `find(h1)` | null |
| TC-ports-loginLinkRepository-03 | `insert` で L（h1, pending）を加えてある | `markUsed(L を used（usedAt 10:05）にしたもの)` | ok を返す。`find(h1)` が used（usedAt 10:05）のリンクを返す |
| TC-ports-loginLinkRepository-04 | `insert` で L（h1, pending）を加え、`markUsed(L を used（usedAt 10:05）にしたもの)` で使用済みにしてある | `markUsed(L を used（usedAt 10:07）にしたもの)` | `AlreadyUsed` を返す。`find(h1)` の usedAt が 10:05 のまま |
| TC-ports-loginLinkRepository-05 | `insert` で L（h1, pending）を加えてある | `markUsed(L を used（usedAt 10:05）にしたもの)` と `markUsed(L を used（usedAt 10:06）にしたもの)` を同時に呼ぶ | 一方が ok、もう一方が `AlreadyUsed` を返す。`find(h1)` の usedAt が ok を返したほうの値 |
| TC-ports-loginLinkRepository-06 | `insert` で L（h1, pending）と M（h2, pending）を加えてある | `markUsed(L を used にしたもの)` | `find(h2)` が pending のまま |
| TC-ports-loginLinkRepository-07 | `insert` で、h1（pending, expiresAt 09:59）、h2（pending, expiresAt 10:00）、h3（pending, expiresAt 10:01）、h4（expiresAt 10:30 を `markUsed` で使用済みにしたもの）を加えてある | `deleteStale(10:00, 1000)` | 3 を返す。`find(h1)`・`find(h2)`・`find(h4)` が null、`find(h3)` がリンクを返す |
| TC-ports-loginLinkRepository-08 | `insert` で h1（pending, expiresAt 10:15）を加えてある | `deleteStale(10:00, 1000)` | 0 を返す。`find(h1)` がリンクを返す |
| TC-ports-loginLinkRepository-09 | リンクなし | `deleteStale(10:00, 1000)` | 0 を返す |
| TC-ports-loginLinkRepository-10 | `insert` で h1（pending, expiresAt 09:00）を加えてある | `deleteStale(10:00, 1)` | 1 を返す。`find(h1)` が null |
| TC-ports-loginLinkRepository-11 | `insert` で expiresAt 09:00 の pending のリンクを 3 件加えてある | `deleteStale(10:00, 3)` | 3 を返す。3 件とも `find` が null |
| TC-ports-loginLinkRepository-12 | `insert` で expiresAt 09:00 の pending のリンク 2 件と、expiresAt 10:30 を使用済みにしたリンク 2 件と、h9（pending, expiresAt 10:30）を加えてある | `deleteStale(10:00, 3)` を 2 回 | 1 回目が 3、2 回目が 1 を返す。消す対象の 4 件とも `find` が null、`find(h9)` がリンクを返す |
| TC-ports-loginLinkRepository-13 | `insert` で expiresAt 09:00 の pending のリンクを 1001 件加えてある | `deleteStale(10:00, 1000)` を 2 回 | 1 回目が 1000、2 回目が 1 を返す |
| TC-ports-loginLinkRepository-14 | `insert` で h2 のリンク（pending）を加えてある | `markUsed(h1 のリンクを used にしたもの)` | `NotFound` を返す。`find(h1)` が null、`find(h2)` が pending のまま |
| TC-ports-loginLinkRepository-15 | `insert` で h1（pending, expiresAt 09:00）を加えてある | `deleteStale(10:00, 0)` | 例外を投げる。`find(h1)` がリンクを返す |
