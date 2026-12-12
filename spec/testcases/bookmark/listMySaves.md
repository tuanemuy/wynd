# listMySaves

対象: [usecases/bookmark.md の listMySaves](../../usecases/bookmark.md#listmysaves)

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-bookmark-listMySaves-01 | 利用者 U1 が、掲載中の店 S1（店名「喫茶ひなた」、リンク `instagram:hinata_cafe`、`category: "cafe"`、住所「東京都台東区谷中1-2-3」と位置 L1 の場所、`profile.iconKey: K1`）を 2026-04-01T09:00Z に訪問 2 件・メモ「テラス席」で、掲載中の店 S2（`profile: null`）を 2026-04-05T09:00Z に訪問なしで保存している。利用者 U2 が店 S3 を保存している | `listMySaves(U1, null)` | 2 件で、S2、S1 の順（保存した日の新しい順）。S1 の項目は、保存（2026-04-01T09:00Z・訪問の数 2・メモ「テラス席」）と、店の要約（「喫茶ひなた」・`"cafe"`・リンク `https://instagram.com/hinata_cafe`・住所「東京都台東区谷中1-2-3」・位置 L1・`ImageStorage.publicUrl(K1)` のURL・`"listed"`）。S2 の訪問の数は 0、アイコンのURLは `null`。S3 は含まない |
| TC-bookmark-listMySaves-02 | 利用者 U1 が店 S1〜S5 を保存した後、店がそれぞれ、閉店（S1）、掲載をやめた（S2）、確認待ち（S3、場所 P3）、住所待ち（S4、店名 `null`）、登録しない（S5、`rejectStore` による）になった | `listMySaves(U1, null)` | 5 件すべてを含む。店の状態は S1 が `"closed"`、S2 が `"withdrawn"`、S3 と S4 が `"awaiting"`、S5 が `"rejected"`（`Store.savedStatus`）。S3 の住所は P3 の住所。S4 の店名・住所・位置は `null` |
| TC-bookmark-listMySaves-03 | 利用者 U1 が、`category: "cafe"` の店 S1、`"bar"` の店 S2、`"food"` の店 S3 を保存している | `listMySaves(U1, ["cafe", "food"])` | S1 と S3 の 2 件。S2 は含まない |
