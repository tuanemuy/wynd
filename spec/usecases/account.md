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
- `UserSessionRepository.find`
- `UserRepository.findById`
- `User.adminActor`

### トランザクション境界

- UnitOfWork: 不要（書き込みなし）

## startGuest

### 概要

端末で初めて保存するときに、匿名の利用者とそのセッションを作る。

### 入出力

- 入力: なし
- 出力: `userId` と、端末に持たせるトークン

### 使用するドメインの振る舞い・ポート

- `User.createGuest`, `UserSession.issue`
- `UserRepository.insert`, `UserSessionRepository.insert`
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
- `UserAttachments.moveTo`
- `UserSession.issue`
- `UserSessionRepository.insert`, `UserSessionRepository.delete`, `UserSessionRepository.deleteByUser`
- `IdGenerator.newId`, `Clock.now`

### トランザクション境界

- UnitOfWork: 必要（`UnitOfWork<AccountTx>`）
- スコープ: リンクの使用（`loginLinks.markUsed`）、アカウントの作成か昇格、記録の移し替え（`attachments.moveTo`）、端末の今のセッションの削除、匿名の利用者の削除（セッションを消した後）、新しいセッションの作成
- ロールバックが起きる条件: `markUsed` が `AlreadyUsed` か `NotFound` を返した

## logout

### 概要

端末のログインを解く。記録はアカウントに残る。

### 入出力

- 入力: `sessionToken: string`
- 出力: `LoggedOut`

### 使用するドメインの振る舞い・ポート

- `TokenGenerator.hash`
- `UserSessionRepository.delete`

### トランザクション境界

- UnitOfWork: 不要。`UserSessionRepository.delete` 1 回で確定する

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

店の人がSNSでのログインから戻ってきたときに、店の人のセッションを作る。

### 入出力

- 入力: `provider: OwnerProvider`, `callback: { kind: "code"; code: string } | { kind: "error"; error: string }`（SNSのログインから戻ってきた値）, `state: string`（戻ってきたURLの値）, `expectedState: string | null`（端末に持たせた値）
- 出力: 結果の種類 `SignedIn`（店の人のトークン、`OwnerActor`）、`NotEligible`、`SignInDenied`、`ProviderUnavailable`

### 使用するドメインの振る舞い・ポート

- `OwnerIdentityProvider.exchange`（`state` が `expectedState` と同じときだけ呼ぶ）
- `OwnerSession.issue`
- `OwnerSessionRepository.insert`
- `TokenGenerator.generate`, `Clock.now`


### トランザクション境界

- UnitOfWork: 不要。セッション 1 件を `OwnerSessionRepository.insert` 1 回で確定する

## resolveOwner

### 概要

端末の店の人のトークンから、店の人を決める。

### 入出力

- 入力: `token: string | null`
- 出力: `OwnerActor | null`

### 使用するドメインの振る舞い・ポート

- `TokenGenerator.hash`
- `OwnerSessionRepository.find`
- `OwnerSession.isActive`
- `Clock.now`

### トランザクション境界

- UnitOfWork: 不要（書き込みなし）

## cleanUpAccountTokens

### 概要

期限の切れた店の人のセッションと、期限の切れたログイン用のリンク・使用済みのリンクを消すジョブ。1 時間ごとに動く。

### 入出力

- 入力: なし
- 出力: 消したセッションの数とリンクの数

### 使用するドメインの振る舞い・ポート

- `OwnerSessionRepository.deleteExpired`（`limit: 1000`、0 件になるまで繰り返す）
- `LoginLinkRepository.deleteStale`（`limit: 1000`、0 件になるまで繰り返す）
- `Clock.now`

### トランザクション境界

- UnitOfWork: 不要。1 回の呼び出しごとに確定する
