# listReviewQueue

[usecases/store.md#listReviewQueue](../../usecases/store.md#listreviewqueue)

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-store-listReviewQueue-01 | 確認待ちの店 A（`createdAt` 12/01）、住所待ちの店 B（12/02）、レビュー待ちの掲載中の店 C（12/03）、レビュー済みの掲載中の店 D、登録しないの店 E、閉店の店 F、掲載をやめた店 G | `listReviewQueue(admin, cursor: null)` | 店の要約の列は A、B、C の順。続きのカーソルは `null` |
