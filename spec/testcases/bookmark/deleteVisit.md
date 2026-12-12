# deleteVisit

対象: [usecases/bookmark.md の deleteVisit](../../usecases/bookmark.md#deletevisit)

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-bookmark-deleteVisit-01 | 利用者 U1 が店 S1 を 2026-04-01T09:00Z に保存し、訪問 V1 の 1 件とメモ「テラス席」がある。`countByStore(S1)` は `{ saved: 2, visited: 1 }` | `deleteVisit(U1, S1, V1)` | `Deleted`。`find(U1, S1)` は `savedAt: 2026-04-01T09:00Z`・訪問なし・メモ「テラス席」の保存（`Save.removeVisit`）。`countByStore(S1)` は `{ saved: 2, visited: 0 }` |
| TC-bookmark-deleteVisit-02 | 利用者 U1 が店 S1 を保存し、訪問 V1 の 1 件がある。V2 の訪問はない | `deleteVisit(U1, S1, V2)` | `VisitNotFound`（`Save.removeVisit`）。`find(U1, S1)` の訪問は V1 の 1 件のまま |
| TC-bookmark-deleteVisit-03 | 利用者 U1 は店 S1 を保存していない | `deleteVisit(U1, S1, V1)` | `NotSaved`。`find(U1, S1)` は `null` のまま |
