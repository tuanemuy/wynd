# 申し送り

実装する側へ渡す、spec で決めきれていないこと。どれも 1 か所にしか効かない問いで、実装のときに決める。


## Store

- 場所の種類を 8 つのカテゴリーにどう対応させるか／`PlaceDirectory` のアダプター／domains/store.md#PlaceDirectory「`categoryHint` は、場所の種類に当たるカテゴリーがなければ `null`」
- `favored` を真偽値で持つので、リンクを外すときに推測で取り消している（代案: リンクごとにプロアカウントと確かめたことを持ち、`favored` をそこから導く）／`Store.removeLink`／「優遇の元が外したリンクだったかは分からないので、確かめた事実を取り消す」
- 確認待ちの店が店名を持つことを型で表していない（代案: `awaitingConfirmation` の `status` に `name: StoreName` を持たせる）／domains/store.md#Store `DraftStore`／「`name: StoreName | null`」と不変条件「確認待ちの店は店名を持つ」
- `RegistrationReview.apply` を呼ぶ義務を、書き込みの種類を並べて決めている（代案: `applyFacts`・`addSources`・`mergeInto` が保存した人の数を受け取り、中で `reconsider` する）／これから書き込みを足すユースケース／domains/store.md#RegistrationReview
- claimStore は `Store.locationFor` を使わず、いつも `geocode` する。すでにある店と同じ住所でも位置を取り直すのか／usecases/store.md#claimStore／「`PlaceDirectory.geocode`」
- 偽物のアダプターでしか組めない前提がある（制限で断らせる、合う件数をちょうどにする）／`PlaceDirectory` の適合テスト／TC-ports-placeDirectory-09・-13・-17・-18・-21〜-26・-28
- 偽物のアダプターでしか組めない前提がある（取得元が制限で断る）／`LinkProfileSource` の適合テスト／TC-ports-linkProfileSource-08
- 適合テストが、HTTP で画像を配れるバックエンドを前提にしている／`ImageStorage` の適合テスト／TC-ports-imageStorage-15
- ポートの契約が外部サービスの名前を出している／`LinkProfileSource`／「自動で埋める取得元は、Instagram の Business Discovery API と `PlaceDirectory` だけ」

## Account

- 「ログイン中のアカウントはリンクを求められない」規則がユースケースにしかない／usecases/account.md#requestLoginLink／出力「`AlreadyMember`」

## Report

- 店の管理から管理者に知らせるとき、報告の種類をどれにするか（報告の種類に「本人確認が違う」がない）／pages/index.md#店の管理／「別のアカウントが本人確認していたときは、管理者に知らせる（誤りの報告を送る）ことができる」

## 画面

- 保存した本人が、公開していない店のURLを開いたときに何を示してどこへ戻すか／pages/index.md#店のページ の状態「見られない」
- 保存の画面で「行った」を選んだが、その保存がほかの端末で外されていて、店が保存できない店だったとき（`recordVisit` の `NotSavable`）の状態／pages/index.md#保存「記録できない」
- `addStoreByUrl` が `Conflict` を返したときの状態／pages/index.md#確認の一覧
- `cancelSurvey` が `Conflict` を返したときの状態／pages/index.md#自動調査
- ログアウトした後に移る状態／pages/index.md#アカウント
- 周辺を開いたときの「既定の広さ」の値と、場所の検索で移るときの広さ／pages/index.md#周辺／scenario/explore.md「開いたときの範囲は、現在地を中心にした既定の広さ」
