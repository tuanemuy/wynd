# ImageStorage

定義: [domains/store.md#ImageStorage](../../domains/store.md#imagestorage)。`images` は対象の `ImageStorage`。`putFromUrl` の取得先は、テストが用意したURL（決まった内容を返す、届かない、ないと答える）

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-ports-imageStorage-01 | 画像なし | `put(PNG の 1KB のバイト列 B1, "image/png")` | ok で `ImageKey` K を返す。`read(K)` が B1 と同じバイト列 |
| TC-ports-imageStorage-02 | 画像なし | `put(JPEG のバイト列 B2, "image/jpeg")` | ok で `ImageKey` K を返す。`read(K)` が B2 と同じバイト列 |
| TC-ports-imageStorage-03 | 画像なし | `put(WebP のバイト列 B3, "image/webp")` | ok で `ImageKey` K を返す。`read(K)` が B3 と同じバイト列 |
| TC-ports-imageStorage-04 | 画像なし | `put(GIF のバイト列, "image/gif")` | `InvalidImage` を返す |
| TC-ports-imageStorage-05 | 画像なし | `put(画像でないテキストのバイト列, "image/png")` | `InvalidImage` を返す |
| TC-ports-imageStorage-06 | 画像なし | `put(10×2^20 + 1 バイトの PNG のバイト列, "image/png")` | `InvalidImage` を返す |
| TC-ports-imageStorage-07 | 画像なし | `put(ちょうど 10×2^20 バイトの PNG のバイト列 B4, "image/png")` | ok で `ImageKey` K を返す。`read(K)` が B4 と同じバイト列 |
| TC-ports-imageStorage-08 | 画像なし | `put(B1, "image/png")` を 2 回 | 2 回とも ok で、違う `ImageKey` K1・K2 を返す。`read(K1)` と `read(K2)` がどちらも B1 |
| TC-ports-imageStorage-09 | URL U1 が PNG のバイト列 B1 を返す | `putFromUrl(U1)` | ok で `ImageKey` K を返す。`read(K)` が B1 と同じバイト列 |
| TC-ports-imageStorage-10 | URL U2 は、そこに何もないと答える | `putFromUrl(U2)` | `ImageUnavailable` を返す |
| TC-ports-imageStorage-11 | URL U3 のホストに届かない | `putFromUrl(U3)` | `ImageUnavailable` を返す |
| TC-ports-imageStorage-12 | URL U4 が GIF のバイト列を返す | `putFromUrl(U4)` | `InvalidImage` を返す |
| TC-ports-imageStorage-13 | URL U5 が HTML のページを返す | `putFromUrl(U5)` | `InvalidImage` を返す |
| TC-ports-imageStorage-14 | URL U6 が 10×2^20 + 1 バイトの PNG のバイト列を返す | `putFromUrl(U6)` | `InvalidImage` を返す |
| TC-ports-imageStorage-15 | `put(B1, "image/png")` で K を置いてある | `publicUrl(K)` で得たURLを、認証なしで読む | B1 と同じバイト列を読める |
| TC-ports-imageStorage-16 | `put(B1, "image/png")` で K を置いてある | `delete(K)` | 成功する。`read(K)` が null |
| TC-ports-imageStorage-17 | `put` で K を置き、`delete(K)` で消してある | `delete(K)` | 成功する。`read(K)` が null |
| TC-ports-imageStorage-18 | `put` で K1・K2・K3 をこの順に置き、その後の時刻を T とする | `listKeys(T, null, 500)` | `keys` が `[K1, K2, K3]`、`nextCursor` が null |
| TC-ports-imageStorage-19 | `put` で K1 を置き、その後の時刻を T とし、その後に `put` で K2 を置く | `listKeys(T, null, 500)` | `keys` が `[K1]`、`nextCursor` が null |
| TC-ports-imageStorage-20 | 時刻 T を取り、その後に `put` で K1 を置く | `listKeys(T, null, 500)` | `keys` が `[]`、`nextCursor` が null |
| TC-ports-imageStorage-21 | `put` で K1 だけを置き、その後の時刻を T とする | `listKeys(T, null, 500)` | `keys` が `[K1]`、`nextCursor` が null |
| TC-ports-imageStorage-22 | `put` で 500 個を置き、その後の時刻を T とする | `listKeys(T, null, 500)` | 500 個すべてを置いた順に返し、`nextCursor` が null |
| TC-ports-imageStorage-23 | `put` で 501 個を置き、その後の時刻を T とする | `listKeys(T, null, 500)` の後、返った `nextCursor` で `listKeys(T, nextCursor, 500)` | 1 回目は最初に置いた 500 個を置いた順に返し、`nextCursor` が null でない。2 回目は最後に置いた 1 個と `nextCursor` null |
| TC-ports-imageStorage-24 | `put` で K1〜K5 をこの順に置き、その後の時刻を T とする | `listKeys(T, null, 2)` から、返った `nextCursor` で続きを `nextCursor` が null になるまで読む | `[K1, K2]`、`[K3, K4]`、`[K5]` の 3 回で終わり、最後の `nextCursor` が null |
| TC-ports-imageStorage-25 | `put` で K1・K2 をこの順に置き、`delete(K1)` で消し、その後の時刻を T とする | `listKeys(T, null, 500)` | `keys` が `[K2]` |
| TC-ports-imageStorage-26 | 画像なし | `put(PNG のバイト列 B1, "image/jpeg")` | `InvalidImage` を返す |
| TC-ports-imageStorage-27 | `put` で K1 を置き、その後の時刻を T とする | `listKeys(T, null, 0)` | 例外を投げる |
| TC-ports-imageStorage-28 | `put` で K1〜K4 をこの順に置き、その後の時刻を T とする | `listKeys(T, null, 2)` で `[K1, K2]` と `nextCursor` c を得た後、`delete(K2)` をしてから `listKeys(T, c, 2)` | 2 回目の `keys` が `[K3, K4]`、`nextCursor` が null |
