# setMemo

対象: [usecases/bookmark.md の setMemo](../../usecases/bookmark.md#setmemo)

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-bookmark-setMemo-01 | 利用者 U1 が店 S1 をメモなし・訪問 V1 の 1 件で保存している | `setMemo(U1, S1, " 窓際の席がいい ")` | `Updated`。`find(U1, S1)` のメモは「窓際の席がいい」で、訪問は V1 の 1 件のまま（`Memo`、`Save.setMemo`） |
| TC-bookmark-setMemo-02 | 利用者 U1 が店 S1 をメモ「テラス席」で保存している | `setMemo(U1, S1, "  ")` | `Updated`。`find(U1, S1)` のメモは `null`（`Memo` の「メモなし」） |
| TC-bookmark-setMemo-03 | 利用者 U1 が店 S1 をメモ「テラス席」で保存している | `setMemo(U1, S1, "1行目\n2行目")` | `InvalidMemo`（`Memo`）。`find(U1, S1)` のメモは「テラス席」のまま |
| TC-bookmark-setMemo-04 | 利用者 U1 は店 S1 を保存していない | `setMemo(U1, S1, "テラス席")` | `NotSaved`。`find(U1, S1)` は `null` のまま |
| TC-bookmark-setMemo-05 | 利用者 U1 が店 S1 を訪問なし・メモなしで保存している | 端末 1 の `setMemo(U1, S1, "テラス席")` と、端末 2 の `recordVisit(U1, S1)`（訪問 V1）を同時に呼ぶ | `Updated` と `Visited`（V1）。`find(U1, S1)` はメモ「テラス席」・訪問 V1 の 1 件 |
