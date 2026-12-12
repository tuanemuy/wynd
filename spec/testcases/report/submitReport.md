# submitReport

対象: [usecases/report.md の submitReport](../../usecases/report.md#submitreport)

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-report-submitReport-01 | 掲載中の店 S1 がある。未処理の報告はない。`IdGenerator.newId` は R1、`Clock.now` は 2026-05-01T10:00Z | `submitReport(S1, "closed")` | `Accepted`。`findById(R1)` は `storeId: S1`・`kind: "closed"`・`createdAt: 2026-05-01T10:00Z`・`open`・`version: 1` の報告（`Report.submit`） |
| TC-report-submitReport-05 | 掲載をやめた店 S1 がある。`IdGenerator.newId` は R5 | `submitReport(S1, "closed")` | `Accepted`（`Store.isReportable`）。`findById(R5)` は `storeId: S1`・`open` の報告 |
| TC-report-submitReport-07 | 確認待ちの店 S1 がある。未処理の報告はない | `submitReport(S1, "closed")` | `NotReportable`（`Store.isReportable`）。`listOpen(null, 100)` は空 |
