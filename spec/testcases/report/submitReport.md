# submitReport

対象: [usecases/report.md の submitReport](../../usecases/report.md#submitreport)

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-report-submitReport-01 | 掲載中の店 S1 がある。未処理の報告はない。`IdGenerator.newId` は R1、`Clock.now` は 2026-05-01T10:00Z | `submitReport(S1, "closed", " 4月末で閉店したらしい ")` | `Accepted`。`findById(R1)` は `storeId: S1`・`kind: "closed"`・補足「4月末で閉店したらしい」・`createdAt: 2026-05-01T10:00Z`・`open`・`version: 1` の報告（`Report.submit`） |
| TC-report-submitReport-02 | 掲載中の店 S1 がある。`IdGenerator.newId` は R2 | `submitReport(S1, "wrongInfo", "   ")` | `Accepted`。`findById(R2)` の補足は `null`（`ReportNote` の補足なし） |
| TC-report-submitReport-03 | 店 S1 は掲載中の店 S2 にまとめた店。`IdGenerator.newId` は R3 | `submitReport(S1, "other", null)` | `Accepted`。`findById(R3)` の `storeId` は S2（`StoreLocator.current`） |
| TC-report-submitReport-04 | 掲載中の店 S1 がある。未処理の報告はない | `submitReport(S1, "other", "同じ店が\n2つある")` | `InvalidNote`（`ReportNote`）。`listOpen(null, 100)` は空 |
| TC-report-submitReport-05 | 掲載をやめた店 S1 がある。未処理の報告はない | `submitReport(S1, "closed", null)` | `NotPublic`（`Store.isPublic`）。`listOpen(null, 100)` は空 |
| TC-report-submitReport-06 | ID が S9 の店はない。未処理の報告はない | `submitReport(S9, "notAStore", null)` | `NotFound`。`listOpen(null, 100)` は空 |
