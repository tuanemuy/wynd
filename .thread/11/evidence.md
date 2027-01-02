# 根拠

「実データ」は、Overture Maps 2026-12-16.0 の日本全体から `scripts/overture/locations.sql` で作った139,479行。

| AC | 満たす箇所 | 確かめた結果 |
| --- | --- | --- |
| AC1 | `placeDirectory.ts` の `search`、`storeRepository.ts` の `searchListedByName` | `TC-ports-placeDirectory-38`・`40`・`41`・`47`・`52`・`59`〜`62`、`TC-ports-storeRepository-110`・`111`、`TC-store-searchDestinations-05`。実データで、高崎からの「本町」の1件目が高崎市の本町、高崎からの「三島」が三島市、三島駅の順。東京からの「福岡」は福岡県・福岡市・福岡駅、「鎌倉」は鎌倉市・鎌倉駅が先頭 |
| AC2 | `searchTerms.ts`、`fitOf`、`storeAddress.ts` | `TC-ports-placeDirectory-42`・`43`・`55`〜`57`、`TC-ports-storeRepository-112`・`113`・`114`〜`118`・`120`、`finds a store behind more …`、`leaves out what is over the limit for a query of two parts`、`searches for a query of many parts`。実データで「高崎 本町」「本町 高崎」は高崎市の本町だけ、「高崎市」は高崎市だけ、「岡山市 駅」は岡山市の場所だけ、「京都 府中駅」は京都府宮津市の府中駅だけ。「市ヶ谷」で市ケ谷駅、「鎌ヶ谷市」で鎌ケ谷市、「茅ケ崎」で茅ヶ崎市と茅ヶ崎駅が先頭 |
| AC3 | `fitOf` の `leads`、`locationData.ts` の `toValues` | `TC-ports-placeDirectory-44`・`45`・`46`・`48`〜`51`・`53`・`54`・`58`、`takes an address from the start of each part on`。実データで「高崎市本町」「群馬県高崎市本町」「高崎本町」は高崎市の本町だけ、「八百津町八百津」は八百津町の八百津だけ、高崎からの「長野県軽井沢町軽井沢」は軽井沢町の軽井沢が先頭、「長野県軽井沢町長倉」は軽井沢町の大字長倉だけ、「群馬吉岡町」は吉岡町だけ、「群馬高崎市本町」は高崎市の本町だけ、「東京新宿区西新宿」は新宿区の西新宿だけ、「兵庫県尼崎駅」は尼崎駅の2件、「尼崎市尼崎駅」は尼崎駅の2件。「横浜市中区錦町」は横浜市中区の錦町、「大阪市北区 梅田」は梅田駅、「横浜市西区」は西区だけ |
| AC4 | `SearchPanel` の `caption`、`locations.sql` | `SearchPanel.test.tsx` の `tells where a … is`。実データで「府中駅」は東京都府中市・京都府宮津市・徳島県徳島市・広島県府中市、「尼崎駅」は尼崎市潮江・尼崎市神田中通。名前と2行目がどちらも同じ駅は0組。「磐梯町駅」は福島県耶麻郡磐梯町、「志木駅」は埼玉県新座市 |
| AC5 | `fitOf` の `isSame` | `TC-ports-placeDirectory-39`、`takes a name without … for the same`、`finds a location by the reading of …`。実データで「高崎」「たかさき」とも、高崎・東京のどちらからも高崎市、高崎駅の順 |
| AC6 | `locations.sql` | 実データで「群馬」「ぐんま」「群馬県」の1件目が群馬県。都道府県は47行で、すべて読みを持つ |
| AC7 | `Explore` の `goTo`、`StorePins` | `StorePins.test.tsx`。E2E `a store is selected with its card on a …px high map`、`a store of the chosen categories keeps them …`。画面の観測 |
| AC8 | `Explore` の `goTo` | `Explore.test.tsx` の `with the categories …`。AC7のE2E |
| AC9 | `Explore` の `onChoose` | `Explore.test.tsx` の `goes to a range that shows …`。E2E `a municipality and a prefecture get a wider range …` |
| AC10 | `locations.sql`、`Explore` の `onChoose` | AC9と同じテスト。実データで渋谷区2,456m、高崎市8,209m、群馬県35,500m、箱根町6,417m、横浜市青葉区3,513m、札幌市北区5,802m。画面の観測 |
| AC11 | `schema.ts` の既定値 | `serves the rows from before they had an area`、`finds by ヶ the rows from before the migration` |
| AC12 | `spec/`、`docs/runtime_cloudflare.md` | 差分。`pnpm check:testcases` |

## 変異

`placeDirectory.ts`・`storeAddress.ts`・`searchTerms.ts`・`storeRepository.ts`・`locationData.ts`・`locationText.ts`・`searchText.ts` の `toNameText`・`Explore`・`StorePins`・`SearchPanel` に条件反転・境界±1・ガード削除・並びの入れ替え・一覧からの1字の削除を入れた。入れたもののうち、結果が変わるものはすべてテストが赤くなった。

## 変更が届く箇所

| 箇所 | 確かめ方 |
| --- | --- |
| `StorePins` を使う `SavesMap` | `fitRequest` を渡さない。`components/saves/__tests__`、`e2e/bookmark` |
| `isByPerson` を使う `map/index.tsx` | 移しただけ。`MapCanvas.test.tsx` |
| `rangeAround` を使う `SavesMap`・`Surveys`・`useFirstRange` | 変えていない |
| `goTo` を使う現在地と最初の範囲 | `useFirstRange.test.tsx`、`e2e/explore/nearby.spec.ts`・`map.spec.ts` |
| `place` を作る `fixtures.ts` を使うテスト | 住所の既定値は同じ。`pnpm test:integration` |
| `asNameText` を使う管理者の店の検索（`searchForAdmin`） | `TC-ports-storeRepository-119` と、ほかの `searchForAdmin` のテスト |
| `locations.sql` の境界 | 前の結果と比べた。約250駅の市区町村、45の町村の郡、72の町の区が変わり、市区町村の行は減らない |
| `locationStatements` を使う `dataSql.ts` と `db:seed` | 実データの取り込み、E2Eの準備 |

## 画面の観測

ビルドしたWorkerを `wrangler dev` で動かし、種データの店と実データの地名を入れて、幅375・390・768・1280、高さ851で見た。比べた既存画面は、店の候補の行と、ピンを押して出したカード。

| 観測 | 期待 | 実際 |
| --- | --- | --- |
| 高崎の近くで「本町」 | 高崎市の本町が先頭で、2行目に「地名 · 群馬県高崎市」 | 期待どおり |
| 「府中駅」 | 4件の2行目が違う | 期待どおり |
| 「たかさき」 | 高崎市、高崎駅の順 | 期待どおり |
| 高崎市、群馬県、渋谷区を選ぶ | 緯度の幅が16.4km、71.0km、4.9km | 期待どおり |
| 「お酒」でしぼり込んだまま「中京区 レコード」から六角レコードを選ぶ | しぼり込みが外れ、ピンとカードが出て、ピンが隠れない | 期待どおり |
| 高崎の近くで「長野県軽井沢町軽井沢」「箱根町強羅」 | 軽井沢町の軽井沢、箱根町の強羅が先頭 | 期待どおり |
| 続けて京都駅を選ぶ | カードが消え、1kmの範囲になる | 期待どおり |
| 東京で「福岡」 | 福岡県、福岡市、福岡駅が、近くの福岡より先に出る | 期待どおり |
| 東京で「鎌倉」 | 鎌倉市、鎌倉駅が、近くの鎌倉より先に出る | 期待どおり |
| 「磐梯町駅」「横浜駅」 | 2行目が磐梯町、横浜市西区 | 期待どおり |
| 「鎌倉市 大船駅」 | 鎌倉市の大船駅が出る | 期待どおり |
| 「横浜市青葉区」から青葉区を選ぶ | 2行目が神奈川県横浜市で、選ぶと緯度の幅が7.0km | 期待どおり |
