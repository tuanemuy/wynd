# listMyVisits

対象: [usecases/bookmark.md の listMyVisits](../../usecases/bookmark.md#listmyvisits)

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-bookmark-listMyVisits-01 | 利用者 U1 が、掲載中の店 S1（店名「喫茶ひなた」、最初のリンク `instagram:hinata_cafe`）を訪問 V1（2026-04-02T19:00Z）・V3（2026-04-20T12:00Z）で、閉店の店 S2（店名「パン屋こむぎ」、最初のリンク `website:komugi.example`）を訪問 V2（2026-04-10T18:00Z）で、店 S3 を訪問なしで保存している。利用者 U2 が S1 を訪問 V4 で保存している | `listMyVisits(U1)` | 3 件で、V3（S1・「喫茶ひなた」・`https://instagram.com/hinata_cafe`・公開する店）、V2（S2・「パン屋こむぎ」・`https://komugi.example`・公開する店）、V1（S1・「喫茶ひなた」・`https://instagram.com/hinata_cafe`・公開する店）の順（行った日時の新しい順）。S3 の項目と V4 は含まない |
| TC-bookmark-listMyVisits-02 | 利用者 U1 が、住所待ちの店 S1（店名 `null`、リンク `instagram:no_place_shop`）を訪問 V1 で保存している | `listMyVisits(U1)` | 1 件。V1 と、店の要約（S1・店名 `null`・最初のリンク `https://instagram.com/no_place_shop`・公開しない店（`Store.isPublic`）） |
