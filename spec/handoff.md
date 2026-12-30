# 申し送り

実装する側へ渡す、spec で決めきれていないこと。どれも 1 か所にしか効かない問いで、実装のときに決める。

## Store

- 偽物のアダプターでしか組めない前提がある（制限で断らせる、合う件数をちょうどにする）／`PlaceDirectory` の適合テスト／TC-ports-placeDirectory-09・-13・-17・-18・-21〜-26・-28
- 偽物のアダプターでしか組めない前提がある（取得元が制限で断る）／`LinkProfileSource` の適合テスト／TC-ports-linkProfileSource-08
- 適合テストが、HTTP で画像を配れるバックエンドを前提にしている／`ImageStorage` の適合テスト／TC-ports-imageStorage-15
- ポートの契約が外部サービスの名前を出している／`LinkProfileSource`／「自動で埋める取得元は、Instagram の Business Discovery API と `PlaceDirectory` だけ」

## Account

- 「ログイン中のアカウントはリンクを求められない」規則がユースケースにしかない／usecases/account.md#requestLoginLink／出力「`AlreadyMember`」
