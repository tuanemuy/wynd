# cleanUpAccountTokens

定義: [usecases/account.md#cleanUpAccountTokens](../../usecases/account.md#cleanupaccounttokens)

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-account-cleanUpAccountTokens-01 | 今は 2026-12-05T12:00:00Z。セッション: E1（`expiresAt` 2026-12-05T11:00:00Z）、E2（`expiresAt` 2026-12-01T00:00:00Z）、A1（`expiresAt` 2027-01-01T00:00:00Z）。ログイン用のリンク: L1（`pending`、`expiresAt` 11:30:00Z）、L2（`used`、`expiresAt` 12:05:00Z）、L3（`pending`、`expiresAt` 12:10:00Z） | `cleanUpAccountTokens()` | セッション 2、リンク 2 を消したと返す。`SessionRepository.find` は E1・E2 で `null`、A1 で A1。`LoginLinkRepository.find` は L1・L2 で `null`、L3 で `pending` の L3 |
