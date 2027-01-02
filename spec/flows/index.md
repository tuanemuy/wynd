# 動的フロー台帳

複数のユースケース・時間をまたいで生きるものの経路。単一ユースケースの中で閉じる処理は含めない。

## F1 店の掲載

- **対象**: `Store`（[domains/store.md](../domains/store.md)）の形と `status`
- **トリガー**: 利用者のURLでの保存、管理者のURLからの追加、自動調査、店の人の本人確認

状態の名前は [scenario/index.md](../scenario/index.md) の「店の状態」に従う。

**経路**:

| 遷移元 | 遷移先 | 実行主体 |
| --- | --- | --- |
| （なし） | 確認待ち / 住所待ち / 掲載中（レビュー待ち） | `saveStoreByUrl`、`addStoreByUrl`、`runSurveySteps`（`Store.createFromIntake`） |
| （なし） | 掲載中（レビュー済み） | `claimStore`（`Store.claim`） |
| 住所待ち | 確認待ち | `editStoreFacts`（`Store.editFacts`、管理者）、`saveStoreByUrl`・`addStoreByUrl`・`runSurveySteps`（`StoreIntake.accept` の `Store.addSources`。場所のわかるURLか候補が当たった） |
| 確認待ち | 掲載中（レビュー待ち） | `saveStore`、`recordVisit`（保存していない店）、`saveStoreByUrl`、`addStoreByUrl`、`runSurveySteps`、`editStoreFacts`、`mergeStores`（`RegistrationReview.apply` の `Store.reconsider`） |
| 確認待ち / 住所待ち / 登録しない | 掲載中（レビュー済み） | `registerStore`（`Store.register`）、`claimStore`（`Store.claim`） |
| 確認待ち / 住所待ち | 登録しない | `rejectStore`（`Store.reject`） |
| 掲載中 / 閉店（本人確認なし） | 登録しない | `rejectStore`（`Store.reject`） |
| 掲載中（レビュー待ち） | 掲載中（レビュー済み） | `markStoreReviewed`（`Store.markReviewed`）、`verifyOwnerStore`（`Store.verify`） |
| 掲載中 | 閉店 | `closeStore`（`Store.close`） |
| 閉店 | 掲載中（レビュー済み） | `reopenStore`（`Store.reopen`） |
| 掲載中 / 閉店 | 掲載をやめた | `withdrawStore`（`Store.withdraw`） |
| 掲載をやめた | やめる前の掲載中（レビュー済み） / 閉店 | `restoreStore`（`Store.restore`） |
| `isAdminRemovable` を満たす店 | まとめた | `mergeStores`（`Store.mergeInto`） |

**終端**: まとめた。ほかの状態はどれも出る遷移を持つ。登録しないの店は `registerStore` か `claimStore` で出られる。掲載をやめた店は `restoreStore` だけで出る（本人確認を解除した後は、本人確認し直した店の人だけが戻せる）

**連動するもの**:

- 店を指す保存（`Save.storeId`）は状態が変わっても残る。利用者の保存の店の状態は、`listMySaves` が読むたびに店から決める
- 周辺（`findStoresNearby`）と店のページ（`getPublicStore`）は、読むたびに店の状態から決める。投影は持たない
- まとめた店を指す保存は、`mergeStores` が同じスコープで `StoreAttachments.moveTo`（Bookmark が実装）を呼んで正しい店に移す。まとめた店のURLは、`StoreLocator.current` が読むたびに今の店へたどる。まとめた店を指す報告は移さず、`listStoreReports` が今の店に `listMergedInto` でまとめた店の報告を合わせて読む（F8）

**失敗時の扱い**:

- 入力の `version` を渡して店を書き換えるユースケースは、ほかの書き込みが先に確定していると `VersionConflict` になる。操作した人が最新の店を読み直してやり直す。`UnitOfWork` の中で店を読んで書くユースケースは、順に並べられて `VersionConflict` にならない

## F2 本人確認

- **対象**: 掲載を始めた店の本人確認（`Store` の `ownership`。[domains/store.md](../domains/store.md)）
- **トリガー**: 店の人のSNSでのログイン（`beginOwnerSignIn`・`signInOwner` の後の `verifyOwnerStore`）、店の管理での登録（`claimStore`）

**経路**:

| 遷移元 | 遷移先 | 実行主体 |
| --- | --- | --- |
| 本人確認なし | 本人確認（写真なし） | `verifyOwnerStore`（`Store.verify`）、`claimStore`（`Store.claim`） |
| 本人確認 | 本人確認（写真を置き換え） | `setStorePhoto`（`Store.setPhoto`） |
| 本人確認 | 本人確認なし | `unverifyStore`（`Store.release`）、`revokeStoreOwnership`（`Store.revokeOwnership`）。掲載をやめた店は掲載をやめたまま |

**終端**: なし。本人確認なしに戻った店は、同じ店の人か別の店の人が `verifyOwnerStore` で本人確認できる

**連動するもの**: 本人確認を持たせるときに、レビュー待ちの店をレビュー済みにする（F1）。店のページの「公式確認済み」とプレビュー画像の写真は、`getPublicStore` / `renderStorePreview` が読むたびに店の本人確認から決める

**失敗時の扱い**:

- 同じ店か同じ `OwnerIdentity` の本人確認を同時に作ると、`UnitOfWork` が順に並べ、後のスコープは先に作った本人確認を読んで決める。並べきれないときは `Conflict` になり、店の人は店の管理で本人確認か登録を選び直す
- 本人確認（`UnitOfWork` の中で読んで書く）と、管理者による店の直し（入力の `version` を渡す）が同時に来ると、`UnitOfWork` が順に並べる。本人確認が先なら管理者の直しが `VersionConflict` になり、直しが先なら本人確認は直した後の店を読む
- 本人確認を解除しても店の人のセッションは残る。別の端末で解除した後に店の管理で操作すると `Forbidden` になり、店の人は店の管理を開き直す。開き直すと `findOwnerStore` が `Claimable` を返し、店の人が本人確認を選んで `verifyOwnerStore` を呼ぶまで本人確認し直さない

## F3 画像

- **対象**: `ImageStorage` に置いた画像（店のアイコン、本人確認の写真）。プレビュー画像は置かず、`renderStorePreview` が読まれるたびに描く
- **トリガー**: アイコンの取り込み（`StoreIntake`）、写真の上げ（`setStorePhoto`）

**経路**:

| 遷移元 | 遷移先 | 実行主体 |
| --- | --- | --- |
| （なし） | 置いた（参照なし） | `StoreIntake.fill` / `prefillForOwner` の `putFromUrl`（`saveStoreByUrl`、`addStoreByUrl`、`runSurveySteps`、`findOwnerStore`、`claimStore`）、`setStorePhoto` の `put` |
| 置いた（参照なし） | 参照あり | 店の保存（`StoreRepository.save`）で `profile.iconKey` か本人確認の `photoKey` に入る |
| 参照あり | 参照なし | `setStorePhoto`（差し替え・外す）、`unverifyStore`・`revokeStoreOwnership`（本人確認と写真を外す）、`mergeStores`（重複の店のアイコン） |
| 参照なし（`cleanUpImages` の待つ時間を過ぎた） | 消した | `cleanUpImages` |

**終端**: 消した。参照ありの画像は、参照がなくなるまで残る

**失敗時の扱い**:

- 置いた後に店か本人確認の保存が失敗した画像（`LinkConflict`、`VersionConflict`、`StoreIntake.resolve` が埋めた後か `saveStoreByUrl` のスコープですでにある店が見つかったときのアイコン、`findOwnerStore` で埋めたが登録しなかったときのアイコン）は参照なしのまま残り、`cleanUpImages` が消す
- `cleanUpImages` が途中で止まっても、`delete` は冪等なので次の回で続きを消す

## F4 ログイン用のリンク

- **対象**: `LoginLink`
- **トリガー**: 利用者がメールアドレスを入れる（`requestLoginLink`）

**経路**:

| 遷移元 | 遷移先 | 実行主体 |
| --- | --- | --- |
| （なし） | `pending` | `requestLoginLink`（`LoginLink.issue`） |
| `pending`（期限内） | `used` | `completeLogin`（`LoginLink.use`、`markUsed`） |
| `pending`（期限切れ）・`used` | 消した | `cleanUpAccountTokens`（`deleteStale`） |

**終端**: 消した

**失敗時の扱い**:

- メールを送れなかったリンクは `pending` のまま期限が来て消える。利用者はリンクを送り直す
- 同じリンクを同時に使うと、`markUsed` が 1 回だけ成功し、もう一方は `LinkUsed` になる

## F5 セッション

- **対象**: `UserSession`、`OwnerSession`
- **トリガー**: 初めての保存（`startGuest`）、メールのリンクでのログイン（`completeLogin`）、店の人のログイン（`signInOwner`）

**経路**:

| 遷移元 | 遷移先 | 実行主体 |
| --- | --- | --- |
| （なし） | 有効（利用者） | `startGuest`、`completeLogin` |
| 有効（利用者） | 消した | `logout`、`completeLogin`（端末の今のセッションと、まとめた匿名の利用者のセッション） |
| （なし） | 有効（店の人） | `signInOwner` |
| 有効（店の人） | 期限切れ | 時間（`OwnerSession.isActive` が `false` になる） |
| 期限切れ | 消した | `cleanUpAccountTokens`（`deleteExpired`） |

**終端**: 消した

**失敗時の扱い**:

- 期限切れの店の人のセッションのトークンは、`resolveOwner` で店の人なしとして扱う。店の人は Instagram でログインし直す

## F6 匿名の利用者

- **対象**: `User`（`kind: "guest"`）
- **トリガー**: 端末で初めて保存する（`startGuest`）

**経路**:

| 遷移元 | 遷移先 | 実行主体 |
| --- | --- | --- |
| （なし） | 匿名の利用者 | `startGuest` |
| 匿名の利用者 | アカウント | `completeLogin`（そのアドレスのアカウントがないとき。`User.promote`） |
| 匿名の利用者 | 消した（記録はアカウントへ） | `completeLogin`（そのアドレスのアカウントがあるとき） |

**終端**: アカウント、消した。端末がトークンを失った匿名の利用者は匿名の利用者のまま残り、その保存は人の数に数え続ける

**失敗時の扱い**:

- `completeLogin` が匿名の利用者を消した後に、消す前に受け取った利用者の ID で保存を加えようとすると、`SaveRecorder.add` が `UserDirectory` で利用者がいないことを見て `UnknownUser` を返し、何も書かない。端末は今のセッションで利用者を決め直す
- 保存を置き換える・消すユースケースは、匿名の利用者の保存がもう移っているので `NotSaved` になる

## F7 自動調査

- **対象**: `Survey`
- **トリガー**: 管理者が自動調査を始める（`startSurvey`）

**経路**:

| 遷移元 | 遷移先 | 実行主体 |
| --- | --- | --- |
| （なし） | `running` | `startSurvey` |
| `running` | `running`（次のページ） | `runSurveySteps`（`Survey.advance`） |
| `running` | `completed` | `runSurveySteps`（`Survey.advance`、続きなし） |
| `running` | `failed` | `runSurveySteps`（`Survey.fail`） |
| `running` | `cancelled` | `cancelSurvey`（`Survey.cancel`） |

**終端**: `completed`、`cancelled`、`failed`

**連動するもの**: 一歩ごとに、候補から店を作る（F1 の「（なし）→ 掲載中（レビュー待ち）」。候補は店名と場所を持つので、登録の条件で掲載中になる）。すでにある店に当たった候補は、その店が確認待ちか住所待ちなら掲載中（レビュー待ち）にする

**失敗時の扱い**:

- 場所の検索に届かない（`searchArea` が `DirectoryUnavailable` を返す）と、`Survey.fail` で `failed` にする
- `failed` と `cancelled` の自動調査は再開しない。管理者が同じ地域で新しく始めると、作った店に当たった候補は新しく作らず、その店にリンクと情報を足す（`StoreIntake.accept`）
- 一歩で作る店と自動調査の進み（`pageToken`）は 1 つのスコープで確定する。一歩の途中で止まると、そのページの店も進みも書かず、次の回は同じページをやり直す
- 自動調査を止めることと一歩は `UnitOfWork` が順に並べる。止められた後の一歩と、同じページをほかの一歩がすでに進めた後の一歩は、`Survey.isCurrentStep` を満たさないので何も書かない

## F8 報告

- **対象**: `Report`
- **トリガー**: 利用者が報告を送る（`submitReport`）

**経路**:

| 遷移元 | 遷移先 | 実行主体 |
| --- | --- | --- |
| （なし） | `open` | `submitReport` |
| `open` | `resolved` | `resolveReport` |
| `open` | `dismissed` | `dismissReport` |

**終端**: `resolved`、`dismissed`

**連動するもの**: 店の操作と報告の処理は別々に確定する。報告の店が後で公開されなくなったりまとめられたりしても、報告は `open` のまま確認の一覧に残る。まとめた店への報告は、正しい店の `listStoreReports` に出る。管理者は店の確認で今の状態を見て閉じる

**失敗時の扱い**: なし
