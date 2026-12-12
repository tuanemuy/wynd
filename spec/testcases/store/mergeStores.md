# mergeStores

[usecases/store.md#mergeStores](../../usecases/store.md#mergestores)

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-store-mergeStores-01 | A1 は管理者（以下の行も同じ）。重複の店 S1（掲載中・レビュー待ち・本人確認なし、リンク `instagram:hinata_cafe_2`、`profile.iconKey: K1`、`version: 3`）と、正しい店 S2（掲載中、リンク `instagram:hinata_cafe`、`profile: null`、`version: 5`）がある。S2 は本人確認（`ownership.identity: I2`）を持つ。利用者 U1 が S1 を 2026-04-01T09:00Z に訪問 V1 の 1 件・メモ「テラス席」で保存し、利用者 U2 が S2 を保存している | `mergeStores(A1, S1, 3, S2, 5)` | `Merged`。`findById(S1)` は `mergedInto: S2` のまとめた店。S2 のリンクは `instagram:hinata_cafe`、`instagram:hinata_cafe_2` の順で、`findByLinkKey("instagram:hinata_cafe_2")` は S2。S2 の `profile.iconKey` は K1（`Store.mergeInto`、`Store.combineSources`）。S2 は掲載中のままで、`ownership.identity` は I2 のまま。`find(U1, S2)` は 2026-04-01T09:00Z・訪問 V1 の 1 件・メモ「テラス席」、`find(U1, S1)` は `null`（`StoreAttachments.moveTo`）。`countByStore(S2)` は `{ saved: 2, visited: 1 }`、`countByStore(S1)` は `{ saved: 0, visited: 0 }`。`isImageReferenced(K1)` は `true` |
| TC-store-mergeStores-02 | 重複の店 S1（住所待ち、`version: 1`）と、正しい店 S2（確認待ち、店名「喫茶ひなた」、`version: 2`）がある。利用者 U1 が S1 を、利用者 U2 が S2 を保存している | `mergeStores(A1, S1, 1, S2, 2)` | `Merged`。`findById(S2)` は掲載中・`review: "awaitingReview"`（`RegistrationReview.apply`）。`countByStore(S2)` は `{ saved: 2, visited: 0 }` |
| TC-store-mergeStores-03 | 掲載中の店 S1（`version: 1`）がある | `mergeStores(A1, S1, 1, S1, 1)` | `NotMergeable`（`Store.mergeInto`）。S1 は変わらない |
| TC-store-mergeStores-04 | 掲載中の店 S1（`version: 1`）がある。店 S2 は店 S3 にまとめた店（`version: 2`） | `mergeStores(A1, S1, 1, S2, 2)` | `TargetNotFound`。S1・S2・S3 は変わらない |
| TC-store-mergeStores-05 | 重複の店 S1（本人確認のない掲載中、`placeRef: P1`、`favored: true`、`version: 2`）と、確認待ちの正しい店 S2（店名「喫茶ひなた」、`placeRef: null`、`favored: false`、`version: 1`）がある。だれも S2 を保存していない | `mergeStores(A1, S1, 2, S2, 1)` | `Merged`。S2 の `placeRef` は P1、`favored` は `true`。S2 は掲載中でレビュー待ち（`RegistrationReview.apply`） |
| TC-store-mergeStores-06 | 重複の店 S1（`version: 1`）と正しい店 S2（`version: 1`）がある。店 S0 は S1 にまとめた店 | `mergeStores(A1, S1, 1, S2, 1)` | `Merged`。`findById(S0)` は `mergedInto: S2` のまとめた店（`Store.redirect`）。`listMergedInto(S2)` は S0 と S1。`listMergedInto(S1)` は空 |
| TC-store-mergeStores-07 | 重複の店 S1 は掲載中（`version: 1`）で、本人確認（`ownership.identity: I1`）を持つ。正しい店 S2（`version: 1`）がある。利用者 U1 が S1 を保存している | `mergeStores(A1, S1, 1, S2, 1)` | `NotMergeable`（`Store.mergeInto`）。S1 と S2 は変わらない。`find(U1, S1)` は残る |
