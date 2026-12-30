# PreviewRenderer

定義: [domains/store.md#PreviewRenderer](../../domains/store.md#previewrenderer)。アダプターとテスト用の偽物の両方が通す。C1 は `PreviewContent`（`storeId` 1、`revision` "r1"、`name` "Cafe Luna"、`category` `"cafe"`、`address` "東京都渋谷区道玄坂1-2-3"、`location` (35.6640, 139.6990)、`photoKey` null）。P・Pj・Pw は同じ写真の PNG・JPEG・WebP のバイト列、C1p は C1 の `photoKey` を写真の `ImageKey` にしたもの。C1 の `name`・`category`・`address`・`location`・`photoKey` のどれかを変えたもの（C1p を含む）は、`revision` も C1 と違う値にする

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-ports-previewRenderer-01 | なし | `render(C1, null)` | PNG として読めるバイト列を返し、画像の大きさが 1200×630 |
| TC-ports-previewRenderer-02 | なし | `render(C1p, P)` | PNG として読めるバイト列を返し、画像の大きさが 1200×630 |
| TC-ports-previewRenderer-03 | なし | `render(C1p, null)` と `render(C1p, P)` | 2 つのバイト列が違う |
| TC-ports-previewRenderer-04 | なし | `render(C1, null)` を 2 回 | 2 回のバイト列が同じ |
| TC-ports-previewRenderer-05 | なし | `render(C1p, P)` を 2 回 | 2 回のバイト列が同じ |
| TC-ports-previewRenderer-06 | なし | `render(C1, null)` と `render(C1 の name を "Sol Books" にしたもの, null)` | 2 つのバイト列が違う |
| TC-ports-previewRenderer-07 | なし | `render(C1, null)` と `render(C1 の category を "bar" にしたもの, null)` | 2 つのバイト列が違う |
| TC-ports-previewRenderer-08 | なし | `render(C1, null)` と `render(C1 の location を (34.6937, 135.5023) にしたもの, null)` | 2 つのバイト列が違う |
| TC-ports-previewRenderer-09 | なし | `render(C1p, Pj)` と `render(C1p, null)` | `render(C1p, Pj)` が PNG として読めるバイト列で画像の大きさが 1200×630。2 つのバイト列が違う |
| TC-ports-previewRenderer-10 | なし | `render(C1p, Pw)` と `render(C1p, null)` | `render(C1p, Pw)` が PNG として読めるバイト列で画像の大きさが 1200×630。2 つのバイト列が違う |
| TC-ports-previewRenderer-11 | なし | `render(C1p, 画像として読めないバイト列)` と `render(C1p, null)` | 前者が PNG として読めるバイト列で画像の大きさが 1200×630。2 つのバイト列が同じ |
| TC-ports-previewRenderer-12 | なし | `render(C1, null)` と `render(C1 の address を "京都府京都市中京区木屋町三条1-2" にしたもの, null)` | 2 つのバイト列が違う |
