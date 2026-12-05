# Account のユースケース

振る舞いの結果（結果の種類ごとの条件、エラー）は [testcases/account/](../testcases/account/) が定める。

利用者のセッションと店の人のセッションは、端末に別々のトークンとして持つ。

## resolveViewer

### 概要

端末の利用者のトークンから、操作する利用者を決める。

### 入出力

- 入力: `token: string | null`
- 出力: `Viewer` — `{ kind: "visitor" }`（利用者がいない）、`{ kind: "guest"; userId }`、`{ kind: "member"; userId; email; admin: AdminActor | null }`

### 使用するドメインの振る舞い・ポート

- `TokenGenerator.hash`
- `SessionRepository.find`
- `Session.isActive`
- `UserRepository.findById`
- `User.adminActor`
- `Clock.now`

### トランザクション境界

- UnitOfWork: 不要（書き込みなし）

## startGuest

### 概要

端末で初めて保存するときに、匿名の利用者とそのセッションを作る。

### 入出力

- 入力: なし
- 出力: `userId` と、端末に持たせるトークン

### 使用するドメインの振る舞い・ポート

- `User.createGuest`, `Session.issueForUser`
- `UserRepository.insert`, `SessionRepository.insert`
- `TokenGenerator.generate`, `IdGenerator.newId`, `Clock.now`

### トランザクション境界

- UnitOfWork: 必要（`UnitOfWork<AccountTx>`）。利用者とセッションの作成を 1 つのスコープで確定する

## requestLoginLink

### 概要

利用者が入れたメールアドレスに、ログイン用のリンクを送る。

### 入出力

- 入力: `viewer: Viewer`, `email: string`
- 出力: 結果の種類 `Sent`、`InvalidEmail`、`AlreadyMember`、`MailUnavailable`

### 使用するドメインの振る舞い・ポート

- `Email` の生成
- `LoginLink.issue`
- `LoginLinkRepository.insert`
- `Mailer.sendLoginLink`（URL は、ログインを完了するURLにトークンを載せたもの）
- `TokenGenerator.generate`, `Clock.now`

### トランザクション境界

- UnitOfWork: 不要。リンク 1 件を `LoginLinkRepository.insert` 1 回で確定してから、メールを送る

## completeLogin

### 概要

ログイン用のリンクを使い、端末をアカウントにログインさせる。アカウントがなければ作る。端末の匿名の利用者の記録は、アカウントの記録にまとめる。

### 入出力

- 入力: `linkToken: string`, `viewer: Viewer`, `sessionToken: string | null`（端末の今の利用者のトークン）
- 出力: 結果の種類 `LoggedIn`（新しいトークン、アカウントを作ったか）、`LinkExpired`、`LinkUsed`、`LinkNotFound`

### 使用するドメインの振る舞い・ポート

- `TokenGenerator.hash`, `TokenGenerator.generate`
- `LoginLinkRepository.find`, `LoginLinkRepository.markUsed`
- `LoginLink.use`
- `UserRepository.findById`, `UserRepository.findByEmail`, `UserRepository.insert`, `UserRepository.update`, `UserRepository.delete`
- `LoginResolution.decide`, `User.createMember`, `User.promote`
- `SaveRepository.listByUser`, `SaveRepository.insert`, `SaveRepository.update`, `SaveRepository.delete`
- `SaveConsolidation.planUserMerge`
- `Session.issueForUser`
- `SessionRepository.insert`, `SessionRepository.delete`, `SessionRepository.deleteByUser`
- `IdGenerator.newId`, `Clock.now`

ログイン先は `LoginResolution.decide` が決める。`mergeGuest` のときは、匿名の利用者の保存を `planUserMerge` でまとめ、匿名の利用者とそのセッションを消す。

### トランザクション境界

- UnitOfWork: 必要（`UnitOfWork<AccountTx>`）
- スコープ: リンクの使用（`loginLinks.markUsed`）、アカウントの作成か昇格、保存のまとめ、匿名の利用者の削除、端末の今のセッションの削除と新しいセッションの作成
- ロールバックが起きる条件: `markUsed` が `AlreadyUsed` を返した（`LinkUsed` を返す）、`NotFound` を返した（`LinkNotFound` を返す）、`users.insert` / `users.update` が `EmailConflict` を返した（同じアドレスのアカウントが同時に作られた。スコープを最初からやり直す。やり直しは 1 回まで）

## logout

### 概要

端末のログインを解く。記録はアカウントに残る。

### 入出力

- 入力: `sessionToken: string`
- 出力: `LoggedOut`

### 使用するドメインの振る舞い・ポート

- `TokenGenerator.hash`
- `SessionRepository.delete`

### トランザクション境界

- UnitOfWork: 不要。`SessionRepository.delete` 1 回で確定する

## beginOwnerSignIn

### 概要

店の人のSNSでのログインを始める。ログインの画面のURLと、戻ってきたときに照らし合わせる `state` を返す。

### 入出力

- 入力: `provider: OwnerProvider`
- 出力: ログインの画面のURLと `state`。呼び出し側は `state` を端末に持たせる

### 使用するドメインの振る舞い・ポート

- `TokenGenerator.generate`（`state` に使う）
- `OwnerIdentityProvider.authorizationUrl`

### トランザクション境界

- UnitOfWork: 不要（書き込みなし）

## signInOwner

### 概要

店の人がSNSでのログインから戻ってきたときに、店の人のセッションを作る。本人確認の対象のアカウントでなければ作らない。

### 入出力

- 入力: `provider: OwnerProvider`, `code: string | null`（ログインの結果のコード。店の人が許可しなかったときは `null`）, `state: string`（戻ってきたURLの値）, `expectedState: string | null`（端末に持たせた値）
- 出力: 結果の種類 `SignedIn`（店の人のトークン、`OwnerActor`）、`NotEligible`、`SignInDenied`、`ProviderUnavailable`

### 使用するドメインの振る舞い・ポート

- `OwnerIdentityProvider.exchange`（`code` があり、`state` が `expectedState` と同じときだけ呼ぶ）
- `Session.issueForOwner`, `Session.ownerActor`
- `SessionRepository.insert`
- `TokenGenerator.generate`, `Clock.now`

ログインできたら、呼び出し側が `verifyOwnerStore`（[store.md](./store.md)）を呼ぶ。

### トランザクション境界

- UnitOfWork: 不要。セッション 1 件を `SessionRepository.insert` 1 回で確定する

## resolveOwner

### 概要

端末の店の人のトークンから、店の人を決める。

### 入出力

- 入力: `token: string | null`
- 出力: `OwnerActor | null`

### 使用するドメインの振る舞い・ポート

- `TokenGenerator.hash`
- `SessionRepository.find`
- `Session.isActive`, `Session.ownerActor`
- `Clock.now`

### トランザクション境界

- UnitOfWork: 不要（書き込みなし）

## cleanUpAccountTokens

### 概要

期限の切れたセッションと、期限の切れたログイン用のリンク・使用済みのリンクを消すジョブ。1 時間ごとに動く。

### 入出力

- 入力: なし
- 出力: 消したセッションの数とリンクの数

### 使用するドメインの振る舞い・ポート

- `SessionRepository.deleteExpired`（`limit: 1000`、0 件になるまで繰り返す）
- `LoginLinkRepository.deleteStale`（`limit: 1000`、0 件になるまで繰り返す）
- `Clock.now`

### トランザクション境界

- UnitOfWork: 不要。1 回の呼び出しごとに確定する
