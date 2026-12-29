# 計画

目標: 利用者が周辺の店を探し、保存し、送れて、店の人と管理者が店を管理できる wynd を、`spec/` の全範囲で動かし、統合検証まで終える。範囲は [brief.md](brief.md)、判断は [design.md](design.md)。

現在地: P5・P7 の修正と P9 を実装中、P3・P6 の修正を再読中、P8 と写真のない店を検証中。障害なし。次: P10。 done 9 / 33。review 10。更新 2026-12-29T10:44:26+00:00

## 運用

- 停滞の目安は 15 分。P1 と、画面を持つフェーズは 60 分
- 並行するブラウザ検証は 1 つ。CPU は 4 コア
- Figma の呼び出しは、1 フェーズで 40 回、1 分に 5 回まで。取得済みは `.spec-implement/figma/`
- 項目の完了条件は、挙げたテストケースの行と、参照先のシナリオの手順・異常系が画面で観測できること。細部は委譲時に決める

## フェーズ

| ID | 目的 | 依存 |
| --- | --- | --- |
| P1 | UnitOfWork と実装の土台 | なし |
| P2 | 周辺の一覧と店のページを開ける | P1 |
| P3 | 地図・検索・カテゴリーで探せる | P2 |
| P4 | ゲストで保存し、行った・メモ・訪問履歴を使える | P3 |
| P5 | URLで保存でき、店の情報が自動で埋まる | P4 |
| P6 | メールのリンクでログインし、記録を引き継ぐ | P5 |
| P7 | 管理者が店を確かめ、報告を処理する | P6 |
| P8 | 店の人が本人確認し、店を管理する | P7 |
| P9 | 店のページを送るとプレビュー画像が出る | P8 |
| P10 | 自動調査と掃除のジョブが動く | P9 |
| P11 | 統合検証 | P1〜P10 |

P11 は統合後の全範囲の読み。本番の設定（wrangler・Pulumi・手順書）と、テストケースの ID の照合の CI 必須化を含む。

## 項目

| ID | フェーズ | 項目 | spec | テストケース・基準 | 状態 |
| --- | --- | --- | --- | --- | --- |
| F01 | P1 | スコープと競合 | domains/index.md#UnitOfWork、共有カーネル | TC-ports-unitOfWork 全行（27〜29 は、使う表ができるフェーズで足す）、clock、idGenerator | done |
| S01 | P2 | 周辺の店を一覧で見る | explore.md | findStoresNearby 全行、storeRepository の該当行 | done |
| S02 | P2 | 店のページを見る・公式SNS・Googleマップ・公開の規則 | store.md | getPublicStore、getStoreCounts、該当するポートの行 | done |
| S03 | P3 | 地図で見る・範囲を移す・現在地 | explore.md | 該当するシナリオと異常系 | review |
| S04 | P3 | 場所を検索して範囲を移す | explore.md | searchDestinations、placeDirectory の searchLocations の行、storeRepository の該当行 | done |
| S05 | P3 | カテゴリーでしぼり込む | explore.md | findStoresNearby の該当行 | done |
| S06 | P4 | 店を保存する・外す | save.md | saveStore、unsaveStore、getMySave、startGuest、resolveViewer、saveRepository・userRepository・userSessionRepository・userDirectory・saverCounter・tokenGenerator の行 | done |
| S07 | P4 | 「行った」を記録し、訪問履歴を見て消す | save.md | recordVisit、deleteVisit、listMyVisits | done |
| S08 | P4 | メモを付ける | save.md | setMemo | done |
| S09 | P4 | 保存した店を地図と一覧で見る | save.md | listMySaves | done |
| S10 | P5 | 地図にない店をURLで保存する（共有メニューを含む） | save.md | saveStoreByUrl、linkProfileSource、placeDirectory、imageStorage、storeRepository の行 | in_progress |
| S11 | P6 | アカウントにつなぐ・別の端末でログインする | account.md | requestLoginLink、completeLogin、loginLinkRepository、mailer、userAttachments の行 | review |
| S12 | P6 | アカウントを見る・ログアウトする | account.md | logout、resolveViewer | review |
| S13 | P7 | 店の誤りを報告し、管理者が処理する | store.md、admin.md | report の全行、reportRepository、TC-ports-unitOfWork の Report の行 | in_progress |
| S14 | P7 | 確認待ち・住所待ち・レビュー待ちの店を処理する | admin.md | listReviewQueue、getStoreForAdmin、registerStore、rejectStore、markStoreReviewed | in_progress |
| S15 | P7 | 店を探す・直す・閉店と再開・リンクと本人確認を外す | admin.md | searchStoresForAdmin、editStoreFacts、closeStore、reopenStore、removeStoreLink、revokeStoreOwnership | in_progress |
| S16 | P7 | 重複した店をまとめる | admin.md | mergeStores、storeAttachments | in_progress |
| S17 | P7 | URLから店を加える | admin.md | addStoreByUrl | in_progress |
| S18 | P8 | Instagramで本人確認する・同時に登録する | owner.md | beginOwnerSignIn、signInOwner、resolveOwner、findOwnerStore、verifyOwnerStore、claimStore、ownerIdentityProvider、ownerSessionRepository | review |
| S19 | P8 | 店の情報・写真・掲載を管理し、本人確認を解除する | owner.md | editStoreFacts、setStorePhoto、withdrawStore、restoreStore、unverifyStore | review |
| S20 | P9 | 店のページを人に送り、プレビュー画像が出る | store.md | renderStorePreview、previewRenderer | in_progress |
| S21 | P10 | 地域を指定して自動調査し、止める | admin.md | startSurvey、cancelSurvey、listSurveys、runSurveySteps、surveyRepository、placeDirectory の searchArea の行、TC-ports-unitOfWork の Survey の行 | pending |
| S22 | P10 | 使わない画像・期限切れのトークンを消す | usecases | cleanUpImages、cleanUpAccountTokens | pending |
| V01 | P3 | 周辺 の見た目 | design/index.md#周辺、design/index.md#写真のない店 | screen-appearance.md | review |
| V02 | P9 | 店のページ の見た目 | design/index.md#店のページ、design/index.md#写真のない店 | 同上 | in_progress |
| V03 | P4 | 保存 の見た目 | design/index.md#保存、design/index.md#写真のない店 | 同上 | review |
| V04 | P4 | 訪問履歴 の見た目 | design/index.md#訪問履歴、design/index.md#写真のない店 | 同上 | review |
| V05 | P5 | URLで保存 の見た目 | design/index.md#URLで保存 | 同上 | in_progress |
| V06 | P6 | アカウント の見た目 | design/index.md#アカウント | 同上 | review |
| V07 | P7 | 確認の一覧 の見た目 | design/index.md#確認の一覧 | 同上 | in_progress |
| V08 | P7 | 店の確認 の見た目 | design/index.md#店の確認 | 同上 | in_progress |
| V09 | P8 | 店の管理 の見た目 | design/index.md#店の管理、design/index.md#写真のない店 | 同上 | review |
| V10 | P10 | 自動調査 の見た目 | design/index.md#自動調査 | 同上 | pending |

## 実接続の手順

契約検証で受け入れた項目ごとに、必要な設定と確かめ方をここに足す。
