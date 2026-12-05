# 動的フロー台帳

複数のユースケース・時間をまたいで生きるものの経路。単一ユースケースの中で閉じる処理は含めない。

## F1 店の掲載

- **対象**: `Store`（[domains/store.md](../domains/store.md)）の形と `status`
- **トリガー**: 利用者のURLでの保存、管理者のURLからの追加、自動調査、店の本人確認

状態の名前は [scenario/index.md](../scenario/index.md) の「店の状態」に従う。

**経路**:

| 遷移元 | 遷移先 | 実行主体 |
| --- | --- | --- |
| （なし） | 確認待ち / 住所待ち / 掲載中（レビュー待ち） | `saveStoreByUrl`、`runSurveySteps`（`Store.createFromIntake`） |
| （なし） | 確認待ち / 住所待ち | `addStoreByUrl`（`Store.createDraft`） |
| （なし） | 掲載中（レビュー済み） | `claimStore`（`Store.claim`） |
| 住所待ち | 確認待ち | `editStoreFacts`（`Store.editFacts`、管理者） |
| 確認待ち | 掲載中（レビュー待ち） | `saveStoreByUrl`（`Store.reconsider`） |
| 確認待ち / 住所待ち / 登録しない | 掲載中（レビュー済み） | `registerStore`（`Store.register`）、`claimStore`（`Store.claim`） |
| 確認待ち / 住所待ち | 登録しない | `rejectStore`（`Store.reject`） |
| 掲載中 / 閉店（本人確認なし） | 登録しない | `rejectStore`（`Store.reject`） |
| 掲載中（レビュー待ち） | 掲載中（レビュー済み） | `markStoreReviewed`（`Store.markReviewed`）、`verifyOwnerStore`（`Store.verify`） |
| 掲載中 | 閉店 | `closeStore`（`Store.close`） |
| 閉店 | 掲載中（レビュー済み） | `reopenStore`（`Store.reopen`） |
| 掲載中 / 閉店 | 掲載をやめた | `withdrawStore`（`Store.withdraw`） |
| 掲載をやめた | 掲載中（レビュー済み） | `restoreStore`（`Store.restore`） |
| 本人確認していない店（掲載をやめた店を除く） | まとめた | `mergeStores`（`Store.mergeInto`） |
| 確認待ち（まとめた先） | 掲載中（レビュー待ち） | `mergeStores`（`Store.reconsider`） |

**終端**: まとめた。ほかの状態はどれも出る遷移を持つ。登録しないの店は `registerStore` か `claimStore` で出られる。掲載をやめた店は `restoreStore` だけで出る

**連動するもの**:

- 店を指す保存（`Save.storeId`）は状態が変わっても残る。利用者の保存の店の状態は、`listMySaves` が読むたびに店から決める
- 周辺（`findStoresNearby`）と店のページ（`getPublicStore`）は、読むたびに店の状態から決める。投影は持たない
- まとめた店を指す保存は、`mergeStores` が同じスコープで正しい店に移す。まとめた店を指す外の参照（店のURL、報告）は、`StoreLocator.current` が読むたびに今の店へたどる

**失敗時の扱い**:

- 同じ店を同時に変えると、後の保存が `VersionConflict` になる。操作した人が最新の店を読み直してやり直す（`saveStoreByUrl` はユースケースの中でやり直す）
- `saveStoreByUrl` で店の作成と保存の作成は 1 つのスコープで確定するので、保存のない新しい店は残らない

## F2 本人確認

- **対象**: `PublishedStore.verification`
- **トリガー**: 店の人のSNSでのログイン（`beginOwnerSignIn`・`signInOwner` の後の `verifyOwnerStore`）

**経路**:

| 遷移元 | 遷移先 | 実行主体 |
| --- | --- | --- |
| （登録されていない店、または店なし） | `verified`（写真なし） | `claimStore`（`Store.claim`） |
| `unverified` | `verified`（写真なし） | `verifyOwnerStore`（`Store.verify`） |
| `verified` | `verified`（写真を置き換え） | `setStorePhoto`（`Store.setPhoto`） |
| `verified` | `unverified` | `unverifyStore`（`Store.unverify`） |

**終端**: なし。どちらの状態も出る遷移を持つ

**失敗時の扱い**:

- 同じ `OwnerIdentity` で 2 つの店を本人確認しようとすると、`StoreRepository.save` が `VerificationConflict` を返す。`verifyOwnerStore` と `claimStore` は、先に `findVerifiedByOwner` で本人確認済みの店を探し、あればその店を返す。それでも同時の書き込みでぶつかったら、ユースケースが店を探し直して 1 回だけやり直し、なおぶつかれば `Conflict` を返す。店の人は、`verifyOwnerStore` ならもう一度本人確認を選び、`claimStore` なら最新の情報を読み込んで登録し直す
- 本人確認を解除しても店の人のセッションは残る。店の管理は `findOwnerStore` で開くので、解除した店は `Unverified` になり、店の人が本人確認を選んで `verifyOwnerStore` を呼ぶまで本人確認し直さない

## F3 画像

- **対象**: `ImageStorage` に置いた画像（店のアイコン、店の写真）。プレビュー画像は置かず、`renderStorePreview` が読まれるたびに描く
- **トリガー**: アイコンの取り込み（`StoreIntake`）、写真の上げ（`setStorePhoto`）

**経路**:

| 遷移元 | 遷移先 | 実行主体 |
| --- | --- | --- |
| （なし） | 置いた（参照なし） | `StoreIntake.fill` / `prefillForOwner` の `putFromUrl`（`saveStoreByUrl`、`addStoreByUrl`、`runSurveySteps`、`findOwnerStore`、`claimStore`）、`setStorePhoto` の `put` |
| 置いた（参照なし） | 参照あり | 店の保存（`StoreRepository.save`）で `profile.iconKey` か `photoKey` に入る |
| 参照あり | 参照なし | `setStorePhoto`（差し替え・外す）、`unverifyStore`（写真が外れる）、`mergeStores`（重複の店のアイコン） |
| 参照なし（置いてから 24 時間以上） | 消した | `cleanUpImages` |

**終端**: 消した。参照ありの画像は、参照がなくなるまで残る

**失敗時の扱い**:

- 置いた後に店の保存が失敗した画像（`LinkConflict`、`VersionConflict`、`findOwnerStore` で埋めたが登録しなかったときのアイコン）は参照なしのまま残り、`cleanUpImages` が消す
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

- **対象**: `Session`
- **トリガー**: 初めての保存（`startGuest`）、メールのリンクでのログイン（`completeLogin`）、店の人のログイン（`signInOwner`）

**経路**:

| 遷移元 | 遷移先 | 実行主体 |
| --- | --- | --- |
| （なし） | 有効（利用者） | `startGuest`、`completeLogin` |
| （なし） | 有効（店の人） | `signInOwner` |
| 有効（利用者） | 消した | `logout`、`completeLogin`（端末の今のセッションと、まとめた匿名の利用者のセッション） |
| 有効 | 期限切れ | 時間（`Session.isActive` が `false` になる） |
| 期限切れ | 消した | `cleanUpAccountTokens`（`deleteExpired`） |

**終端**: 消した

**失敗時の扱い**:

- 期限切れのセッションのトークンは、`resolveViewer` / `resolveOwner` で利用者・店の人なしとして扱う。店の人は Instagram でログインし直す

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

- `completeLogin` は記録のまとめと利用者の削除を 1 つのスコープで確定するので、記録の片方だけが移った状態は残らない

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

**連動するもの**: 一歩ごとに、候補から店を作る（F1 の「（なし）→ 確認待ち / 住所待ち / 掲載中（レビュー待ち）」）

**失敗時の扱い**:

- `failed` と `cancelled` の自動調査は再開しない。管理者が同じ地域で新しく始めると、作った店の候補は飛ばす
- 一歩の途中で止まると、作った店は残り、進み具合は前のページのまま残る。次の回は同じページをやり直し、作った店の候補は `CandidateScreening` が飛ばす
- 一歩を処理しているあいだに自動調査が止められると、進み具合の保存が `VersionConflict` になり、その一歩の進み具合は捨てる。作った店は残る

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

**連動するもの**: 報告の店が後で公開されなくなったりまとめられたりしても、報告は `open` のまま確認の一覧に残る。まとめた店への報告は、正しい店の `listStoreReports` に出る。管理者は店の確認で今の状態を見て閉じる

**失敗時の扱い**:

- 同じ報告を同時に閉じると、後の保存が `VersionConflict` になる。ユースケースが読み直し、後の管理者には `AlreadyClosed` を返す
