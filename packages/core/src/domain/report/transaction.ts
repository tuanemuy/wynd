import type { ReportRepository } from "./ports/reportRepository";

export type ReportTx = Readonly<{ reports: ReportRepository }>;
