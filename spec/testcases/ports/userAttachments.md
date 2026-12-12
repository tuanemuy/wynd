# UserAttachments

定義: [domains/index.md#UserAttachments](../../domains/index.md#userattachments)、実装の規則は [domains/bookmark.md#共有カーネルのポートの実装](../../domains/bookmark.md#共有カーネルのポートの実装)（Bookmark の実装）。`uow` は `UnitOfWork<AccountTx>`、`saves` はスコープの外の `SaveRepository`。各行の操作は `uow.run(work)` で、`work` は `tx.attachments.moveTo(u2, u1)` をして値を返す（u2 が端末の匿名の利用者、u1 がアカウント）。保存が参照する利用者 u1・u2 と店 st1〜st3 は、各行の前に `UserRepository.insert` と `StoreRepository.save` で加えてある。訪問は `v1 11:00` のように書く

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-ports-userAttachments-01 | `saves.insert` で S（u2, st1, savedAt 09:00, 訪問 [v1 11:00], メモ "窓際"）を加えてある | `moveTo(u2, u1)` | `saves.find(u1, st1)` が savedAt 09:00、訪問 `[v1 11:00]`、メモ "窓際" の保存を返し、`saves.find(u2, st1)` が null |
| TC-ports-userAttachments-02 | `saves.insert` で T（u1, st1, savedAt 10:00, 訪問 [v1 11:00], メモなし）と S（u2, st1, savedAt 09:00, 訪問 [v2 12:00], メモ "窓際"）を加えてある | `moveTo(u2, u1)` | `saves.find(u1, st1)` が savedAt 09:00、訪問 `[v1 11:00, v2 12:00]`、メモ "窓際" の保存を返し、`saves.find(u2, st1)` が null |
| TC-ports-userAttachments-03 | `saves.insert` で T（u1, st1, 訪問 [v1 11:00], メモ "T"）と S（u2, st1, 訪問 [v1 11:00], メモ "S"）を加えてある | `moveTo(u2, u1)` | `saves.find(u1, st1)` の訪問が `[v1 11:00]`、メモが "T" |
| TC-ports-userAttachments-04 | `saves.insert` で u2 の st1・st2 の保存と、u1 の st3 の保存を加えてある | `moveTo(u2, u1)` | `saves.listByUser(u1)` が st1・st2・st3 の 3 件、`saves.listByUser(u2)` が `[]` |
| TC-ports-userAttachments-05 | `saves.insert` で T（u1, st1, メモ "T"）だけを加えてある | `moveTo(u2, u1)` | `saves.listByUser(u1)` が T だけ（メモ "T"）、`saves.listByUser(u2)` が `[]` |
| TC-ports-userAttachments-06 | `saves.insert` で S（u2, st1）を加えてある | `uow.run(work)`。`work` は `tx.attachments.moveTo(u2, u1)` の後に例外 E を投げる | `run` が E を投げる。`saves.find(u2, st1)` が S、`saves.find(u1, st1)` が null |
