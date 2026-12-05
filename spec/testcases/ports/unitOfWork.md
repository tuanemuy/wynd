# UnitOfWork

定義: [domains/index.md#UnitOfWork](../../domains/index.md#unitofwork)。各行を `UnitOfWork<BookmarkTx>` と `UnitOfWork<AccountTx>` のそれぞれで実行する。`saves` はスコープの外の `SaveRepository`、`uow` は対象の `UnitOfWork`

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-ports-unitOfWork-01 | 保存なし | `uow.run(work)`。`work` は `tx.saves.insert(A: u1, st1)` をして `"done"` を返す | `run` が `"done"` を返す。`saves.find(u1, st1)` が A を返す |
| TC-ports-unitOfWork-02 | `saves.insert` で B（u1, st2、メモなし）と C（u1, st3）を加えてある | `uow.run(work)`。`work` は `tx.saves.insert(A: u1, st1)`、`tx.saves.update(B のメモを "また行く" にしたもの)`、`tx.saves.delete(u1, st3)` をして値を返す | `saves.find(u1, st1)` が A、`saves.find(u1, st2)` のメモが "また行く"、`saves.find(u1, st3)` が null |
| TC-ports-unitOfWork-03 | 店 st1・利用者 u1 なし。保存なし | `uow.run(work)`。`work` は Tx の保存以外のリポジトリに 1 件書き（`BookmarkTx` では `tx.stores.save(店 st1, null)`、`AccountTx` では `tx.users.insert(匿名の利用者 u1)`）、`tx.saves.insert(A: u1, st1)` をして値を返す | スコープの外から、その 1 件（`stores.findById(st1)` / `users.findById(u1)`）と A（`saves.find(u1, st1)`）の両方が読める |
| TC-ports-unitOfWork-04 | 保存なし | `uow.run(work)`。`work` は `tx.saves.insert(A: u1, st1)` と `tx.saves.insert(B: u1, st2)` をした後に例外 E を投げる | `run` が E（同じ例外）を投げる。`saves.find(u1, st1)` と `saves.find(u1, st2)` がどちらも null |
| TC-ports-unitOfWork-05 | `saves.insert` で B（u1, st2、メモなし）と C（u1, st3）を加えてある | `uow.run(work)`。`work` は `tx.saves.update(B のメモを "また行く" にしたもの)` と `tx.saves.delete(u1, st3)` をした後に例外 E を投げる | `run` が E を投げる。`saves.find(u1, st2)` がメモなしの B、`saves.find(u1, st3)` が C を返す |
| TC-ports-unitOfWork-06 | 店 st1・利用者 u1 なし。保存なし | `uow.run(work)`。`work` は TC-ports-unitOfWork-03 と同じ 2 件を書いた後に例外 E を投げる | `run` が E を投げる。スコープの外から、その 1 件（`stores.findById(st1)` / `users.findById(u1)`）も A（`saves.find(u1, st1)`）も null |
| TC-ports-unitOfWork-07 | 保存なし | `uow.run(work)`。`work` は `tx.saves.insert(A: u1, st1、notVisited)` の後、`tx.saves.find(u1, st1)`、`tx.saves.listByUser(u1)`、`tx.saves.countByStore(st1)` を読んで返す | `run` が A、`[A]`、`{ saved: 1, visited: 0 }` を返す |
| TC-ports-unitOfWork-08 | `saves.insert` で A（u1, st1）を加えてある | `uow.run(work)`。`work` は `tx.saves.delete(u1, st1)` の後、`tx.saves.find(u1, st1)` を読んで返す | `run` が null を返す |
| TC-ports-unitOfWork-09 | 保存なし | `uow.run(work)`。`work` は `tx.saves.insert(A: u1, st1)` の後、スコープの外の `saves.find(u1, st1)` と `saves.countByStore(st1)` を読んで返す | `run` が null と `{ saved: 0, visited: 0 }` を返す。`run` の後は `saves.find(u1, st1)` が A を返す |
| TC-ports-unitOfWork-10 | 保存なし | `uow.run(work)`。`work` は `tx.saves.insert(A: u1, st1)` の後、`uow.run(inner)`（`inner` は `tx.saves.insert(B: u1, st2)`）を呼び、投げられた例外をそのまま外へ投げる | 中の `run` が `NestedUnitOfWork` を投げる。外の `run` も `NestedUnitOfWork` を投げ、`saves.find(u1, st1)` と `saves.find(u1, st2)` がどちらも null |
| TC-ports-unitOfWork-11 | 保存なし | `uow.run(work)`。`work` は `tx.saves.insert(A: u1, st1)` の後、`uow.run(inner)`（`inner` は `tx.saves.insert(B: u1, st2)`）を呼んで `NestedUnitOfWork` を捕まえ、`"done"` を返す | 外の `run` が `"done"` を返す。`saves.find(u1, st1)` が A、`saves.find(u1, st2)` が null |
| TC-ports-unitOfWork-12 | 保存なし | `uow.run(work1)` と `uow.run(work2)` を入れ子にせず同時に呼ぶ。`work1` は `tx.saves.insert(A: u1, st1)`、`work2` は `tx.saves.insert(B: u2, st1)` をして値を返す | どちらの `run` も `NestedUnitOfWork` を投げずに値を返す。`saves.find(u1, st1)` が A、`saves.find(u2, st1)` が B |
| TC-ports-unitOfWork-13 | `saves.insert` で A（u1, st1、メモなし）を加えてある | `uow.run(work)`。`work` は `tx.saves.insert(A': u1, st1、メモ "別")` が返す `AlreadySaved` を例外にせず、`tx.saves.insert(B: u1, st2)` をして値を返す | `run` が値を返す。`saves.find(u1, st2)` が B、`saves.find(u1, st1)` がメモなしの A |
| TC-ports-unitOfWork-14 | `saves.insert` で A（u1, st1）を加えてある | `uow.run(work)`。`work` は `tx.saves.insert(B: u1, st2)` の後、`tx.saves.insert(A': u1, st1)` が返す `AlreadySaved` を例外 E にして投げる | `run` が E を投げる。`saves.find(u1, st2)` が null、`saves.find(u1, st1)` が A |
| TC-ports-unitOfWork-15 | 保存なし | スコープの外で `saves.insert(A: u1, st1)` をした後、`uow.run(work)`。`work` は `tx.saves.find(u1, st1)` を読み、`tx.saves.insert(B: u1, st2)` をした後に例外 E を投げる | `work` の中の `find` が A を返す。`run` が E を投げた後、`saves.find(u1, st1)` が A、`saves.find(u1, st2)` が null |
