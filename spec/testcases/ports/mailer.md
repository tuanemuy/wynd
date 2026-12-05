# Mailer

定義: [domains/account.md#Mailer](../../domains/account.md#mailer)。各行をアダプターとテスト用の偽物のそれぞれで実行する

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-ports-mailer-01 | メールを送るサービスに届く | `sendLoginLink("a@example.com", "https://example.com/login?token=abc")` | ok を返す |
| TC-ports-mailer-02 | メールを送るサービスに届く | `sendLoginLink("a@example.com", "https://example.com/login?token=abc")` | "a@example.com" あてに、本文に `https://example.com/login?token=abc` を含むメールが 1 通届く |
| TC-ports-mailer-03 | メールを送るサービスに届かない | `sendLoginLink("a@example.com", "https://example.com/login?token=abc")` | 例外を投げず、`MailUnavailable` を返す |
