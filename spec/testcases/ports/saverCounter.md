# SaverCounter

定義: [domains/index.md#SaverCounter](../../domains/index.md#savercounter)。`savers` は対象の `SaverCounter`（Bookmark の実装）、`saves` は同じ記録を持つ `SaveRepository`。保存が参照する利用者 u1・u2 と店 st1・st2 は、各行の前に `UserRepository.insert` と `StoreRepository.save` で加えてある。06 は `uow: UnitOfWork<BookmarkTx>`、07 は `uow: UnitOfWork<StoreTx>` を使う

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-ports-saverCounter-01 | 保存なし | `count(st1)` | 0 |
| TC-ports-saverCounter-02 | `saves.insert` で A（u1, st1, 訪問 [v1, v2]）、B（u2, st1, 訪問なし）、C（u1, st2）を加えてある | `count(st1)` | 2 |
| TC-ports-saverCounter-03 | `saves.insert` で A（u1, st2）と B（u2, st1）を加えてある | `saves.insert(A の storeId を st1 にしたもの)` と `saves.delete(u1, st2)` で、A を st1 へ移した直後に `count(st1)` と `count(st2)` | 2 と 0 |
| TC-ports-saverCounter-04 | `saves.insert` で A（u1, st1）と B（u2, st1）を加えてある | `saves.delete(u1, st1)` の直後に `count(st1)` | 1 |
| TC-ports-saverCounter-05 | `saves.insert` で A（u1, st1）を加えてある | `saves.insert(B: u2, st1)` の直後に `count(st1)` | 2 |
| TC-ports-saverCounter-06 | 保存なし | `uow.run(work)`。`work` は `tx.saves.insert(A: u1, st1)` の後、`tx.savers.count(st1)` とスコープの外の `savers.count(st1)` を読んで返す | `run` が 1 と 0 を返す。`run` の後は `savers.count(st1)` が 1 |
| TC-ports-saverCounter-07 | `saves.insert` で A（u1, st1）を加えてある | `uow.run(work)`。`work` は `tx.savers.count(st1)` を読んで返す | `run` が 1 を返す |
