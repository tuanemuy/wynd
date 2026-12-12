# getMySave

対象: [usecases/bookmark.md の getMySave](../../usecases/bookmark.md#getmysave)

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-bookmark-getMySave-01 | 掲載中の店 S1 を、利用者 U1 がメモ「テラス席」で保存している | `getMySave(U1, S1)` | `Saved`。保存（メモ「テラス席」）と、店の状態 `"listed"` |
| TC-bookmark-getMySave-02 | 住所待ちの店 S2 を、利用者 U1 が訪問 V1 の 1 件で保存している | `getMySave(U1, S2)` | `Saved`。保存（訪問 V1 の 1 件）と、店の状態 `"awaiting"`（`Store.savedStatus`） |
| TC-bookmark-getMySave-04 | 掲載中の店 S1 がある。利用者 U1 は S1 を保存していない | `getMySave(U1, S1)` | `NotSaved` |
| TC-bookmark-getMySave-05 | ID が S9 の店はない | `getMySave(U1, S9)` | `NotSaved` |
