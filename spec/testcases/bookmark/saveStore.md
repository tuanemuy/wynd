# saveStore

対象: [usecases/bookmark.md の saveStore](../../usecases/bookmark.md#savestore)

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-bookmark-saveStore-01 | 掲載中の店 S1 がある。利用者 U1 は S1 を保存していない。`countByStore(S1)` は `{ saved: 2, visited: 1 }`。`Clock.now` は 2026-05-01T10:00Z | `saveStore(U1, S1)` | `Saved`（S1）。`find(U1, S1)` は `savedAt: 2026-05-01T10:00Z`・`notVisited`・メモなしの保存（`Save.create`）。`countByStore(S1)` は `{ saved: 3, visited: 1 }` |
| TC-bookmark-saveStore-02 | 店 S1 は店 S2（掲載中）にまとめた店。利用者 U1 はどちらも保存していない | `saveStore(U1, S1)` | `Saved`（S2）。`find(U1, S2)` に保存がある。`find(U1, S1)` は `null`（`StoreLocator.current`） |
| TC-bookmark-saveStore-03 | 掲載中の店 S1 を利用者 U1 が 2026-04-01T09:00Z に保存し、「行った」とメモ「テラス席」がある | `saveStore(U1, S1)` | `AlreadySaved`。`find(U1, S1)` は `savedAt: 2026-04-01T09:00Z`・`visited`・メモ「テラス席」のまま。`countByStore(S1)` は変わらない |
| TC-bookmark-saveStore-04 | 確認待ちの店 S1 がある。利用者 U1 は S1 を保存していない | `saveStore(U1, S1)` | `NotPublic`（`Store.isPublic`）。`find(U1, S1)` は `null` |
| TC-bookmark-saveStore-05 | ID が S9 の店はない | `saveStore(U1, S9)` | `NotFound`。`listByUser(U1)` は変わらない |
