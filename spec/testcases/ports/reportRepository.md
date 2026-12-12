# ReportRepository

定義: [domains/report.md#ReportRepository](../../domains/report.md#reportrepository)。参照先は呼び出し側が担保する前提として、各行の前に `StoreRepository.save` で、報告が参照する店（st1〜st101）を加えてある

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-ports-reportRepository-01 | 報告なし | `insert(R: id r1, storeId st1, kind "closed", createdAt 10:00, open, version 1)` | `findById(r1)` が R と全フィールドが同じ報告を返す |
| TC-ports-reportRepository-02 | 報告なし | `insert(id r1, kind "other", open, version 7)` の後、`findById(r1)` | kind が "other"、version が 1 の報告を返す |
| TC-ports-reportRepository-03 | 報告なし | `findById(r1)` | null |
| TC-ports-reportRepository-04 | `insert` で r1（open）を加え、version は 1 | `save(r1 を resolved にしたもの, 1)` | version 2 の報告を返す。`findById(r1)` が resolved、version 2 の報告を返す |
| TC-ports-reportRepository-05 | `insert` で r1（open）を加え、`save(r1, 1)` で version を 2 にしてある | `save(r1 を dismissed にしたもの, 1)` | `VersionConflict` を返す。`findById(r1)` が open、version 2 のまま |
| TC-ports-reportRepository-06 | 報告なし | `save(r1, 1)` | `NotFound` を返す。`findById(r1)` が null |
| TC-ports-reportRepository-07 | `insert` で r1（open）を加え、version は 1 | `save(r1 を resolved にしたもの, 1)` と `save(r1 を dismissed にしたもの, 1)` を同時に呼ぶ | 一方が version 2 の報告、もう一方が `VersionConflict` を返す。`findById(r1)` が成功したほうの状態の、version 2 の報告を返す |
| TC-ports-reportRepository-08 | 報告なし | `listOpen(null, 100)` | `{ reports: [], nextCursor: null }` |
| TC-ports-reportRepository-09 | `insert` で r1（open）を加えてある | `listOpen(null, 100)` | `{ reports: [r1], nextCursor: null }` |
| TC-ports-reportRepository-10 | `insert` で r1（createdAt 12:00）、r2（createdAt 10:00）、r3（createdAt 11:00）を加えてある | `listOpen(null, 100)` | reports が `[r2, r3, r1]` |
| TC-ports-reportRepository-11 | r1 = `00000000-0000-4000-8000-000000000001`、r2 = `00000000-0000-4000-8000-000000000002`。`insert` で r2（createdAt 10:00）、r1（createdAt 10:00）を加えてある | `listOpen(null, 100)` | reports が `[r1, r2]` |
| TC-ports-reportRepository-12 | `insert` で r1（open）、r2、r3 を加え、`save` で r2 を resolved、r3 を dismissed にしてある | `listOpen(null, 100)` | reports が `[r1]` |
| TC-ports-reportRepository-13 | `insert` で createdAt の異なる open の報告を 3 件加えてある | `listOpen(null, 3)` | 3 件すべてを古い順に返し、`nextCursor` が null |
| TC-ports-reportRepository-14 | `insert` で open の報告 a（10:00）、b（11:00）、c（12:00）、d（13:00）を加えてある | `listOpen(null, 3)` の後、返った `nextCursor` で `listOpen(nextCursor, 3)` | 1 回目は `[a, b, c]` と null でない `nextCursor`。2 回目は `[d]` と `nextCursor: null` |
| TC-ports-reportRepository-15 | `insert` で open の報告 a（10:00）、b（11:00）を加えてある | `listOpen(null, 1)` の後、返った `nextCursor` で `listOpen(nextCursor, 1)` | 1 回目は `[a]` と null でない `nextCursor`。2 回目は `[b]` と `nextCursor: null` |
| TC-ports-reportRepository-16 | `insert` で createdAt がすべて 10:00 の open の報告を 5 件加えてある | `listOpen(null, 2)` から `nextCursor` が null になるまで続きを読む | 5 件を `id` の順に、重複も漏れもなく返す |
| TC-ports-reportRepository-17 | `insert` で createdAt の異なる open の報告を 101 件加えてある | `listOpen(null, 100)` の後、返った `nextCursor` で `listOpen(nextCursor, 100)` | 1 回目は古い 100 件と null でない `nextCursor`。2 回目は最も新しい 1 件と `nextCursor: null` |
| TC-ports-reportRepository-18 | `insert` で r1（open）を加えてある | `save(r1 を resolved にしたもの, 1)` の直後に `listOpen(null, 100)` | reports が `[]` |
| TC-ports-reportRepository-19 | 報告なし | `listOpenByStores([st1])` | `[]` |
| TC-ports-reportRepository-20 | `insert` で r1（st1, open）を加えてある | `listOpenByStores([st1])` | `[r1]` |
| TC-ports-reportRepository-21 | `insert` で r1（st1, 12:00）、r2（st2, 10:00）、r3（st1, 11:00）、r4（st3, 09:00）、r5（st1, 08:00）を加え、`save` で r5 を resolved にしてある | `listOpenByStores([st1, st2])` | `[r2, r3, r1]` |
| TC-ports-reportRepository-22 | r1 = `00000000-0000-4000-8000-000000000001`、r2 = `00000000-0000-4000-8000-000000000002`。`insert` で r2（st2, 10:00）、r1（st1, 10:00）を加えてある | `listOpenByStores([st1, st2])` | `[r1, r2]` |
| TC-ports-reportRepository-23 | `insert` で st1〜st100 の店ごとに open の報告を 1 件と、st101 の open の報告を 1 件加えてある | `listOpenByStores([st1, …, st100])` | st1〜st100 の 100 件を返し、st101 の報告を含まない |
| TC-ports-reportRepository-24 | `insert` で r1（open）を加えてある | `listOpen(null, 101)` | 例外を投げる |
| TC-ports-reportRepository-25 | `insert` で st1〜st101 の店ごとに open の報告を 1 件加えてある | `listOpenByStores([st1, …, st101])` | 例外を投げる |
| TC-ports-reportRepository-26 | `insert` で open の報告 a（10:00）、b（11:00）、c（12:00）、d（13:00）を加えてある | `listOpen(null, 2)` で `[a, b]` と `nextCursor` k を得た後、`save(b を resolved にしたもの, 1)` をしてから `listOpen(k, 2)` | 2 回目の `reports` が `[c, d]`、`nextCursor` が null |
