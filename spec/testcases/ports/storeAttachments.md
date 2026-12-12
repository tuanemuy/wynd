# StoreAttachments

定義: [domains/index.md#StoreAttachments](../../domains/index.md#storeattachments)、実装の規則は [domains/bookmark.md#共有カーネルのポートの実装](../../domains/bookmark.md#共有カーネルのポートの実装)（Bookmark の実装）。`uow` は `UnitOfWork<StoreMergeTx>`、`saves` はスコープの外の `SaveRepository`。各行の操作は `uow.run(work)` で、`work` は `tx.attachments.moveTo(st2, st1)` をして値を返す（st2 が重複の店、st1 が正しい店）。保存が参照する利用者 u1〜u3 と店 st1・st2 は、各行の前に `UserRepository.insert` と `StoreRepository.save` で加えてある。訪問は `v1 11:00` のように書く

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-ports-storeAttachments-01 | `saves.insert` で S（u1, st2, savedAt 09:00, 訪問 [v1 11:00], メモ "窓際"）を加えてある | `moveTo(st2, st1)` | `saves.find(u1, st1)` が savedAt 09:00、訪問 `[v1 11:00]`、メモ "窓際" の保存を返し、`saves.find(u1, st2)` が null |
| TC-ports-storeAttachments-02 | `saves.insert` で T（u1, st1, savedAt 10:00, 訪問 [v1 11:00], メモなし）と S（u1, st2, savedAt 09:00, 訪問 [v2 12:00], メモ "窓際"）を加えてある | `moveTo(st2, st1)` | `saves.find(u1, st1)` が savedAt 09:00、訪問 `[v1 11:00, v2 12:00]`、メモ "窓際" の保存を返し、`saves.find(u1, st2)` が null |
| TC-ports-storeAttachments-03 | `saves.insert` で T（u1, st1, 訪問 [v1 11:00], メモ "T"）と S（u1, st2, 訪問 [v1 11:00], メモ "S"）を加えてある | `moveTo(st2, st1)` | `saves.find(u1, st1)` の訪問が `[v1 11:00]`、メモが "T" |
| TC-ports-storeAttachments-04 | `saves.insert` で u1・u2 の st2 の保存と、u3 の st1 の保存を加えてある | `moveTo(st2, st1)` | `saves.listByStore(st1)` が u1・u2・u3 の 3 件（順は問わない）、`saves.listByStore(st2)` が `[]` |
| TC-ports-storeAttachments-05 | `saves.insert` で T（u1, st1, メモ "T"）だけを加えてある | `moveTo(st2, st1)` | `saves.listByStore(st1)` が T だけ（メモ "T"）、`saves.listByStore(st2)` が `[]` |
| TC-ports-storeAttachments-06 | `saves.insert` で S（u1, st2）を加えてある | `uow.run(work)`。`work` は `tx.attachments.moveTo(st2, st1)` の後に例外 E を投げる | `run` が E を投げる。`saves.find(u1, st2)` が S、`saves.find(u1, st1)` が null |
