# 申し送り

実装のときに決める、1 か所にしか効かない問い。

## Store

- [testcases/store/searchStoresForAdmin.md](./testcases/store/searchStoresForAdmin.md) TC-store-searchStoresForAdmin-01: 「店名の順」（正規化した店名のコードポイント順）での A〜D の並びを、行の前提の店名から確かめて書き直す
- [domains/store.md#Store](./domains/store.md): 「レビュー待ちの店は本人確認していない」と「`website` のリンクは `handle` が `null`」を型で排除するか、文章の不変条件のままにするか
- [domains/store.md#StoreRepository](./domains/store.md): `MergedStore.mergedInto` の先の店があることを、ポートが確かめるか、呼び出し側（`mergeStores`）だけが担保するか
- [usecases/store.md#editStoreFacts](./usecases/store.md): 住所待ちから確認待ちになった店がすでに 2 人以上に保存されているとき、その場で `Store.reconsider` を呼ぶか（今は次のURLでの保存まで確認待ち）
- [usecases/store.md#cleanUpImages](./usecases/store.md): 「置いてから 24 時間」の保持期間をドメインの規則に移すか
- [testcases/ports/imageStorage.md](./testcases/ports/imageStorage.md) TC-ports-imageStorage-15: 認証なしで読む確かめを、偽物ではどう組むか

## Account

- [domains/account.md#SessionRepository](./domains/account.md): `Session.subject.userId` の利用者があることを、ポートが確かめるか、呼び出し側だけが担保するか
- [domains/account.md#トランザクション境界](./domains/account.md): `AccountTx` に Bookmark の `SaveRepository` を並べる今の形を、Bookmark が利用者の保存をまとめる操作を出す形に変えるか（Bookmark に集約が増えたとき）
- [testcases/ports/mailer.md](./testcases/ports/mailer.md) TC-ports-mailer-02: 「メールが 1 通届く」を、実アダプターでは受信箱をどう用意して確かめるか
- [testcases/ports/ownerIdentityProvider.md](./testcases/ports/ownerIdentityProvider.md): 期限切れのコード・別の連携のコードを、実アダプターのテストでどう用意するか

## Survey

- [usecases/survey.md#runSurveySteps](./usecases/survey.md): 前の回が処理中に次の回が始まったとき、重ねて動かすか、前の回の終わりを待つか

## 画面

- [pages/index.md#店のページ](./pages/index.md): 公開する店のページと、公開していない店の自分の記録を、1 つの画面で持つか分けるか
- [pages/index.md#店の管理](./pages/index.md): 店の人がログアウトする機能を置くか（今はセッションの期限まで残る）
