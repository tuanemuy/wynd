# mergeStores

対象: [usecases/bookmark.md の mergeStores](../../usecases/bookmark.md#mergestores)

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-bookmark-mergeStores-01 | A1 は管理者（以下の行も同じ）。重複の店 S1（掲載中・レビュー待ち・本人確認なし、リンク `instagram:hinata_cafe_2`、`profile.iconKey: K1`、`version: 3`）と、正しい店 S2（掲載中・本人確認済み、リンク `instagram:hinata_cafe`、`profile.iconKey: K2`、`version: 5`）がある。利用者 U1 が S1 を 2026-04-01T09:00Z に `visited`・メモ「テラス席」で保存し、利用者 U2 が S2 を保存している | `mergeStores(A1, S1, 3, S2, 5)` | `Merged`。`findById(S1)` は `mergedInto: S2` のまとめた店。S2 のリンクは `instagram:hinata_cafe`、`instagram:hinata_cafe_2` の順で、`findByLinkKey("instagram:hinata_cafe_2")` は S2（`Store.mergeInto`）。S2 は本人確認済みの掲載中のまま。`find(U1, S2)` は 2026-04-01T09:00Z・`visited`・メモ「テラス席」、`find(U1, S1)` は `null`。`countByStore(S2)` は `{ saved: 2, visited: 1 }`、`countByStore(S1)` は `{ saved: 0, visited: 0 }`。`isImageReferenced(K1)` は `false` |
| TC-bookmark-mergeStores-02 | 重複の店 S1（`version: 1`）と正しい店 S2（`version: 1`）がある。利用者 U1 が S1 を 2026-04-01T09:00Z に `visited`（`visitedAt: 2026-04-02T19:00Z`）・メモ「テラス席」で、S2 を 2026-04-20T09:00Z に `notVisited`・メモなしで保存している | `mergeStores(A1, S1, 1, S2, 1)` | `Merged`。`find(U1, S2)` は `savedAt: 2026-04-01T09:00Z`・`visited`（`visitedAt: 2026-04-02T19:00Z`）・メモ「テラス席」の 1 件（`SaveConsolidation.planStoreMerge`、`Save.combine`）。`listByUser(U1)` に S1 の保存はない |
| TC-bookmark-mergeStores-03 | 重複の店 S1（住所待ち、`version: 1`）と、正しい店 S2（確認待ち、`version: 2`）がある。利用者 U1 が S1 を、利用者 U2 が S2 を保存している。`Clock.now` は 2026-05-01T10:00Z | `mergeStores(A1, S1, 1, S2, 2)` | `Merged`。`findById(S2)` は掲載中・`review: "awaitingReview"`・`unverified`・`publishedAt: 2026-05-01T10:00Z`（`Store.reconsider`）。`countByStore(S2)` は `{ saved: 2, visited: 0 }` |
| TC-bookmark-mergeStores-04 | 重複の店 S1 は本人確認済みの掲載中（`version: 1`）。正しい店 S2（`version: 1`）がある。利用者 U1 が S1 を保存している | `mergeStores(A1, S1, 1, S2, 1)` | `NotMergeable`（`Store.mergeInto`）。S1 と S2 は変わらない。`find(U1, S1)` は残る |
| TC-bookmark-mergeStores-05 | 重複の店 S1 は掲載をやめた・本人確認なしの店（`version: 4`）。正しい店 S2（`version: 1`）がある | `mergeStores(A1, S1, 4, S2, 1)` | `NotMergeable`（`Store.mergeInto`）。S1 と S2 は変わらない |
| TC-bookmark-mergeStores-06 | 掲載中の店 S1（`version: 1`）がある | `mergeStores(A1, S1, 1, S1, 1)` | `NotMergeable`（`Store.mergeInto`）。S1 は変わらない |
| TC-bookmark-mergeStores-07 | 掲載中の店 S1（`version: 1`）がある。店 S2 は店 S3 にまとめた店（`version: 2`） | `mergeStores(A1, S1, 1, S2, 2)` | `NotMergeable`（`Store.mergeInto`）。S1・S2・S3 は変わらない |
| TC-bookmark-mergeStores-08 | 重複の店 S1（`version: 3`）と正しい店 S2（`version: 1`）がある。利用者 U1 が S1 を保存している | `mergeStores(A1, S1, 2, S2, 1)` | `VersionConflict`。S1 と S2 は変わらない。`find(U1, S1)` は残り、`find(U1, S2)` は `null` |
| TC-bookmark-mergeStores-09 | 正しい店 S2（`version: 1`）がある。ID が S9 の店はない | `mergeStores(A1, S9, 1, S2, 1)` | `NotFound`。S2 は変わらない |
| TC-bookmark-mergeStores-10 | 重複の店 S1（本人確認していない掲載中、`placeRef: P1`、`professional: true`、`version: 2`）と、確認待ちの正しい店 S2（`placeRef: null`、`professional: false`、`version: 1`）がある。だれも S2 を保存していない | `mergeStores(A1, S1, 2, S2, 1)` | `Merged`。S2 の `placeRef` は P1、`professional` は `true`。S2 は掲載中でレビュー待ち（`Store.reconsider`） |
