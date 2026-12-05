# listStoreReports

対象: [usecases/report.md の listStoreReports](../../usecases/report.md#liststorereports)

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-report-listStoreReports-01 | A1 は管理者（以下の行も同じ）。掲載中の店 S1 に、未処理の報告 R1（`"wrongInfo"`、補足「住所が違う」、2026-05-01T10:00Z）と、処理済みの報告 R2 がある。店 S4 に未処理の報告 R4 がある | `listStoreReports(A1, S1)` | 報告の列は R1 だけ。R1 の項目は R1・`"wrongInfo"`・「住所が違う」・2026-05-01T10:00Z |
| TC-report-listStoreReports-02 | 店 S2 は掲載中の店 S1 にまとめた店、店 S3 は S2 にまとめた店。未処理の報告が S1 に R1（2026-05-03T10:00Z）、S2 に R2（2026-05-01T10:00Z）、S3 に R3（2026-05-02T10:00Z）ある | `listStoreReports(A1, S1)` | 報告の列は R2、R3、R1 の順（受けた日時の古い順）。S1 にまとまったすべての店への報告を含む |
