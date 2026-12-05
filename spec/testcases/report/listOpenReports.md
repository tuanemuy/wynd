# listOpenReports

対象: [usecases/report.md の listOpenReports](../../usecases/report.md#listopenreports)

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-report-listOpenReports-01 | A1 は管理者（以下の行も同じ）。未処理の報告 R1（店 S1、`"closed"`、補足 `null`、2026-05-02T10:00Z）と R2（店 S2、`"wrongInfo"`、補足「住所が違う」、2026-05-01T10:00Z）がある。報告 R3（2026-04-30T10:00Z）は処理済み、R4（2026-04-29T10:00Z）は対応しないで閉じている | `listOpenReports(A1, null)` | 報告の列は R2、R1 の順（受けた日時の古い順）。R2 の項目は R2・S2・`"wrongInfo"`・「住所が違う」・2026-05-01T10:00Z。R3 と R4 は含まない。続きのカーソルは `null` |
| TC-report-listOpenReports-03 | 掲載中の店 S1 に未処理の報告 R1 がある。その後、店 S1 は `rejectStore` で登録しないになり、掲載中の店 S2 は店 S3 にまとめられた。S2 に未処理の報告 R2 がある | `listOpenReports(A1, null)` | R1（店 S1）と R2（店 S2）を含み、どちらも未処理のまま |
