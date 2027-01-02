# 根拠

E2Eは `e2e/explore/map.spec.ts`、component testは `components/explore/__tests__/`。

| AC | 満たす箇所 | 確かめた結果 |
| --- | --- | --- |
| AC1 | `MapView` | `grep -r "ここを中心に" apps/web/app spec` が0件。画面の観測 |
| AC2 | `map/index.tsx` の `onEnd`、`Explore` の `onRangeMove` | E2E `moving the map looks for …`、`the arrow keys go on moving the map …`、`a map that is let go beside its canvas …`、`the range is all that the map shows …`、`without a location, the map can be moved …`。0件は画面の観測 |
| AC3 | 同上 | E2E `every way to move the map …`、`pins that cover each other …`。ピンチは画面の観測 |
| AC4 | `Explore` の `tookOver`、`MapView` の `shownKey`、`map/index.tsx` の `onStart` | component test `stops looking once there is a range …`、`stops waiting when the map is led elsewhere`。`goes where it is led while a finger only rests on it`。E2E `a late location does not take back a map …`、`the locate button ends a slide …`、`a hand that holds the map …`、`a finger that rests on a pin while the location comes …`、`a screen that turns …`、`a map that fails while it is moved …`、`a map that slides on does not call back …`、`a move / the location that comes … the screen of a store …`、`the locate button goes back to the location from a selected store`、`the locate button takes the map out of the hand …` |
| AC5 | `map/index.tsx` の `isBack` と `fit` | E2E `a range taken from the map comes back as it was …`（4つの幅）、`the range is all that the map shows …` |
| AC6 | `map/index.tsx` の `isBack`、`StorePins` の `isMoved` | `MapCanvas.test.tsx` の `stays where the person moved it …`。E2E `a new range leaves the map to the person …`、`the stores of … leave the map where the person moved it with a store selected`、`a finger that came down on a pin …`、`pinPress.test.tsx`、`a map that is moved right after a store is chosen …` |
| AC7 | `map/index.tsx` の `onEnd` | `MapCanvas.test.tsx` の `tells where the person moved the map …`、`keeps what the person moved it to …`、`leaves a slide where it is led elsewhere …`、`slides on when something else covers it`。E2E `a selected pin comes out …`、`a selected pin stays clear of the card when a filter …`（390×600 と 1280×851）、`a filter changes what covers the map …`、`the locate button …` |
| AC8 | `spec/` | 差分 |
| AC9 | `Explore` の `useVisit`、`MapView` | E2E `a new range leaves the map to the person …`、`a new range without a connection …`。画面の観測 |
| AC10 | `map/index.tsx` の `moved` | `MapCanvas.test.tsx` の `tells every move after one of the person …`、`leaves a slide … (the range follows: false)` |

## 変更が届く箇所

| 箇所 | 確かめ方 |
| --- | --- |
| `MapLayer` を使うほかの地図（`SavesMap`、`SurveyMap`、`MapPreview`、`StoreFactsForm`、`AccessMap`） | `onRangeMove` を渡さない。component testと、`e2e/bookmark`・`e2e/admin`・`e2e/store` |
| `StorePins` を使う `SavesMap` | `e2e/bookmark/saves.spec.ts` の `the map of the saves opens with the whole pin of the selected store`（375・390） |
| `MapMarker` が消えるときのフォーカス（`SavesMap` も使う） | 消えたピンのフォーカスは地図へ移る。`the arrow keys go on moving the map …`、`e2e/bookmark`・`e2e/app/focus.spec.ts` |
| ホイール1目盛りの拡大を利用者の動きと数えること（`SurveyMap` も受け取る） | 調査の中心が、見えている地図の中心になる。`MapCanvas.test.tsx` の `knows the person by the gesture …` |
| `routes/index.tsx` の `onChange`（検索、現在地、カテゴリー、表示の切り替えも通る） | 周辺のURLにいる間は前と同じ。ほかのページにいる間は何も変えない。`map.spec.ts`・`nearby.spec.ts`・`search.spec.ts` |
| `Deferred` を使うほかの画面 | `animated` を渡さず、描くものは前と同じ。E2Eの全件 |
| `Shown` を使う `StoreList` | `requestKey` のまま。`e2e/explore/nearby.spec.ts` |
| 中心の6桁を受け取る自動調査の `onMove` | 住所を調べるときは `useSurveyAddress` が5桁に丸める。`e2e/admin/surveys.spec.ts` |
| `range` を受け取る `loadNearbyStores`、`lastRange`、`CategorySheet` | 範囲の形は同じ。`range.test.ts`、`nearby.spec.ts` |

## 画面の観測

ビルドしたWorkerを `wrangler dev` で動かし、種データとChromiumで、幅375・390・768・1280、高さ851で見た。

| 観測 | 期待 | 実際 |
| --- | --- | --- |
| 店を選んで地図を動かし、応答を止める | 「読み込み中」が出て、ピン5つとカードが残る | 期待どおり |
| 応答が届く | 「読み込み中」が消え、番号と距離が新しい中心からになる | 期待どおり |
| ピンチで拡大 | 範囲の縮尺が上がり、探し直す | 期待どおり |
| 指で払う | 滑り終えた所の範囲になる | 期待どおり |
| 店の無い所で動かす | 「No places found」 | 期待どおり |
| 通信を切って動かし、戻してまた動かす | 失敗が出て、次に動かすと消える | 期待どおり |
| 現在地が使えない端末で日本全体の地図を動かす | 「Showing nearby places first」 | 期待どおり |
| その後の再読み込み | 同じ範囲 | 期待どおり |
| 払って、滑っている間に「現在地に戻る」を押す | 開いたときと同じ範囲と地図 | 期待どおり |
| ホイールで拡大した直後に「現在地に戻る」を押す | 開いたときと同じ範囲と地図 | 期待どおり（E2E `the locate button ends a zoom of the wheel …`） |
| 取得中に指を置き、現在地が取れた1.5秒後に離す | 地図が現在地へ移り、ピンが5つ出る | 期待どおり |
| しぼり込みの後と、保存した店の地図を開いた後の、選んだピン | 下の操作の列や地図の端に隠れない | 期待どおり |

比べた既存の画面は、`origin/main` の周辺の地図と、Figmaのフレーム52（地図移動）。検索欄・表示の切り替え・縮尺・現在地のボタン・カードの位置は同じ。違いは、検索欄の下のボタンが無いことと、読み込む間もピンとカードが残ること。「読み込み中」の見た目と位置は `origin/main` と同じ。

地図が現在地へ移っている途中（0.6秒）に指を離すと、地図が途中で止まる。`origin/main` でも同じに起きる（両方をビルドして実測）。

ホイールを1目盛りだけ回すと、MapLibreの `moveend` に元のイベントが無く、利用者の動きと数えられなかった。`movestart` のときの操作で見分けるように直した。

## 変異

component test（`MapCanvas.test.tsx`）:

- 戻ってきた範囲の判定（`isBack`）を外すと、`stays where the person moved it …` が赤
- 合わせている間の `moveend` を数えると、`leaves a slide where it is led elsewhere …` の2件が赤
- 滑っている間の判定（`isMoving`）を外すと、`slides on when something else covers it` が赤
- `movedTo` を空にする行を消すと、`goes to a range that it was once moved to …` が赤
- 利用者の動きの途中で、ほかの `movestart` が `isMoving` を戻すと、`tells where a move was when a new size …` と E2E `a screen that turns …` が赤
- ホイール1目盛りの判定を外すと、`knows the person by the gesture …` が赤
- 利用者が動かしている間の `map.stop()` を外すと、`leaves a slide where it is led elsewhere …` が赤
- アプリの動きでも `onMoveStart` を呼ぶと、`tells where the person moved the map …` が赤
- `pinPress.ts` の `pointercancel`、残りの指の数、離した後の待ち、続けて押したときの待ちの取り消し、ピンだけを数える条件を外すと、`pinPress.test.tsx` の対応する件が赤

E2E:

- `shownKey` を範囲から作ると、`the locate button ends a slide … after the slide` が赤
- `shownKey` から動かした回数を外すと、`a late location does not take back a map …` が赤
- `tookOver` を外すと、`a late location does not take back a map …` が赤
- `map.stop()` をいつも呼ぶと `a hand that holds the map …` が、外すと `the locate button ends a zoom of the wheel …` が赤
- 地図が失敗したときに `tookOver` を戻さないと、`a map that fails while it is moved …` が赤
- `ViewTransition` が始まる実装（`default="none"`）では、`moving the map looks for …` が赤。`every way to move the map …` は24回のうち4回落ち、外した後は20回とも通る
- `routes/index.tsx` の場所の確かめを外すと、`a map that slides on does not call back …` が赤
- `routes/index.tsx` が戻ったときに `Explore` を作り直さないと、`a move that comes before/after the screen of a store …` の2件が赤
- `StorePins` が地図の止まるのを待たずにピンを動かすと、`the locate button goes back to the location from a selected store` が赤。店を選んだときだけ動かすと、`a selected pin stays clear of the card when a filter …`と `the map of the saves opens with the whole pin …`（幅375・390）が赤
- 利用者が動かした地図でもピンを動かすと、`the stores of the location / a filter / a retry leave the map …` の3件が、待つ間に利用者が動かしたかを見ないと、`the stores of the location on the way there …` が赤
- 利用者が動かした地図で店を選んだときに止まるのを待つと、`a map that is moved right after a store is chosen …` が、ピンを動かさないと `a selected pin comes out from under the card` が赤
- `map/index.tsx` がcanvasの外で離したマウスを伝えないと、`a map that is let go beside its canvas …` が赤
- 押している間も結果を入れ替えると `a finger that came down on a pin …` が、場所が変わったときに入れ替えると `a finger that rests on a pin while the location comes …` が赤
- `MapMarker` がフォーカスを地図へ移さないと `… when the pin with the focus is gone` が、店とまとまりが同じ `MapMarker` を使うと `… becomes one of a group` が赤
- 範囲の中心を5桁に丸めると `a range that is taken from close by …` が赤
- 止まった次のフレームを待たないと、`a selected pin comes out from under the card after one move that follows another` が赤
- 地図の聞き手を `useEffect` で外すと、`a map that fails while it is moved …` が12回のうち5回落ち、`useLayoutEffect` では12回とも通る
- `useVisit` がいつも数えると、`a new range leaves the map to the person …` が赤
