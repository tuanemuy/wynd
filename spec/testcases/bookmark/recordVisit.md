# recordVisit

対象: [usecases/bookmark.md の recordVisit](../../usecases/bookmark.md#recordvisit)

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-bookmark-recordVisit-01 | 利用者 U1 が店 S1 を訪問なし・メモ「テラス席」で保存している。`countByStore(S1)` は `{ saved: 2, visited: 0 }`。`IdGenerator.newId` は V1、`Clock.now` は 2026-05-02T12:00Z | `recordVisit(U1, S1)` | `Visited`（V1、新しく保存した: `false`）。`find(U1, S1)` の訪問は `{ id: V1, visitedAt: 2026-05-02T12:00Z }` の 1 件で、メモは「テラス席」のまま（`Save.recordVisit`）。`countByStore(S1)` は `{ saved: 2, visited: 1 }` |
| TC-bookmark-recordVisit-02 | 利用者 U1 が店 S1 を保存し、訪問 V1（`visitedAt: 2026-04-10T18:00Z`）がある。`countByStore(S1)` は `{ saved: 2, visited: 1 }`。`IdGenerator.newId` は V2、`Clock.now` は 2026-05-02T12:00Z | `recordVisit(U1, S1)` | `Visited`（V2、新しく保存した: `false`）。`find(U1, S1)` の訪問は V1（2026-04-10T18:00Z）、V2（2026-05-02T12:00Z）の順の 2 件。`countByStore(S1)` は `{ saved: 2, visited: 1 }` のまま |
| TC-bookmark-recordVisit-05 | 利用者 U1 が店 S1 を訪問なしで保存した後、S1 が掲載をやめた。`IdGenerator.newId` は V1 | `recordVisit(U1, S1)` | `Visited`（V1、新しく保存した: `false`）。`find(U1, S1)` の訪問は V1 の 1 件 |
| TC-bookmark-recordVisit-11 | 掲載中の店 S1 がある。利用者 U1 は S1 を保存していない。`countByStore(S1)` は `{ saved: 1, visited: 0 }`。`IdGenerator.newId` は V1、`Clock.now` は 2026-05-02T12:00Z | `recordVisit(U1, S1)` | `Visited`（V1、新しく保存した: `true`）。`find(U1, S1)` は `savedAt: 2026-05-02T12:00Z`・訪問 `{ id: V1, visitedAt: 2026-05-02T12:00Z }` の 1 件・メモなしの保存（`Save.create`、`Save.recordVisit`、`SaveRecorder.add`）。`countByStore(S1)` は `{ saved: 2, visited: 1 }` |
| TC-bookmark-recordVisit-12 | 登録しないの店 S1 がある。利用者 U1 は S1 を保存していない | `recordVisit(U1, S1)` | `NotSavable`（`SaveRecorder.add`）。`find(U1, S1)` は `null` のまま |
| TC-bookmark-recordVisit-13 | 匿名の利用者 G の記録は `completeLogin` でアカウント A にまとめられ、G は消えている。掲載中の店 S1 がある | `recordVisit(G, S1)` | `UnknownUser`（`SaveRecorder.add`、F6 の失敗時の扱い）。`find(G, S1)` は `null` |
