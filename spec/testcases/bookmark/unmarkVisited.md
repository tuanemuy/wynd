# unmarkVisited

対象: [usecases/bookmark.md の unmarkVisited](../../usecases/bookmark.md#unmarkvisited)

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-bookmark-unmarkVisited-01 | 利用者 U1 が店 S1 を 2026-04-01T09:00Z に保存し、`visited`・メモ「テラス席」がある。`countByStore(S1)` は `{ saved: 2, visited: 1 }` | `unmarkVisited(U1, S1)` | `Unvisited`。`find(U1, S1)` は `savedAt: 2026-04-01T09:00Z`・`notVisited`・メモ「テラス席」（`Save.unmarkVisited`）。`countByStore(S1)` は `{ saved: 2, visited: 0 }` |
| TC-bookmark-unmarkVisited-02 | 利用者 U1 は店 S1 を保存していない | `unmarkVisited(U1, S1)` | `NotSaved`。`find(U1, S1)` は `null` のまま |
