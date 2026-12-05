# SurveyRepository

定義: [domains/survey.md#SurveyRepository](../../domains/survey.md#surveyrepository)

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-ports-surveyRepository-01 | 自動調査なし | `insert(S: id sv1, area（center 35.68, 139.76、radiusMeters 1000）, startedBy u9, startedAt 10:00, progress 0/0, running（pageToken null）, version 1)` | ok を返す。`findById(sv1)` が S と全フィールドが同じ自動調査を返す |
| TC-ports-surveyRepository-02 | 自動調査なし | `insert(sv1, running, version 5)` の後、`findById(sv1)` | version 1 の自動調査を返す |
| TC-ports-surveyRepository-03 | 自動調査なし | `findById(sv1)` | null |
| TC-ports-surveyRepository-04 | `insert` で sv1（running）を加えてある | `insert(sv2, running)` | `AlreadyRunning` を返す。`findById(sv2)` が null、`listRunning()` が `[sv1]` |
| TC-ports-surveyRepository-05 | sv1・sv2・sv3 を 1 つずつ `insert` し、次を加える前に `save` で sv1 を completed、sv2 を cancelled、sv3 を failed にしてある | `insert(sv4, running)` | ok を返す。`listRunning()` が `[sv4]` |
| TC-ports-surveyRepository-06 | 自動調査なし | `insert(sv1, running)` と `insert(sv2, running)` を同時に呼ぶ | 一方が ok、もう一方が `AlreadyRunning` を返す。`listRunning()` が ok を返したほうの 1 件だけ |
| TC-ports-surveyRepository-07 | `insert` で sv1（running, pageToken null, progress 0/0）を加え、version は 1 | `save(sv1 を running（pageToken "p2"）、progress 3/2 にしたもの, 1)` | version 2 の自動調査を返す。`findById(sv1)` が pageToken "p2"、progress 3/2、version 2 の自動調査を返す |
| TC-ports-surveyRepository-08 | `insert` で sv1（running）を加え、`save(sv1, 1)` で version を 2 にしてある | `save(sv1 を cancelled にしたもの, 1)` | `VersionConflict` を返す。`findById(sv1)` が running、version 2 のまま |
| TC-ports-surveyRepository-09 | 自動調査なし | `save(sv1, 1)` | `NotFound` を返す。`findById(sv1)` が null |
| TC-ports-surveyRepository-10 | `insert` で sv1（running）を加え、version は 1 | `save(sv1 を cancelled にしたもの, 1)` と `save(sv1 の pageToken を "p2" にしたもの, 1)` を同時に呼ぶ | 一方が version 2 の自動調査、もう一方が `VersionConflict` を返す。`findById(sv1)` が成功したほうの内容の、version 2 の自動調査を返す |
| TC-ports-surveyRepository-11 | 自動調査なし | `listRunning()` | `[]` |
| TC-ports-surveyRepository-12 | `insert` で sv1（running）を加えてある | `listRunning()` | `[sv1]` |
| TC-ports-surveyRepository-13 | `insert` で sv1（running）を加えてある | `save(sv1 を completed にしたもの, 1)` の直後に `listRunning()` | `[]` |
| TC-ports-surveyRepository-14 | 自動調査なし | `listRecent(50)` | `[]` |
| TC-ports-surveyRepository-15 | `insert` で sv1 を加えてある | `listRecent(50)` | `[sv1]` |
| TC-ports-surveyRepository-16 | 1 件ずつ `insert` し、次を加える前に `save` で閉じて、sv1（startedAt 10:00, completed）、sv2（startedAt 12:00, failed）、sv3（startedAt 11:00, cancelled）、sv4（startedAt 13:00, running）を順に加えてある | `listRecent(50)` | `[sv4, sv2, sv3, sv1]` |
| TC-ports-surveyRepository-17 | startedAt の異なる自動調査を 3 件、1 件ずつ `insert` し、次を加える前に `save` で completed にしてある | `listRecent(1)` | 最も新しい 1 件 |
| TC-ports-surveyRepository-18 | startedAt の異なる自動調査を 50 件、1 件ずつ `insert` し、次を加える前に `save` で completed にしてある | `listRecent(50)` | 50 件すべてを新しい順に返す |
| TC-ports-surveyRepository-19 | startedAt の異なる自動調査を 51 件、1 件ずつ `insert` し、次を加える前に `save` で completed にしてある | `listRecent(50)` | 新しい順に 50 件を返し、最も古い 1 件を含まない |
| TC-ports-surveyRepository-20 | sv1 = `00000000-0000-4000-8000-000000000001`、sv2 = `00000000-0000-4000-8000-000000000002`、sv3 = `00000000-0000-4000-8000-000000000003`。1 件ずつ `insert` し、次を加える前に `save` で completed にして、sv3（startedAt 10:00）、sv1（startedAt 10:00）、sv2（startedAt 09:00）を加えてある | `listRecent(50)` | `[sv1, sv3, sv2]` |
| TC-ports-surveyRepository-21 | TC-ports-surveyRepository-20 と同じ 3 件 | `listRecent(1)` | `[sv1]` |
| TC-ports-surveyRepository-22 | `insert` で sv1 を加えてある | `listRecent(51)` | 例外を投げる |
