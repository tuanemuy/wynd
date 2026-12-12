# SaveRepository

定義: [domains/bookmark.md#SaveRepository](../../domains/bookmark.md#saverepository)。`saves` は対象の `SaveRepository`、`uow` は `UnitOfWork<BookmarkTx>`。訪問は `v1 11:00` のように、`VisitId` と `visitedAt` で書く。参照先は呼び出し側が担保する前提として、各行の前に `UserRepository.insert` で利用者 u1〜u3 を、`StoreRepository.save` で店 st1〜st200 を加えてある

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-ports-saveRepository-01 | 保存なし | `insert(A: u1, st1, savedAt 10:00, 訪問なし, メモなし)` | ok を返す。`find(u1, st1)` が A と全フィールドが同じ保存を返す |
| TC-ports-saveRepository-02 | 保存なし | `insert(A: u1, st1, savedAt 10:00, 訪問 [v1 11:00, v2 13:00], メモ "窓際の席")` の後、`find(u1, st1)` | A と全フィールドが同じ保存（訪問 `[v1 11:00, v2 13:00]` をこの順に持ち、メモを含む） |
| TC-ports-saveRepository-03 | 保存なし | `find(u1, st1)` | null |
| TC-ports-saveRepository-04 | `insert` で A（u1, st1）を加えてある | `find(u1, st2)` と `find(u2, st1)` | どちらも null |
| TC-ports-saveRepository-05 | `insert` で A（u1, st1, savedAt 10:00, メモなし）を加えてある | `insert(A': u1, st1, savedAt 12:00, メモ "別")` | `AlreadySaved` を返す。`find(u1, st1)` が A（savedAt 10:00、メモなし）のまま |
| TC-ports-saveRepository-06 | `insert` で A（u1, st1）を加えてある | `insert(B: u1, st2)` と `insert(C: u2, st1)` | どちらも ok を返す。`find` で A・B・C がそれぞれ読める |
| TC-ports-saveRepository-07 | 保存なし | 同じ組（u1, st1）の A（メモ "A"）と B（メモ "B"）の `insert` を同時に呼ぶ | 一方が ok、もう一方が `AlreadySaved` を返す。`find(u1, st1)` が ok を返したほうの保存を返し、`listByUser(u1)` は 1 件 |
| TC-ports-saveRepository-08 | `insert` で A（u1, st1, 訪問なし, メモなし）を加えてある | `update(A の訪問を [v1 11:00]、メモを "また行く" にしたもの)` | ok を返す。`find(u1, st1)` が訪問 `[v1 11:00]`、メモ "また行く" の保存を返す |
| TC-ports-saveRepository-09 | `insert` で A（u1, st1, 訪問 [v1 11:00, v2 13:00], メモ "窓際の席"）を加えてある | `update(A を訪問なし、メモなしにしたもの)` | ok を返す。`find(u1, st1)` が訪問なし、メモなしの保存を返す |
| TC-ports-saveRepository-10 | 保存なし | `update(A: u1, st1)` | `NotSaved` を返す。`find(u1, st1)` が null |
| TC-ports-saveRepository-11 | `insert` で A（u1, st1, メモなし）を加え、`find(u1, st1)` で読んだ値を R とする | `update(R のメモを "A" にしたもの)` の後、`update(R のメモを "B" にしたもの)` | どちらも ok を返す（楽観ロックなし）。`find(u1, st1)` のメモが "B" |
| TC-ports-saveRepository-12 | `insert` で A（u1, st1）を加えてある | `delete(u1, st1)` | `true` を返す。`find(u1, st1)` が null、`listByUser(u1)` が `[]` |
| TC-ports-saveRepository-13 | 保存なし | `delete(u1, st1)` | `false` を返す |
| TC-ports-saveRepository-14 | `insert` で A（u1, st1）と B（u2, st1）を加えてある | `delete(u1, st1)` | `true` を返す。`find(u2, st1)` が B を返す |
| TC-ports-saveRepository-15 | `insert` で A（u1, st1, savedAt 10:00, 訪問 [v1 11:00], メモ "窓際の席"）を加えてある | `delete(u1, st1)` の後、`insert(A2: u1, st1, savedAt 12:00, 訪問なし, メモなし)` をして `find(u1, st1)` | savedAt 12:00、訪問なし、メモなしの保存を返す |
| TC-ports-saveRepository-16 | 保存なし | `listByUser(u1)` | `[]` |
| TC-ports-saveRepository-17 | `insert` で A（u1, st1）を加えてある | `listByUser(u1)` | `[A]` |
| TC-ports-saveRepository-18 | `insert` で u1 の A（st1, savedAt 10:00）、B（st2, savedAt 12:00）、C（st3, savedAt 11:00）を加えてある | `listByUser(u1)` | `[B, C, A]` |
| TC-ports-saveRepository-19 | st1 = `00000000-0000-4000-8000-000000000001`、st2 = `00000000-0000-4000-8000-000000000002`、st3 = `00000000-0000-4000-8000-000000000003`。`insert` で u1 の A（st2, savedAt 10:00）、B（st1, savedAt 10:00）、C（st3, savedAt 09:00）を加えてある | `listByUser(u1)` | `[B, A, C]` |
| TC-ports-saveRepository-20 | `insert` で A（u1, st1）と B（u2, st2）を加えてある | `listByUser(u1)` | `[A]` |
| TC-ports-saveRepository-21 | `insert` で u1 の保存を 200 件（st1〜st200）加えてある | `listByUser(u1)` | 200 件すべてを返す |
| TC-ports-saveRepository-22 | 保存なし | `listByStore(st1)` | `[]` |
| TC-ports-saveRepository-23 | `insert` で A（u1, st1）を加えてある | `listByStore(st1)` | `[A]` |
| TC-ports-saveRepository-24 | `insert` で A（u1, st1）、B（u2, st1）、C（u3, st1）、D（u1, st2）を加えてある | `listByStore(st1)` | A・B・C の 3 件（順は問わない）。D を含まない |
| TC-ports-saveRepository-25 | 保存なし | `countByStore(st1)` | `{ saved: 0, visited: 0 }` |
| TC-ports-saveRepository-26 | `insert` で A（u1, st1, 訪問 [v1 11:00]）、B（u2, st1, 訪問なし）、C（u3, st1, 訪問 [v2 11:00, v3 12:00, v4 13:00]）、D（u1, st2, 訪問 [v5 11:00]）を加えてある | `countByStore(st1)` | `{ saved: 3, visited: 2 }` |
| TC-ports-saveRepository-27 | `insert` で A（u1, st1, 訪問なし）を加えてある | `update(A の訪問を [v1 11:00] にしたもの)` の直後に `countByStore(st1)`、`insert(B: u2, st1, 訪問なし)` の直後に `countByStore(st1)`、`delete(u1, st1)` の直後に `countByStore(st1)` | 順に `{ saved: 1, visited: 1 }`、`{ saved: 2, visited: 1 }`、`{ saved: 1, visited: 0 }` |
| TC-ports-saveRepository-28 | `insert` で A（u1, st1, メモなし）を加えてある | `update(A のメモを "また行く" にしたもの)` の直後に `listByUser(u1)` と `listByStore(st1)` | どちらもメモ "また行く" の A を返す |
| TC-ports-saveRepository-29 | `insert` で A（u1, st1, 訪問 [v1 11:00]）を加えてある | `update(A を訪問なしにしたもの)` の直後に `countByStore(st1)` | `{ saved: 1, visited: 0 }` |
| TC-ports-saveRepository-30 | `saves.insert` で A（u1, st1, 訪問なし）を加えてある | `uow.run(work1)` と `uow.run(work2)` を同時に呼ぶ。`work1` は `tx.saves.find(u1, st1)` で読んだ保存に訪問 v1 を足して `tx.saves.update`、`work2` は同じく訪問 v2 を足して `tx.saves.update` をして値を返す | どちらの `run` も値を返す。`saves.find(u1, st1)` の訪問が v1 と v2 の両方を含む |
