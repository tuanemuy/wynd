# setMemo

対象: [usecases/bookmark.md の setMemo](../../usecases/bookmark.md#setmemo)

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-bookmark-setMemo-01 | 利用者 U1 が店 S1 をメモなし・`visited` で保存している | `setMemo(U1, S1, " 窓際の席がいい ")` | `Updated`。`find(U1, S1)` のメモは「窓際の席がいい」で、`visited` は変わらない（`Memo`、`Save.setMemo`） |
| TC-bookmark-setMemo-02 | 利用者 U1 が店 S1 をメモ「テラス席」で保存している | `setMemo(U1, S1, "  ")` | `Updated`。`find(U1, S1)` のメモは `null`（`Memo` の「メモなし」） |
| TC-bookmark-setMemo-03 | 利用者 U1 が店 S1 をメモ「テラス席」で保存している | `setMemo(U1, S1, "1行目\n2行目")` | `InvalidMemo`（`Memo`）。`find(U1, S1)` のメモは「テラス席」のまま |
| TC-bookmark-setMemo-04 | 利用者 U1 は店 S1 を保存していない | `setMemo(U1, S1, "テラス席")` | `NotSaved`。`find(U1, S1)` は `null` のまま |
