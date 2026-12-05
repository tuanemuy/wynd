# markVisited

対象: [usecases/bookmark.md の markVisited](../../usecases/bookmark.md#markvisited)

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-bookmark-markVisited-01 | 利用者 U1 が店 S1 を `notVisited`・メモ「テラス席」で保存している。`countByStore(S1)` は `{ saved: 2, visited: 0 }`。`Clock.now` は 2026-05-02T12:00Z | `markVisited(U1, S1)` | `Visited`（保存は同時にしていない）。`find(U1, S1)` は `visited`（`visitedAt: 2026-05-02T12:00Z`）・メモ「テラス席」。`countByStore(S1)` は `{ saved: 2, visited: 1 }` |
| TC-bookmark-markVisited-02 | 利用者 U1 が店 S1 を保存し、`visited`（`visitedAt: 2026-04-10T18:00Z`）。`Clock.now` は 2026-05-02T12:00Z | `markVisited(U1, S1)` | `Visited`（保存は同時にしていない）。`find(U1, S1)` の `visitedAt` は 2026-04-10T18:00Z のまま（`Save.markVisited`）。`countByStore(S1)` は変わらない |
| TC-bookmark-markVisited-03 | 掲載中の店 S1 がある。利用者 U1 は S1 を保存していない。`Clock.now` は 2026-05-02T12:00Z | `markVisited(U1, S1)` | `Visited`（保存も同時にした）。`find(U1, S1)` は `savedAt: 2026-05-02T12:00Z`・`visited`（`visitedAt: 2026-05-02T12:00Z`）の保存。`countByStore(S1)` は保存の前より `saved` と `visited` がそれぞれ 1 多い |
| TC-bookmark-markVisited-04 | 住所待ちの店 S1 がある。利用者 U1 は S1 を保存していない | `markVisited(U1, S1)` | `NotPublic`（`Store.isPublic`）。`find(U1, S1)` は `null` |
| TC-bookmark-markVisited-05 | ID が S9 の店はなく、利用者 U1 の S9 の保存もない | `markVisited(U1, S9)` | `NotFound`。`listByUser(U1)` は変わらない |
| TC-bookmark-markVisited-06 | 店 S1 は掲載中の店 S2 にまとめた店。利用者 U1 は S2 を `notVisited` で保存している。`countByStore(S2)` は `{ saved: 1, visited: 0 }`。`Clock.now` は 2026-05-02T12:00Z | `markVisited(U1, S1)` | `Visited`（保存は同時にしていない）。`find(U1, S2)` は `visited`（`visitedAt: 2026-05-02T12:00Z`）。`find(U1, S1)` は `null`。`countByStore(S2)` は `{ saved: 1, visited: 1 }`（`StoreLocator.current`） |
