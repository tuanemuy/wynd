# getStoreCounts

対象: [usecases/bookmark.md の getStoreCounts](../../usecases/bookmark.md#getstorecounts)

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-bookmark-getStoreCounts-01 | 掲載中の店 S1 を、アカウントの利用者 U1（`visited`）、匿名の利用者 U2（`visited`）、匿名の利用者 U3（`notVisited`）が保存している。店 S2 を U1 が保存している | `getStoreCounts(S1)` | `{ saved: 3, visited: 2 }`（`SaveRepository.countByStore`） |
