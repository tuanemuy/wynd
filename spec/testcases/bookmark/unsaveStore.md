# unsaveStore

対象: [usecases/bookmark.md の unsaveStore](../../usecases/bookmark.md#unsavestore)

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-bookmark-unsaveStore-01 | 利用者 U1 が店 S1 を保存し、訪問 2 件とメモ「テラス席」がある。`countByStore(S1)` は `{ saved: 3, visited: 2 }` | `unsaveStore(U1, S1)` | `Unsaved`。`find(U1, S1)` は `null`。`countByStore(S1)` は `{ saved: 2, visited: 1 }` |
| TC-bookmark-unsaveStore-02 | 利用者 U1 は店 S1 を保存していない。`countByStore(S1)` は `{ saved: 1, visited: 0 }` | `unsaveStore(U1, S1)` | `NotSaved`。`countByStore(S1)` は `{ saved: 1, visited: 0 }` のまま |
