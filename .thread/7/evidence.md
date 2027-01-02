# 根拠

E2Eは `e2e/explore/map.spec.ts`、component testは `components/explore/__tests__/`。

| AC | 満たす箇所 | 確かめた結果 |
| --- | --- | --- |
| AC1 | `MapView` | `grep -r "ここを中心に" apps/web/app spec` が0件。画面の観測 |
| AC2 | `map/index.tsx` の `onMoveEnd`、`Explore` の `onRangeMove` | E2E `moving the map looks for …`、`the range is all that the map shows …`、`without a location, the map can be moved …`。0件は画面の観測 |
| AC3 | 同上 | E2E `every way to move the map …`、`pins that cover each other …`。ピンチは画面の観測 |
| AC4 | `useFirstRange`、`LocateButton`、`map/index.tsx` の `isFollowing` | component test `stops looking once there is a range …`、`stops waiting when the map is led elsewhere`。E2E `a late location does not take back a map …` |
| AC5 | `map/index.tsx` の `isFollowing` と `fit` | E2E `a range taken from the map comes back as it was …`（4つの幅）、`the range is all that the map shows …` |
| AC6 | `map/index.tsx` の `isFollowing` | `MapCanvas.test.tsx` の `stays where the person moved it …`、`is not taken out of the hand …`。E2E `a new range leaves the map to the person …` |
| AC7 | `map/index.tsx` の `onMoveEnd` | `MapCanvas.test.tsx` の `tells where the person moved the map …`、`keeps what the person moved it to …`。E2E `a selected pin comes out …`、`a filter changes what covers the map …`、`the locate button …` |
| AC8 | `spec/` | 差分 |
| AC9 | `Explore` の `useVisit`、`MapView` | E2E `a new range leaves the map to the person …`、`a new range without a connection …`。画面の観測 |
| AC10 | `map/index.tsx` の `moved` | `MapCanvas.test.tsx` の `tells every move after one of the person …` |

## 変更が届く箇所

| 箇所 | 確かめ方 |
| --- | --- |
| `MapLayer` を使うほかの地図（`SavesMap`、`SurveyMap`、`MapPreview`、`StoreFactsForm`、`AccessMap`） | `onRangeMove` を渡さない。component testと、`e2e/bookmark`・`e2e/admin`・`e2e/store` |
| ホイール1目盛りの拡大を利用者の動きと数えること（`SurveyMap` も受け取る） | 調査の中心が、見えている地図の中心になる。`MapCanvas.test.tsx` の `knows the person by the gesture …` |
| `Shown` を使う `StoreList` | `requestKey` のまま。`e2e/explore/nearby.spec.ts` |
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

ホイールを1目盛りだけ回すと、MapLibreの `moveend` に元のイベントが無く、利用者の動きと数えられなかった。`movestart` のときの操作で見分けるように直した。

## 変異

- `isFollowing` の「戻ってきた範囲」を外すと、`stays where the person moved it …` が赤
- `isFollowing` の「押さえている」を外すと、`is not taken out of the hand …` と E2E `a late location does not take back a map …` が赤
- `onRangeMove` の有無の条件を外すと、`tells every move after one of the person …` が赤
- `movedTo` を空にする行を消すと、`goes to a range that it was once moved to …` が赤
- `movestart` の見分けを外すと、`knows the person by the gesture …` と E2E `every way to move the map …` が赤
- アプリの動きも範囲にすると、`tells where the person moved the map …` と E2E `a selected pin comes out …` が赤
- `useVisit` がいつも数えると、E2E `a new range leaves the map to the person …` が赤
