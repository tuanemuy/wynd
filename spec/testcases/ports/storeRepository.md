# StoreRepository

定義: [domains/store.md#StoreRepository](../../domains/store.md#storerepository)。`stores` は対象の `StoreRepository`、`uow` は `UnitOfWork<BookmarkTx>`。店の ID は `00000000-0000-0000-0000-000000000001` のような UUID で、本文では末尾の数で書く（id 1 < id 2）。I1・I2 は `OwnerIdentity`（`instagram` / `"111"`、`instagram` / `"222"`）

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
| TC-ports-storeRepository-10 | `save(A: id 1、掲載中、本人確認 I1, null)` で加えてある | `save(B: id 2、掲載中、本人確認 I1, null)` | `VerificationConflict { storeId: 1 }` を返す。`findById(2)` が null |
| TC-ports-storeRepository-11 | `save(A: id 1、掲載中、本人確認 I1, null)` と `save(B: id 2、掲載中、本人確認なし, null)` で加えてある | `save(B を本人確認 I1 にしたもの, 1)` | `VerificationConflict { storeId: 1 }` を返す。`findById(2)` が本人確認なし・`version` 1 の店を返し、`findVerifiedByOwner(I1)` が A を返す |
| TC-ports-storeRepository-12 | `save(A: id 1、掲載中、本人確認 I1, null)` と `save(B: id 2、掲載中、本人確認なし, null)` で加えてある | `save(A を本人確認なしにしたもの, 1)` の後、`save(B を本人確認 I1 にしたもの, 1)` | どちらも ok を返す。`findVerifiedByOwner(I1)` が B を返す |
| TC-ports-storeRepository-13 | `save(A: id 1、掲載中、本人確認 I1, null)` で加えてある | `save(A の店名を変えて本人確認 I1 のままのもの, 1)` | ok を返し、戻り値の `version` が 2 |
| TC-ports-storeRepository-14 | `save(A: id 1、掲載中、本人確認 I1, null)` で加えてある | `save(B: id 2、掲載中、本人確認 I2, null)` | ok を返す。`findVerifiedByOwner(I2)` が B を返す |
| TC-ports-storeRepository-15 | `save(A: id 1, null)` で加えてある | `save(A の店名を "X" にしたもの, 1)` と `save(A の店名を "Y" にしたもの, 1)` を同時に呼ぶ | 一方が ok、もう一方が `VersionConflict` を返す。`findById(1)` が ok を返したほうの店名で `version` 2 |
| TC-ports-storeRepository-16 | 店なし | `save(A: id 1、リンク instagram:a, null)` と `save(B: id 2、リンク instagram:a, null)` を同時に呼ぶ | 一方が ok、もう一方が ok を返した店の ID の `LinkConflict` を返す。`findByLinkKey("instagram:a")` が ok を返したほうの店を返し、もう一方の `findById` が null |
| TC-ports-storeRepository-17 | `save(A: id 1、掲載中、本人確認なし, null)` と `save(B: id 2、掲載中、本人確認なし, null)` で加えてある | `save(A を本人確認 I1 にしたもの, 1)` と `save(B を本人確認 I1 にしたもの, 1)` を同時に呼ぶ | 一方が ok、もう一方が ok を返した店の ID の `VerificationConflict` を返す。`findVerifiedByOwner(I1)` が ok を返したほうの店を返す |
| TC-ports-storeRepository-18 | 店なし | `save(A: id 1、リンク instagram:a, null)` と `save(B: id 1、リンク instagram:b, null)` を同時に呼ぶ | 一方が ok、もう一方が `DuplicateId` を返す。`findById(1)` が ok を返したほうの店を返す |
| TC-ports-storeRepository-19 | 店なし | `findById(1)` | null |
| TC-ports-storeRepository-20 | `save(A: id 1, null)` と `save(B: id 2, null)` で加え、`save(A をまとめた店（mergedInto 2）にしたもの, 1)` で保存してある | `findById(1)` | `kind: "merged"`、`mergedInto` 2、`version` 2 の店を返す |
| TC-ports-storeRepository-21 | `save(A: id 1、住所待ち、リンク instagram:a と website:a.example, null)` で加えてある | `findByLinkKey("website:a.example")` | A を返す |
| TC-ports-storeRepository-22 | `save(A: id 1、掲載をやめた、リンク instagram:a, null)` で加えてある | `findByLinkKey("instagram:a")` | A を返す |
| TC-ports-storeRepository-23 | `save(A: id 1、リンク instagram:a, null)` で加えてある | `findByLinkKey("instagram:b")` | null |
| TC-ports-storeRepository-24 | `save(A: id 1、掲載中、本人確認 I1, null)` で加えてある | `findVerifiedByOwner(I1)` | A を返す |
| TC-ports-storeRepository-25 | `save(A: id 1、掲載中、本人確認なし、リンク instagram:owner1, null)` で加えてある（owner1 は I1 でログインした店の人のアカウント名） | `findVerifiedByOwner(I1)` | null |
| TC-ports-storeRepository-26 | `save(A: id 1、掲載をやめた、本人確認 I1, null)` で加えてある | `findVerifiedByOwner(I1)` | A を返す |
| TC-ports-storeRepository-27 | `save` で A（id 1）・B（id 2）・C（id 3）を加え、`save(C をまとめた店（mergedInto 1）にしたもの, 1)` で保存してある。id 9 の店はない | `findManyByIds([3, 9, 1, 2])` | `[C（まとめた店）, A, B]` をこの順に返す |
| TC-ports-storeRepository-28 | `save(A: id 1, null)` で加えてある | `findManyByIds([])` | `[]` |
| TC-ports-storeRepository-29 | `save(A: id 1, null)` で加えてある | `findManyByIds([8, 9])` | `[]` |
| TC-ports-storeRepository-30 | `save(A: id 1、掲載中、placeRef "R1", null)` で加えてある | `existsWithPlaceRef("R1")` | `true` |
| TC-ports-storeRepository-31 | `save(A: id 1、登録しない、placeRef "R1", null)` で加えてある | `existsWithPlaceRef("R1")` | `true` |
| TC-ports-storeRepository-32 | `save(A: id 1、placeRef "R1", null)` で加えてある | `existsWithPlaceRef("R2")` | `false` |
| TC-ports-storeRepository-33 | `save(A: id 1、placeRef "R1", null)` と `save(B: id 2、placeRef なし, null)` で加え、`save(A をまとめた店（mergedInto 2）にしたもの, 1)` で保存してある | `existsWithPlaceRef("R1")` | `false` |
| TC-ports-storeRepository-34 | `save` で店 1〜5 を加え、店 1 と店 2 を mergedInto 5、店 3 を mergedInto 1、店 4 を mergedInto 3 のまとめた店にして `save` してある | `listMergedInto(5)` | 店 1 と店 2 の ID を、順を問わず返す（店 3・店 4 を含まない） |
| TC-ports-storeRepository-35 | `save(A: id 1, null)` で加えてある | `listMergedInto(1)` | `[]` |
| TC-ports-storeRepository-36 | 範囲 Bd = `{ south: 35.0, west: 139.0, north: 36.0, east: 140.0 }`、中心 C0 = (35.5, 139.5)。Bd の中の位置で `save` した店: 1 掲載中（レビュー待ち、(35.5, 139.6)）、2 掲載中（レビュー済み、(35.5, 139.7)）、3 閉店、4 掲載をやめた、5 確認待ち、6 登録しない、7 まとめた店（まとめる前は掲載中） | `listListedInBounds(Bd, C0, null, 500)` | `[1, 2]` |
| TC-ports-storeRepository-37 | 掲載中の店 1（(35.5, 139.6)）と店 2（(36.5, 139.5)、Bd の外）を `save` してある | `listListedInBounds(Bd, C0, null, 500)` | `[1]` |
| TC-ports-storeRepository-38 | Bd の中に、掲載中の店 1（cafe）・店 2（bar）・店 3（food）を `save` してある | `listListedInBounds(Bd, C0, ["cafe", "bar"], 500)` | 店 1 と店 2 だけを返す |
| TC-ports-storeRepository-39 | TC-ports-storeRepository-38 と同じ | `listListedInBounds(Bd, C0, null, 500)` | 店 1・店 2・店 3 を返す |
| TC-ports-storeRepository-40 | TC-ports-storeRepository-38 と同じ | `listListedInBounds(Bd, C0, [], 500)` | `[]` |
| TC-ports-storeRepository-41 | Bd の中に、掲載中の店 1（(35.5, 139.9)）・店 2（(35.5, 139.6)）・店 3（(35.5, 139.7)）を `save` してある | `listListedInBounds(Bd, C0, null, 500)` | `[2, 3, 1]` |
| TC-ports-storeRepository-42 | Bd の中に、掲載中の店 2（(35.5, 139.6)）と店 1（(35.5, 139.4)）を `save` してある（C0 からの距離が同じ） | `listListedInBounds(Bd, C0, null, 500)` | `[1, 2]` |
| TC-ports-storeRepository-43 | 経度 180 度をまたぐ範囲 Bw = `{ south: 0, west: 179.0, north: 10, east: -179.0 }`。掲載中の店 1（(5, 179.5)）・店 2（(5, -179.8)）・店 3（(5, 0)）を `save` してある | `listListedInBounds(Bw, (5, 179.9), null, 500)` | `[2, 1]` |
| TC-ports-storeRepository-44 | Bd の中に掲載中の店がない | `listListedInBounds(Bd, C0, null, 500)` | `[]` |
| TC-ports-storeRepository-45 | Bd の中に掲載中の店 1 だけを `save` してある | `listListedInBounds(Bd, C0, null, 500)` | `[1]` |
| TC-ports-storeRepository-46 | Bd の中に、C0 からの距離がすべて違う掲載中の店を 500 件 `save` してある | `listListedInBounds(Bd, C0, null, 500)` | 500 件すべてを C0 に近い順に返す |
| TC-ports-storeRepository-47 | Bd の中に、C0 からの距離がすべて違う掲載中の店を 501 件 `save` してある | `listListedInBounds(Bd, C0, null, 500)` | C0 に近い順の 500 件を返し、最も遠い店を含まない |
| TC-ports-storeRepository-48 | `save` した店: 1 掲載中（レビュー待ち、"Luna Cafe"）、2 掲載中（レビュー済み、"Luna Bar"）、3 閉店（"Luna Closed"）、4 掲載をやめた（"Luna Gone"）、5 確認待ち（"Luna Draft"）、6 掲載中（"Sol"） | `searchListedByName("Luna", 20)` | 店 1 と店 2 だけを返す |
| TC-ports-storeRepository-49 | 掲載中の店 1（"Cafe Luna"）を `save` してある | `searchListedByName("Luna", 20)` | `[1]` |
| TC-ports-storeRepository-50 | 掲載中の店 1（"LUNA"）を `save` してある | `searchListedByName("luna", 20)` | `[1]` |
| TC-ports-storeRepository-51 | 掲載中の店 1（"ＬＵＮＡ"、全角）を `save` してある | `searchListedByName("LUNA", 20)` | `[1]` |
| TC-ports-storeRepository-52 | 掲載中の店 1（"ｶﾌｪ ﾙﾅ"、半角カタカナ）を `save` してある | `searchListedByName("カフェ", 20)` | `[1]` |
| TC-ports-storeRepository-53 | 掲載中の店 1（"カフェ ルナ"）を `save` してある | `searchListedByName("かふぇ", 20)` | `[1]` |
| TC-ports-storeRepository-54 | 掲載中の店 1（"Luna Cafe"）・店 2（"Cafe Luna"）・店 3（"Luna Bar"）を `save` してある | `searchListedByName("Luna", 20)` | `[3, 1, 2]` |
| TC-ports-storeRepository-55 | 掲載中の店 1（"Sol"）を `save` してある | `searchListedByName("Luna", 20)` | `[]` |
| TC-ports-storeRepository-56 | 掲載中の店 1（"Luna"）・店 2（"Sol"）を `save` してある | `searchListedByName("Luna", 20)` | `[1]` |
| TC-ports-storeRepository-57 | 掲載中の店 "Luna 01"〜"Luna 20" の 20 件を `save` してある | `searchListedByName("Luna", 20)` | "Luna 01"〜"Luna 20" の 20 件をこの順に返す |
| TC-ports-storeRepository-58 | 掲載中の店 "Luna 01"〜"Luna 21" の 21 件を `save` してある | `searchListedByName("Luna", 20)` | "Luna 01"〜"Luna 20" の 20 件をこの順に返し、"Luna 21" を含まない |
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
| TC-ports-storeRepository-76 | 掲載中の店 1（本人確認 I1、`photoKey` K2）を `save` してある | `isImageReferenced(K2)` | `true` |
| TC-ports-storeRepository-77 | 登録しないの店 1（`profile.iconKey` K1）を `save` してある | `isImageReferenced(K1)` | `true` |
| TC-ports-storeRepository-78 | 店 1（`profile.iconKey` K1）を `save` してある | `isImageReferenced(K3)` | `false` |
| TC-ports-storeRepository-79 | `save(A: id 1、本人確認 I1、photoKey K2, null)` で加えてある | `save(A の photoKey を null にしたもの, 1)` の後、`isImageReferenced(K2)` | `false` |
| TC-ports-storeRepository-80 | Bd の中に、掲載中の店 1（"Luna"）を `save` してある | `save(店 1 を閉店にしたもの, 1)` の後、すぐに `listListedInBounds(Bd, C0, null, 500)` と `searchListedByName("Luna", 20)` | どちらも `[]` |
| TC-ports-storeRepository-81 | `stores.save(A: id 1、店名 "Luna", null)` で加えてある | `uow.run(work)`。`work` は `tx.stores.save(A の店名を "Sol" にしたもの, 1)` をした後に例外 E を投げる | `run` が E を投げる。`stores.findById(1)` が店名 "Luna"・`version` 1 の店を返す |
| TC-ports-storeRepository-82 | 店なし | `uow.run(work)`。`work` は `tx.stores.save(A: id 1、リンク instagram:a, null)` の後、`tx.stores.findById(1)` と `tx.stores.findByLinkKey("instagram:a")` を読んで返す | `run` が A と A を返す |
| TC-ports-storeRepository-83 | 店なし | `uow.run(work)`。`work` は `tx.stores.save(A: id 1、リンク instagram:a, null)` の後、スコープの外の `stores.findById(1)` と `stores.findByLinkKey("instagram:a")` を読んで返す | `run` が null と null を返す。`run` の後は `stores.findById(1)` が A を返す |
| TC-ports-storeRepository-84 | `stores.save(A: id 1、リンク instagram:a, null)` で加えてある | `uow.run(work)`。`work` は `tx.stores.save(B: id 2、リンク instagram:b, null)` の後、`tx.stores.save(C: id 3、リンク instagram:a, null)` が返す `LinkConflict` を例外にせず値を返す | `run` が値を返す。`stores.findById(2)` が B、`stores.findById(3)` が null |
| TC-ports-storeRepository-85 | `stores.save(A: id 1、リンク instagram:a, null)` で加えてある | `uow.run(work)`。`work` は `tx.stores.save(B: id 2、リンク instagram:b, null)` の後、`tx.stores.save(C: id 3、リンク instagram:a, null)` が返す `LinkConflict` を例外 E にして投げる | `run` が E を投げる。`stores.findById(2)` と `stores.findById(3)` がどちらも null |
| TC-ports-storeRepository-86 | `stores.save(A: id 1、リンク instagram:a, null)` と `stores.save(B: id 2、リンク instagram:b, null)` で加えてある | `uow.run(work)`。`work` は `tx.stores.save(A をまとめた店（mergedInto 2）にしたもの, 1)` の後、`tx.stores.save(B のリンクに instagram:a を足したもの, 1)` をして値を返す | どちらの `save` も ok を返す。`stores.findById(1)` がまとめた店、`stores.findByLinkKey("instagram:a")` が B、`stores.listMergedInto(2)` が `[1]` |
| TC-ports-storeRepository-87 | 店なし | `save(A: id 1、確認待ち, 3)` | `NotFound` を返す。`findById(1)` が null |
| TC-ports-storeRepository-88 | 掲載中の店 4（"Luna"）・店 3（"Luna"）・店 1（"Cafe Luna"）・店 2（"Bar Luna"）を `save` してある | `searchListedByName("Luna", 20)` | `[3, 4, 2, 1]` |
| TC-ports-storeRepository-89 | 確認待ちの店 1（"Luna b"）・店 2（"ＬＵＮＡ a"、全角）を `save` してある | `searchForAdmin("luna", 50)` | `[2, 1]` |
| TC-ports-storeRepository-90 | 掲載中の店 1（(35.0, 139.5)、Bd の南の境界上）・店 2（(35.5, 140.0)、Bd の東の境界上）を `save` してある | `listListedInBounds(Bd, C0, null, 500)` | 店 1 と店 2 を返す |
| TC-ports-storeRepository-91 | 範囲 Bn = `{ south: 59.0, west: 9.0, north: 61.0, east: 12.0 }`。掲載中の店 1（(60.6, 10.0)、中心から北へ約 67km）と店 2（(60.0, 10.9)、中心から東へ約 50km）を `save` してある | `listListedInBounds(Bn, (60.0, 10.0), null, 500)` | `[2, 1]` |
| TC-ports-storeRepository-92 | Bd の中に掲載中の店 1 を `save` してある | `listListedInBounds(Bd, C0, null, 501)` | 例外を投げる |
