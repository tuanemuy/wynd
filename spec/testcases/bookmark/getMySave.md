# getMySave

対象: [usecases/bookmark.md の getMySave](../../usecases/bookmark.md#getmysave)

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-bookmark-getMySave-01 | 掲載中の店 S1（店名「喫茶ひなた」、リンク `instagram:hinata_cafe`・`website:hinata.example`、住所「東京都台東区谷中1-2-3」）を、利用者 U1 がメモ「テラス席」で保存している | `getMySave(U1, S1)` | `Saved`。保存（メモ「テラス席」）と、店の要約（S1・「喫茶ひなた」・状態 `listed`）、リンクの列（`https://www.instagram.com/hinata_cafe`、`https://hinata.example` の順）、住所「東京都台東区谷中1-2-3」 |
| TC-bookmark-getMySave-02 | 住所待ちの店 S2（店名 `null`、リンク `instagram:no_place_shop`）を、利用者 U1 が `visited` で保存している | `getMySave(U1, S2)` | `Saved`。保存（`visited`）と、店の要約（S2・店名 `null`・状態 `awaiting`・位置 `null`）、リンクの列（`https://www.instagram.com/no_place_shop`）、住所 `null` |
| TC-bookmark-getMySave-03 | 店 S1 は店 S2 にまとめた店。利用者 U1 の保存は `mergeStores` で S2 に移っている | `getMySave(U1, S1)` | `Saved`。店の要約の ID は S2（`StoreLocator.current`） |
| TC-bookmark-getMySave-04 | 掲載中の店 S1 がある。利用者 U1 は S1 を保存していない | `getMySave(U1, S1)` | `NotSaved` |
| TC-bookmark-getMySave-05 | ID が S9 の店はない | `getMySave(U1, S9)` | `NotSaved` |
