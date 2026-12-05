# テストケース

形式は、ユースケーステストがユースケースごとに 1 ファイル、ポート適合テストがポートごとに 1 ファイル。ID は `TC-{ディレクトリ名}-{ファイル名}-{連番}`。

## ユースケーステスト: Store

- [addStoreByUrl](./store/addStoreByUrl.md)
- [claimStore](./store/claimStore.md)
- [cleanUpImages](./store/cleanUpImages.md)
- [closeStore](./store/closeStore.md)
- [editStoreFacts](./store/editStoreFacts.md)
- [findOwnerStore](./store/findOwnerStore.md)
- [findStoresNearby](./store/findStoresNearby.md)
- [getPublicStore](./store/getPublicStore.md)
- [getStoreForAdmin](./store/getStoreForAdmin.md)
- [listReviewQueue](./store/listReviewQueue.md)
- [markStoreReviewed](./store/markStoreReviewed.md)
- [registerStore](./store/registerStore.md)
- [rejectStore](./store/rejectStore.md)
- [renderStorePreview](./store/renderStorePreview.md)
- [reopenStore](./store/reopenStore.md)
- [restoreStore](./store/restoreStore.md)
- [searchDestinations](./store/searchDestinations.md)
- [searchStoresForAdmin](./store/searchStoresForAdmin.md)
- [setStorePhoto](./store/setStorePhoto.md)
- [unverifyStore](./store/unverifyStore.md)
- [verifyOwnerStore](./store/verifyOwnerStore.md)
- [withdrawStore](./store/withdrawStore.md)

## ユースケーステスト: Bookmark

- [getMySave](./bookmark/getMySave.md)
- [getStoreCounts](./bookmark/getStoreCounts.md)
- [listMySaves](./bookmark/listMySaves.md)
- [markVisited](./bookmark/markVisited.md)
- [mergeStores](./bookmark/mergeStores.md)
- [saveStore](./bookmark/saveStore.md)
- [saveStoreByUrl](./bookmark/saveStoreByUrl.md)
- [setMemo](./bookmark/setMemo.md)
- [unmarkVisited](./bookmark/unmarkVisited.md)
- [unsaveStore](./bookmark/unsaveStore.md)

## ユースケーステスト: Account

- [beginOwnerSignIn](./account/beginOwnerSignIn.md)
- [cleanUpAccountTokens](./account/cleanUpAccountTokens.md)
- [completeLogin](./account/completeLogin.md)
- [logout](./account/logout.md)
- [requestLoginLink](./account/requestLoginLink.md)
- [resolveOwner](./account/resolveOwner.md)
- [resolveViewer](./account/resolveViewer.md)
- [signInOwner](./account/signInOwner.md)
- [startGuest](./account/startGuest.md)

## ユースケーステスト: Report

- [dismissReport](./report/dismissReport.md)
- [listOpenReports](./report/listOpenReports.md)
- [listStoreReports](./report/listStoreReports.md)
- [resolveReport](./report/resolveReport.md)
- [submitReport](./report/submitReport.md)

## ユースケーステスト: Survey

- [cancelSurvey](./survey/cancelSurvey.md)
- [listSurveys](./survey/listSurveys.md)
- [runSurveySteps](./survey/runSurveySteps.md)
- [startSurvey](./survey/startSurvey.md)

## ポート適合テスト

- [clock](./ports/clock.md)
- [idGenerator](./ports/idGenerator.md)
- [imageStorage](./ports/imageStorage.md)
- [linkProfileSource](./ports/linkProfileSource.md)
- [loginLinkRepository](./ports/loginLinkRepository.md)
- [mailer](./ports/mailer.md)
- [ownerIdentityProvider](./ports/ownerIdentityProvider.md)
- [placeDirectory](./ports/placeDirectory.md)
- [previewRenderer](./ports/previewRenderer.md)
- [reportRepository](./ports/reportRepository.md)
- [saveRepository](./ports/saveRepository.md)
- [sessionRepository](./ports/sessionRepository.md)
- [storeRepository](./ports/storeRepository.md)
- [surveyRepository](./ports/surveyRepository.md)
- [tokenGenerator](./ports/tokenGenerator.md)
- [unitOfWork](./ports/unitOfWork.md)
- [userRepository](./ports/userRepository.md)
