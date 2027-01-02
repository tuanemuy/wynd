# StoreRepository

定義: [domains/store.md#StoreRepository](../../domains/store.md#storerepository)。`stores` は対象の `StoreRepository`、`uow` は `UnitOfWork<StoreTx>`。店の ID は UUID のラベルで、「店 N」「id N」と本文の ID の数 N は、`00000000-0000-4000-8000-` の後ろに N を 12 桁にゼロ詰めして付けた UUID を表す（店 1 = `00000000-0000-4000-8000-000000000001`）。ラベルの数の大小は UUID の文字列の大小と同じで、「同じなら `id` の順」の期待はこの大小で書く。I1 は `OwnerIdentity`（`instagram` / `"111"`）で、その店の人はアカウント名を owner1 から owner1b に変えたことがある（instagram:owner1 と instagram:owner1b はどちらも I1 の店の人のリンク）。「本人確認 I1」は `ownership: { identity: I1, linkKey: その店が持つ instagram のリンクのキー, photoKey: null }`（`Ownership`） を持つこと、「本人確認なし」は `ownership: null`。本人確認を書いていない掲載をやめた店は、店ごとに別の `OwnerIdentity`（I1 ではない）の本人確認を持つ

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-ports-storeRepository-01 | 店なし | `save(A: id 1、確認待ち、リンク instagram:a、version 7, null)` | ok を返し、戻り値の `version` が 1。`findById(1)` が `version` 1 で、ほかのフィールドが A と同じ店を返す |
| TC-ports-storeRepository-02 | `save(A: id 1、確認待ち, null)` で加えてある | `save(A を掲載中（レビュー待ち）にしたもの, 1)` | ok を返し、戻り値の `version` が 2。`findById(1)` が掲載中（レビュー待ち）・`version` 2 の店を返す |
| TC-ports-storeRepository-03 | `save(A: id 1, null)` で加えてある | 中身を変えない A を `save(A, 1)` | ok を返し、戻り値の `version` が 2。`findById(1)` の `version` が 2 |
| TC-ports-storeRepository-04 | `save(A: id 1、店名 "Luna", null)` の後、`save(A, 1)` で `version` 2 にしてある | `save(A の店名を "Sol" にしたもの, 1)` | `VersionConflict` を返す。`findById(1)` が店名 "Luna"・`version` 2 の店を返す |
| TC-ports-storeRepository-05 | `save(A: id 1、リンク instagram:a, null)` で加えてある | `save(B: id 1、リンク instagram:b, null)` | `DuplicateId` を返す。`findById(1)` が A を返し、`findByLinkKey("instagram:b")` が null |
| TC-ports-storeRepository-06 | `save(A: id 1、リンク instagram:a, null)` で加えてある | `save(B: id 2、リンク website:b.example と instagram:a, null)` | `LinkConflict { storeId: 1 }` を返す。`findById(2)` と `findByLinkKey("website:b.example")` が null |
| TC-ports-storeRepository-07 | `save(A: id 1、リンク instagram:a, null)` と `save(B: id 2、リンク instagram:b, null)` で加えてある | `save(B のリンクに instagram:a を足したもの, 1)` | `LinkConflict { storeId: 1 }` を返す。`findById(2)` が `version` 1・リンク instagram:b だけの店を返し、`findByLinkKey("instagram:a")` が A を返す |
| TC-ports-storeRepository-08 | `save(A: id 1、リンク instagram:a と website:a.example, null)` で加えてある | `save(A のカテゴリーを変えて同じリンクを持つもの, 1)` | ok を返し、戻り値の `version` が 2 |
| TC-ports-storeRepository-09 | `save(A: id 1、リンク instagram:a, null)` と `save(B: id 2、リンク instagram:b, null)` で加えてある | `save(A をまとめた店（mergedInto 2）にしたもの, 1)` の後、`save(B のリンクに instagram:a を足したもの, 1)` | どちらも ok を返す。`findByLinkKey("instagram:a")` が B を返す |
| TC-ports-storeRepository-15 | `save(A: id 1, null)` で加えてある | `save(A の店名を "X" にしたもの, 1)` と `save(A の店名を "Y" にしたもの, 1)` を同時に呼ぶ | 一方が ok、もう一方が `VersionConflict` を返す。`findById(1)` が ok を返したほうの店名で `version` 2 |
| TC-ports-storeRepository-16 | 店なし | `save(A: id 1、リンク instagram:a, null)` と `save(B: id 2、リンク instagram:a, null)` を同時に呼ぶ | 一方が ok、もう一方が ok を返した店の ID の `LinkConflict` を返す。`findByLinkKey("instagram:a")` が ok を返したほうの店を返し、もう一方の `findById` が null |
| TC-ports-storeRepository-18 | 店なし | `save(A: id 1、リンク instagram:a, null)` と `save(B: id 1、リンク instagram:b, null)` を同時に呼ぶ | 一方が ok、もう一方が `DuplicateId` を返す。`findById(1)` が ok を返したほうの店を返す |
| TC-ports-storeRepository-19 | 店なし | `findById(1)` | null |
| TC-ports-storeRepository-20 | `save(A: id 1, null)` と `save(B: id 2, null)` で加え、`save(A をまとめた店（mergedInto 2）にしたもの, 1)` で保存してある | `findById(1)` | `kind: "merged"`、`mergedInto` 2、`version` 2 の店を返す |
| TC-ports-storeRepository-21 | `save(A: id 1、住所待ち、リンク instagram:a と website:a.example, null)` で加えてある | `findByLinkKey("website:a.example")` | A を返す |
| TC-ports-storeRepository-22 | `save(A: id 1、掲載をやめた、リンク instagram:a, null)` で加えてある | `findByLinkKey("instagram:a")` | A を返す |
| TC-ports-storeRepository-23 | `save(A: id 1、リンク instagram:a, null)` で加えてある | `findByLinkKey("instagram:b")` | null |
| TC-ports-storeRepository-27 | `save` で A（id 1）・B（id 2）・C（id 3）を加え、`save(C をまとめた店（mergedInto 1）にしたもの, 1)` で保存してある。id 9 の店はない | `findManyByIds([3, 9, 1, 2])` | `[C（まとめた店）, A, B]` をこの順に返す |
| TC-ports-storeRepository-28 | `save(A: id 1, null)` で加えてある | `findManyByIds([])` | `[]` |
| TC-ports-storeRepository-29 | `save(A: id 1, null)` で加えてある | `findManyByIds([8, 9])` | `[]` |
| TC-ports-storeRepository-30 | `save(A: id 1、掲載中、placeRef "R1", null)` で加えてある | `findByPlaceRef("R1")` | A を返す |
| TC-ports-storeRepository-31 | `save(A: id 1、登録しない、placeRef "R1", null)` で加えてある | `findByPlaceRef("R1")` | A を返す |
| TC-ports-storeRepository-32 | `save(A: id 1、placeRef "R1", null)` で加えてある | `findByPlaceRef("R2")` | null |
| TC-ports-storeRepository-33 | `save(A: id 1、placeRef "R1", null)` と `save(B: id 2、placeRef なし, null)` で加え、`save(A をまとめた店（mergedInto 2）にしたもの, 1)` で保存してある | `findByPlaceRef("R1")` | null |
| TC-ports-storeRepository-34 | `save` で店 1〜5 を加え、店 1 と店 2 を mergedInto 5、店 3 を mergedInto 4 のまとめた店にして `save` してある | `listMergedInto(5)` | 店 1 と店 2 の ID を、順を問わず返す（店 3 を含まない） |
| TC-ports-storeRepository-35 | `save(A: id 1, null)` で加えてある | `listMergedInto(1)` | `[]` |
| TC-ports-storeRepository-36 | 範囲 Bd = `{ south: 35.0, west: 139.0, north: 36.0, east: 140.0 }`、中心 C0 = (35.5, 139.5)。Bd の中の位置で `save` した店: 1 掲載中（レビュー待ち、(35.5, 139.6)）、2 掲載中（レビュー済み、(35.5, 139.7)）、3 閉店、4 掲載をやめた、5 確認待ち、6 登録しない、7 まとめた店（まとめる前は掲載中） | `listListedInBounds(Bd, C0, null, 500)` | `stores` が `[1, 2]`、`hasMore` が false |
| TC-ports-storeRepository-37 | 掲載中の店 1（(35.5, 139.6)）と店 2（(36.5, 139.5)、Bd の外）を `save` してある | `listListedInBounds(Bd, C0, null, 500)` | `stores` が `[1]`、`hasMore` が false |
| TC-ports-storeRepository-38 | Bd の中に、掲載中の店 1（cafe）・店 2（bar）・店 3（food）を `save` してある | `listListedInBounds(Bd, C0, ["cafe", "bar"], 500)` | `stores` が店 1 と店 2 だけで、`hasMore` が false（条件に合わない店 3 は数えない） |
| TC-ports-storeRepository-39 | TC-ports-storeRepository-38 と同じ | `listListedInBounds(Bd, C0, null, 500)` | `stores` が店 1・店 2・店 3 で、`hasMore` が false |
| TC-ports-storeRepository-40 | TC-ports-storeRepository-38 と同じ | `listListedInBounds(Bd, C0, [], 500)` | `stores` が `[]`、`hasMore` が false |
| TC-ports-storeRepository-41 | Bd の中に、掲載中の店 1（(35.5, 139.9)）・店 2（(35.5, 139.6)）・店 3（(35.5, 139.7)）を `save` してある | `listListedInBounds(Bd, C0, null, 500)` | `stores` が `[2, 3, 1]`、`hasMore` が false |
| TC-ports-storeRepository-42 | Bd の中の同じ位置 (35.5, 139.6) に、掲載中の店 2 と店 1 を `save` してある（C0 からの距離が等しい） | `listListedInBounds(Bd, C0, null, 500)` | `stores` が `[1, 2]`、`hasMore` が false |
| TC-ports-storeRepository-43 | 経度 180 度をまたぐ範囲 Bw = `{ south: 0, west: 179.0, north: 10, east: -179.0 }`。掲載中の店 1（(5, 179.5)）・店 2（(5, -179.8)）・店 3（(5, 0)）を `save` してある | `listListedInBounds(Bw, (5, 179.9), null, 500)` | `stores` が `[2, 1]`、`hasMore` が false |
| TC-ports-storeRepository-44 | Bd の中に掲載中の店がない | `listListedInBounds(Bd, C0, null, 500)` | `stores` が `[]`、`hasMore` が false |
| TC-ports-storeRepository-45 | Bd の中に掲載中の店 1 だけを `save` してある | `listListedInBounds(Bd, C0, null, 500)` | `stores` が `[1]`、`hasMore` が false |
| TC-ports-storeRepository-46 | Bd の中に、C0 からの距離がすべて違う掲載中の店を 500 件 `save` してある | `listListedInBounds(Bd, C0, null, 500)` | `stores` が 500 件すべてを C0 に近い順に持ち、`hasMore` が false |
| TC-ports-storeRepository-47 | Bd の中に、C0 からの距離がすべて違う掲載中の店を 501 件 `save` してある | `listListedInBounds(Bd, C0, null, 500)` | `stores` が C0 に近い順の 500 件で最も遠い店を含まず、`hasMore` が true |
| TC-ports-storeRepository-48 | `save` した店: 1 掲載中（レビュー待ち、"Luna Cafe"）、2 掲載中（レビュー済み、"Luna Bar"）、3 閉店（"Luna Closed"）、4 掲載をやめた（"Luna Gone"）、5 確認待ち（"Luna Draft"）、6 掲載中（"Sol"） | `searchListedByName("Luna", null, 20)` | 店 1 と店 2 だけを返す |
| TC-ports-storeRepository-49 | 掲載中の店 1（"Cafe Luna"）を `save` してある | `searchListedByName("Luna", null, 20)` | `[1]` |
| TC-ports-storeRepository-50 | 掲載中の店 1（"LUNA"）を `save` してある | `searchListedByName("luna", null, 20)` | `[1]` |
| TC-ports-storeRepository-51 | 掲載中の店 1（"ＬＵＮＡ"、全角）を `save` してある | `searchListedByName("LUNA", null, 20)` | `[1]` |
| TC-ports-storeRepository-52 | 掲載中の店 1（"ｶﾌｪ ﾙﾅ"、半角カタカナ）を `save` してある | `searchListedByName("カフェ", null, 20)` | `[1]` |
| TC-ports-storeRepository-53 | 掲載中の店 1（"カフェ ルナ"）を `save` してある | `searchListedByName("かふぇ", null, 20)` | `[1]` |
| TC-ports-storeRepository-54 | 掲載中の店 1（"Luna Cafe"）・店 2（"Cafe Luna"）・店 3（"Luna Bar"）を `save` してある | `searchListedByName("Luna", null, 20)` | `[3, 1, 2]` |
| TC-ports-storeRepository-55 | 掲載中の店 1（"Sol"）を `save` してある | `searchListedByName("Luna", null, 20)` | `[]` |
| TC-ports-storeRepository-56 | 掲載中の店 1（"Luna"）・店 2（"Sol"）を `save` してある | `searchListedByName("Luna", null, 20)` | `[1]` |
| TC-ports-storeRepository-57 | 掲載中の店 "Luna 01"〜"Luna 20" の 20 件を `save` してある | `searchListedByName("Luna", null, 20)` | "Luna 01"〜"Luna 20" の 20 件をこの順に返す |
| TC-ports-storeRepository-58 | 掲載中の店 "Luna 01"〜"Luna 21" の 21 件を `save` してある | `searchListedByName("Luna", null, 20)` | "Luna 01"〜"Luna 20" の 20 件をこの順に返し、"Luna 21" を含まない |
| TC-ports-storeRepository-59 | 店名に "Luna" を含む、確認待ち・住所待ち・登録しない・掲載中・閉店・掲載をやめたの店 1〜6 を `save` してある | `searchForAdmin("Luna", 50)` | 店 1〜6 をすべて返す |
| TC-ports-storeRepository-60 | 店 1（"Sol"、リンク instagram:luna_tokyo）を `save` してある | `searchForAdmin("luna_tok", 50)` | `[1]` |
| TC-ports-storeRepository-61 | 確認待ちの店 1（"カフェ ルナ"）を `save` してある | `searchForAdmin("かふぇ", 50)` | `[1]` |
| TC-ports-storeRepository-62 | `save` した店: 1（住所待ち、店名なし、リンク instagram:luna_x）、2（"Luna B"）、3（"Luna A"）、4（"Luna A"）、5（"Sol"） | `searchForAdmin("Luna", 50)` | `[3, 4, 2, 1]` |
| TC-ports-storeRepository-63 | `save(A: id 1、"Luna", null)` と `save(B: id 2、"Sol", null)` で加え、`save(A をまとめた店（mergedInto 2）にしたもの, 1)` で保存してある | `searchForAdmin("Luna", 50)` | `[]` |
| TC-ports-storeRepository-64 | 店 1（"Sol"）を `save` してある | `searchForAdmin("Luna", 50)` | `[]` |
| TC-ports-storeRepository-65 | 店 1（"Luna"）と店 2（"Sol"）を `save` してある | `searchForAdmin("Luna", 50)` | `[1]` |
| TC-ports-storeRepository-66 | 確認待ちの店 "Luna 01"〜"Luna 50" の 50 件を `save` してある | `searchForAdmin("Luna", 50)` | "Luna 01"〜"Luna 50" の 50 件をこの順に返す |
| TC-ports-storeRepository-67 | 確認待ちの店 "Luna 01"〜"Luna 51" の 51 件を `save` してある | `searchForAdmin("Luna", 50)` | "Luna 01"〜"Luna 50" の 50 件をこの順に返し、"Luna 51" を含まない |
| TC-ports-storeRepository-68 | `save` した店: 1 確認待ち、2 住所待ち、3 掲載中（レビュー待ち）、4 登録しない、5 掲載中（レビュー済み）、6 閉店、7 掲載をやめた、8 まとめた店（まとめる前は確認待ち）。`createdAt` はどれも同じ | `listReviewQueue(null, 100)` | `stores` が `[1, 2, 3]`、`nextCursor` が null |
| TC-ports-storeRepository-69 | 確認待ちの店を `save` してある: 1（`createdAt` 10:00）、2（09:00）、3（11:00）、4（09:00） | `listReviewQueue(null, 100)` | `stores` が `[2, 4, 1, 3]` |
| TC-ports-storeRepository-70 | 確認待ち・住所待ち・レビュー待ちの店がない | `listReviewQueue(null, 100)` | `stores` が `[]`、`nextCursor` が null |
| TC-ports-storeRepository-71 | 確認待ちの店 1 だけを `save` してある | `listReviewQueue(null, 100)` | `stores` が `[1]`、`nextCursor` が null |
| TC-ports-storeRepository-72 | `createdAt` がすべて違う確認待ちの店を 100 件 `save` してある | `listReviewQueue(null, 100)` | 100 件を `createdAt` の古い順に返し、`nextCursor` が null |
| TC-ports-storeRepository-73 | `createdAt` がすべて違う確認待ちの店を 101 件 `save` してある | `listReviewQueue(null, 100)` の後、返った `nextCursor` で `listReviewQueue(nextCursor, 100)` | 1 回目は古い順の 100 件と null でない `nextCursor`。2 回目は最も新しい 1 件と `nextCursor` null |
| TC-ports-storeRepository-74 | `createdAt` がすべて違う確認待ちの店 1〜5（1 が最も古い）を `save` してある | `listReviewQueue(null, 2)` から、返った `nextCursor` で続きを `nextCursor` が null になるまで読む | `[1, 2]`、`[3, 4]`、`[5]` の 3 回で終わり、最後の `nextCursor` が null |
| TC-ports-storeRepository-75 | 掲載中の店 1（`profile.iconKey` K1）を `save` してある | `isImageReferenced(K1)` | `true` |
| TC-ports-storeRepository-77 | 登録しないの店 1（`profile.iconKey` K1）を `save` してある | `isImageReferenced(K1)` | `true` |
| TC-ports-storeRepository-78 | 店 1（`profile.iconKey` K1）を `save` してある | `isImageReferenced(K3)` | `false` |
| TC-ports-storeRepository-80 | Bd の中に、掲載中の店 1（"Luna"）を `save` してある | `save(店 1 を閉店にしたもの, 1)` の後、すぐに `listListedInBounds(Bd, C0, null, 500)` と `searchListedByName("Luna", null, 20)` | `listListedInBounds` の `stores` と `searchListedByName` がどちらも `[]` |
| TC-ports-storeRepository-81 | `stores.save(A: id 1、店名 "Luna", null)` で加えてある | `uow.run(work)`。`work` は `tx.stores.save(A の店名を "Sol" にしたもの, 1)` をした後に例外 E を投げる | `run` が E を投げる。`stores.findById(1)` が店名 "Luna"・`version` 1 の店を返す |
| TC-ports-storeRepository-82 | 店なし | `uow.run(work)`。`work` は `tx.stores.save(A: id 1、リンク instagram:a, null)` の後、`tx.stores.findById(1)` と `tx.stores.findByLinkKey("instagram:a")` を読んで返す | `run` が A と A を返す |
| TC-ports-storeRepository-83 | 店なし | `uow.run(work)`。`work` は `tx.stores.save(A: id 1、リンク instagram:a, null)` の後、スコープの外の `stores.findById(1)` と `stores.findByLinkKey("instagram:a")` を読んで返す | `run` が null と null を返す。`run` の後は `stores.findById(1)` が A を返す |
| TC-ports-storeRepository-84 | `stores.save(A: id 1、リンク instagram:a, null)` で加えてある | `uow.run(work)`。`work` は `tx.stores.save(B: id 2、リンク instagram:b, null)` の後、`tx.stores.save(C: id 3、リンク instagram:a, null)` が返す `LinkConflict` を例外にせず値を返す | `run` が値を返す。`stores.findById(2)` が B、`stores.findById(3)` が null |
| TC-ports-storeRepository-85 | `stores.save(A: id 1、リンク instagram:a, null)` で加えてある | `uow.run(work)`。`work` は `tx.stores.save(B: id 2、リンク instagram:b, null)` の後、`tx.stores.save(C: id 3、リンク instagram:a, null)` が返す `LinkConflict` を例外 E にして投げる | `run` が E を投げる。`stores.findById(2)` と `stores.findById(3)` がどちらも null |
| TC-ports-storeRepository-86 | `stores.save(A: id 1、リンク instagram:a, null)` と `stores.save(B: id 2、リンク instagram:b, null)` で加えてある | `uow.run(work)`。`work` は `tx.stores.save(A をまとめた店（mergedInto 2）にしたもの, 1)` の後、`tx.stores.save(B のリンクに instagram:a を足したもの, 1)` をして値を返す | どちらの `save` も ok を返す。`stores.findById(1)` がまとめた店、`stores.findByLinkKey("instagram:a")` が B、`stores.listMergedInto(2)` が `[1]` |
| TC-ports-storeRepository-87 | 店なし | `save(A: id 1、確認待ち, 3)` | `NotFound` を返す。`findById(1)` が null |
| TC-ports-storeRepository-88 | 掲載中の店 4（"Luna"）・店 3（"Luna"）・店 1（"Cafe Luna"）・店 2（"Bar Luna"）を `save` してある | `searchListedByName("Luna", null, 20)` | `[3, 4, 2, 1]` |
| TC-ports-storeRepository-89 | 確認待ちの店 1（"Luna b"）・店 2（"ＬＵＮＡ a"、全角）を `save` してある | `searchForAdmin("luna", 50)` | `[2, 1]` |
| TC-ports-storeRepository-90 | 掲載中の店 1（(35.0, 139.5)、Bd の南の境界上）・店 2（(35.5, 140.0)、Bd の東の境界上）を `save` してある | `listListedInBounds(Bd, C0, null, 500)` | `stores` が店 1 と店 2 で、`hasMore` が false |
| TC-ports-storeRepository-91 | 範囲 Bn = `{ south: 59.0, west: 9.0, north: 61.0, east: 12.0 }`。掲載中の店 1（(60.6, 10.0)、中心から北へ約 67km）と店 2（(60.0, 10.9)、中心から東へ約 50km）を `save` してある | `listListedInBounds(Bn, (60.0, 10.0), null, 500)` | `stores` が `[2, 1]`、`hasMore` が false |
| TC-ports-storeRepository-92 | Bd の中に掲載中の店 1 を `save` してある | `listListedInBounds(Bd, C0, null, 501)` | 例外を投げる |
| TC-ports-storeRepository-93 | `save` で、placeRef "R1" の店 1（`createdAt` 10:00）・店 2（09:00）・店 3（09:00）を加えてある | `findByPlaceRef("R1")` | 店 2 を返す |
| TC-ports-storeRepository-94 | 掲載中の店 1（"Luna"）を `save` してある | `searchListedByName("Luna", null, 21)` | 例外を投げる |
| TC-ports-storeRepository-95 | 確認待ちの店 1（"Luna"）を `save` してある | `searchForAdmin("Luna", 51)` | 例外を投げる |
| TC-ports-storeRepository-96 | 確認待ちの店 1 を `save` してある | `listReviewQueue(null, 101)` | 例外を投げる |
| TC-ports-storeRepository-97 | `save(A: id 1、掲載中（レビュー済み）、リンク instagram:owner1、本人確認 I1, null)` で加えてある | `findByOwner(I1)` | A を返す |
| TC-ports-storeRepository-98 | `save(A: id 1、掲載中（レビュー済み）、本人確認なし、リンク instagram:owner1, null)` で加えてある（owner1 は I1 でログインした店の人のアカウント名） | `findByOwner(I1)` | null |
| TC-ports-storeRepository-99 | `save(A: id 1、掲載をやめた、リンク instagram:owner1、本人確認 I1, null)` で加えてある | `findByOwner(I1)` | A を返す |
| TC-ports-storeRepository-100 | `save(A: id 1、閉店、リンク instagram:owner1、本人確認 I1, null)` で加えてある | `save(B: id 2、掲載中（レビュー済み）、リンク instagram:owner1b、本人確認 I1, null)` | `OwnerConflict { storeId: 1 }` を返す。`findById(2)` が null |
| TC-ports-storeRepository-101 | `save(A: id 1、掲載中（レビュー済み）、リンク instagram:owner1、本人確認 I1, null)` と `save(B: id 2、掲載中（レビュー済み）、リンク instagram:owner1b、本人確認なし, null)` で加えてある | `save(B を本人確認 I1 にしたもの, 1)` | `OwnerConflict { storeId: 1 }` を返す。`findById(2)` が本人確認なし・`version` 1 の店を返し、`findByOwner(I1)` が A を返す |
| TC-ports-storeRepository-102 | TC-ports-storeRepository-101 と同じ | `save(A を本人確認なしにしたもの, 1)` の後、`save(B を本人確認 I1 にしたもの, 1)` | どちらも ok を返す。`findByOwner(I1)` が B を返す |
| TC-ports-storeRepository-103 | `save(A: id 1、掲載中（レビュー済み）、リンク instagram:owner1、本人確認 I1, null)` で加えてある | `save(A の店名を変えて本人確認 I1 のままのもの, 1)` | ok を返し、戻り値の `version` が 2 |
| TC-ports-storeRepository-104 | `save(A: id 1、掲載中（レビュー済み）、リンク instagram:owner1、本人確認 I1, null)` で加えてある | `save(B: id 2、掲載中（レビュー済み）、リンク instagram:owner1、本人確認 I1, null)` | `LinkConflict { storeId: 1 }` を返す。`findById(2)` が null |
| TC-ports-storeRepository-105 | `save(A: id 1、掲載中（レビュー済み）、リンク instagram:owner1、本人確認なし, null)` と `save(B: id 2、掲載中（レビュー済み）、リンク instagram:owner1b、本人確認なし, null)` で加えてある | `save(A を本人確認 I1 にしたもの, 1)` と `save(B を本人確認 I1 にしたもの, 1)` を同時に呼ぶ | 一方が ok、もう一方が ok を返した店の ID の `OwnerConflict` を返す。`findByOwner(I1)` が ok を返したほうの店を返す |
| TC-ports-storeRepository-106 | `save(A: id 1、掲載中（レビュー済み）、リンク instagram:owner1、本人確認 I1（photoKey K2）, null)` で加えてある | `isImageReferenced(K2)` | `true` |
| TC-ports-storeRepository-107 | TC-ports-storeRepository-106 と同じ | `save(A の本人確認の photoKey を null にしたもの, 1)` の直後に `isImageReferenced(K2)` | `false` |
| TC-ports-storeRepository-108 | 店 1（"Sol"、リンク instagram:luna_tokyo）を `save` してある | `searchForAdmin("ＬＵＮＡ_TOK", 50)` | `[1]` |
| TC-ports-storeRepository-109 | `createdAt` が 1 < 2 < 3 < 4 の順に古い確認待ちの店 1〜4 を `save` してある | `listReviewQueue(null, 2)` で `[1, 2]` と `nextCursor` c を得た後、`save(店 2 を登録しないにしたもの, 1)` をしてから `listReviewQueue(c, 2)` | 2 回目の `stores` が `[3, 4]`、`nextCursor` が null |
| TC-ports-storeRepository-110 | 経度 139 に、掲載中の店 1（"Luna A"、緯度 36）・店 2（"Cafe Luna"、緯度 35）・店 3（"Luna B"、緯度 35.1）・店 4（"Luna"、緯度 37）・店 5（"Bar Luna"、緯度 35.2）を `save` してある | `searchListedByName("Luna", (35, 139), 20)` | `[4, 3, 1, 2, 5]` |
| TC-ports-storeRepository-111 | 同じ位置に、掲載中の店 1（"Luna B"）・店 2（"Luna A"）・店 3（"Luna A"）を `save` してある | `searchListedByName("Luna", (35.5, 139), 20)` | `[2, 3, 1]` |
| TC-ports-storeRepository-112 | 掲載中の店 1（"カフェ ルナ"、東京都台東区谷中1-2）・店 2（"カフェ ルナ"、群馬県高崎市本町1）・店 3（"本町珈琲"、群馬県高崎市本町1）を `save` してある | `searchListedByName("高崎 ルナ", null, 20)`、`searchListedByName("ルナ　カフェ", null, 20)`、`searchListedByName("カフェ ルナ 大阪", null, 20)` | 順に `[2]`、`[1, 2]`、`[]` |
| TC-ports-storeRepository-113 | 掲載中の店 1（"Luna"、群馬県高崎市本町1）を `save` してある | `searchListedByName("高崎", null, 20)`、`searchListedByName("高崎 本町", null, 20)` | どちらも `[]` |
| TC-ports-storeRepository-114 | 掲載中の店 1（"カフェ ルナ"）を、住所 "東京都渋谷区千駄ヶ谷1-2-3"、"山梨県南アルプス市飯野1"、"東京都港区芝１－２ Ａビル" のどれかで `save` してある | それぞれ `searchListedByName("千駄ヶ谷 カフェ", null, 20)`、`searchListedByName("南アルプス市 カフェ", null, 20)`、`searchListedByName("芝1-2 aビル カフェ", null, 20)` | どれも `[1]` |
| TC-ports-storeRepository-115 | 掲載中の店 1（"Cafe Luna"、東京都台東区谷中1-2）・店 2（"Bar Luna"、520-0001 滋賀県大津市 中央1）・店 3（"Luna"、東京都 渋谷区神南1）を `save` してある | `searchListedByName(q, null, 20)`。q は "京都 Luna"、"津市 Luna"、"東京 Luna"、"台東区谷中 Luna"、"中1 Luna"、"大津市 Luna"、"渋谷 Luna"、"渋谷区神南 Luna"、"520-0001 Luna"、"1滋賀県大津市 Luna" | 順に `[]`、`[]`、`[1, 3]`、`[1]`、`[1]`、`[2]`、`[3]`、`[3]`、`[2]`、`[2]` |
| TC-ports-storeRepository-116 | 掲載中の店 1（"Luna"）を、住所 "〒520−0001 大阪府 大阪市東住吉区駒川1-1"、"〒 520 - 0001 大阪府 大阪市 東住吉区駒川1-1"、"520ー0001 大阪府大阪市東住吉区駒川1-1"、"〒520―0001、大阪府大阪市東住吉区駒川1-1"、"〒 大阪府大阪市東住吉区駒川1-1" のどれかで `save` してある | `searchListedByName(q, null, 20)`。q は "大阪 Luna"、"東住吉区 Luna"、"住吉区 Luna"、"区駒川 Luna"、"Luna 大阪府 大阪市 東住吉区 大阪市 東住吉区駒川1-1"、"Luna 大阪府 大阪市 東住吉区 駒川1-1 大阪市" | 順に `[1]`、`[1]`、`[]`、`[]`、`[1]`、`[]` |
| TC-ports-storeRepository-117 | 掲載中の店 1（"市ヶ谷珈琲"、東京都千代田区九段南4-1）・店 2（"市ケ谷珈琲"、千葉県鎌ケ谷市中央1）・店 3（"喫茶 市ヶ谷珈琲"、千葉県鎌ヶ谷市中央1）を `save` してある | `searchListedByName(q, null, 20)`。q は "市ケ谷珈琲"、"市ヶ谷珈琲"、"鎌ヶ谷市 珈琲"、"鎌ケ谷 珈琲" | 順に `[2, 1, 3]`、`[2, 1, 3]`、`[3, 2]`、`[3, 2]` |
| TC-ports-storeRepository-118 | 掲載中の店 1（"Luna"）を、住所 "東京都東京都千代田区外神田3-14-5"、"東京都千代田区〒東京都千代田区外神田3-14-5"、"東京都千代田区〒101-0021 東京都千代田区外神田3-14-5"、"東京都千代田区東芝ビル 東京都千代田区外神田3-14-5"、"東京都\u200e千代田区外神田3-14-5" のどれかで `save` してある | `searchListedByName(q, null, 20)`。q は "京都 Luna"、"代田区 Luna"、"東京 Luna"、"千代田区 Luna"、"千代田区外神田3-14-5 Luna" | 順に `[]`、`[]`、`[1]`、`[1]`、`[1]` |
| TC-ports-storeRepository-119 | 確認待ちの店 1（"市ヶ谷珈琲"）・店 2（"市ケ谷珈琲"）を `save` してある | `searchForAdmin("市ヶ谷", 50)`、`searchForAdmin("市ケ谷", 50)` | どちらも `[2, 1]` |
| TC-ports-storeRepository-120 | 掲載中の店 1（"Luna"、東京都千代田区〒101-0021 東京都千代田区外神田3）・店 2（"Luna"、東京都千代田区外神田3-14-5 (東京都千代田区外神田)）を `save` してある | `searchListedByName("101-0021 Luna", null, 20)`、`searchListedByName("外神田3-14-5 Luna", null, 20)` | 順に `[1]`、`[2]` |
