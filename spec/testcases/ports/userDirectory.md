# UserDirectory

定義: [domains/index.md#UserDirectory](../../domains/index.md#userdirectory)。`directory` は対象の `UserDirectory`（Account の実装）、`users` は同じ記録を持つ `UserRepository`。04・05 は `uowA: UnitOfWork<AccountTx>` と `uowB: UnitOfWork<BookmarkTx>` を使い、`saves` はスコープの外の `SaveRepository`。05 の保存が参照する店 st1 は、各行の前に `StoreRepository.save` で加えてある

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-ports-userDirectory-01 | `users.insert` で匿名の利用者 u1 とアカウント u2 を加えてある | `exists(u1)` と `exists(u2)` | どちらも `true` |
| TC-ports-userDirectory-02 | 利用者なし | `exists(u1)` | `false` |
| TC-ports-userDirectory-03 | `users.insert` で匿名の利用者 u1 を加えてある | `users.delete(u1)` の直後に `exists(u1)` | `false` |
| TC-ports-userDirectory-04 | `users.insert` で匿名の利用者 u1 を加えてある | `uowB.run(work)`。`work` は `tx.users.exists(u1)` と `tx.users.exists(u2)` を読んで返す | `run` が `true` と `false` を返す |
| TC-ports-userDirectory-05 | `users.insert` で匿名の利用者 u1 とアカウント u0 を加えてある。保存なし | `uowA.run(workA)` と `uowB.run(workB)` を同時に呼ぶ。`workA` は `tx.attachments.moveTo(u1, u0)` の後、`tx.users.delete(u1)` をする。`workB` は `tx.users.exists(u1)` が `true` なら `tx.saves.insert(A: u1, st1)` をする。どちらも値を返す | どちらの `run` も値を返す。`users.findById(u1)` が null、`saves.find(u1, st1)` が null |
