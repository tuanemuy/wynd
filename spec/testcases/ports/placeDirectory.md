# PlaceDirectory

定義: [domains/store.md#PlaceDirectory](../../domains/store.md#placedirectory)。アダプターとテスト用の偽物の両方が通す。前提条件は検索サービスに載っている場所の状態で書き、アダプターでは用意した場所、偽物では設定した状態で組む。P1 は検索サービスの場所（名前 "Cafe Luna"、住所 "東京都渋谷区神南1-1-1"、位置 (35.6640, 139.6990)、カフェ、サイト https://cafe-luna.example の登録あり）

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-ports-placeDirectory-01 | P1 があり、"Cafe Luna" という名前の場所はほかにない | `lookup({ name: "Cafe Luna", address: "東京都渋谷区神南1-1-1", text: null, near: null })` | ok で `PlaceMatch` を返す。`name` が "Cafe Luna"、`place.address` が "東京都渋谷区神南1-1-1"、`place.location` が (35.6640, 139.6990)、`placeRef` が 1 文字以上、`categoryHint` が `"cafe"`、`links` が https://cafe-luna.example を含む |
| TC-ports-placeDirectory-02 | TC-ports-placeDirectory-01 と同じ | `lookup({ name: "Cafe Luna", address: null, text: null, near: null })` | ok で P1 の `PlaceMatch` を返す |
| TC-ports-placeDirectory-03 | TC-ports-placeDirectory-01 と同じ。"東京都渋谷区神南1-1-1" にある場所は P1 だけ | `lookup({ name: null, address: "東京都渋谷区神南1-1-1", text: null, near: null })` | ok で P1 の `PlaceMatch` を返す |
| TC-ports-placeDirectory-04 | 場所 P2（名前 "Sol Books"、サイトやSNSのURLの登録なし）があり、"Sol Books" という名前の場所はほかにない | `lookup({ name: "Sol Books", address: null, text: null, near: null })` | ok で `PlaceMatch` を返し、`links` が `[]` |
| TC-ports-placeDirectory-05 | 名前 "Cafe Star" の場所が、別の住所に 2 つある | `lookup({ name: "Cafe Star", address: null, text: null, near: null })` | ok で null を返す |
| TC-ports-placeDirectory-06 | 名前・住所が手がかりに合う場所がない | `lookup({ name: "存在しない店", address: "存在しない住所", text: null, near: null })` | ok で null を返す |
| TC-ports-placeDirectory-07 | TC-ports-placeDirectory-01 と同じ | `lookup({ name: null, address: null, text: "Cafe Luna 東京都渋谷区神南1-1-1", near: (35.6640, 139.6990) })` | ok で null を返す |
| TC-ports-placeDirectory-08 | 検索サービスに届かない | `lookup({ name: "Cafe Luna", address: null, text: null, near: null })` | `DirectoryUnavailable` を返す |
| TC-ports-placeDirectory-09 | 検索サービスが制限で検索を断る | `lookup({ name: "Cafe Luna", address: null, text: null, near: null })` | `DirectoryUnavailable` を返す |
| TC-ports-placeDirectory-10 | 住所 "東京都渋谷区神南1-1-1" の位置が (35.6640, 139.6990) | `geocode("東京都渋谷区神南1-1-1")` | ok で (35.6640, 139.6990) を返す |
| TC-ports-placeDirectory-11 | 住所 "存在しない県存在しない市" が検索サービスで見つからない | `geocode("存在しない県存在しない市")` | ok で null を返す |
| TC-ports-placeDirectory-12 | 検索サービスに届かない | `geocode("東京都渋谷区神南1-1-1")` | `DirectoryUnavailable` を返す |
| TC-ports-placeDirectory-13 | 検索サービスが制限で検索を断る | `geocode("東京都渋谷区神南1-1-1")` | `DirectoryUnavailable` を返す |
| TC-ports-placeDirectory-14 | "渋谷" に合う市区町村（渋谷区、東京都、(35.6640, 139.6982)、半径 2456）と駅（渋谷駅、東京都渋谷区、(35.6580, 139.7016)、半径 1000）の 2 件だけがある | `searchLocations("渋谷", null, 10)` | ok で 2 件を返す。`kind: "municipality"` の候補（`label` 渋谷区）と `kind: "station"` の候補（`label` 渋谷駅）を含み、どちらも `area`・位置・`radiusMeters` がその値 |
| TC-ports-placeDirectory-15 | "zzqqxx" に合う地名・駅がない | `searchLocations("zzqqxx", null, 10)` | ok で `[]` を返す |
| TC-ports-placeDirectory-16 | "代官山" に合う地名・駅が 1 件だけある | `searchLocations("代官山", null, 10)` | ok で 1 件を返す |
| TC-ports-placeDirectory-17 | "新宿" に合う地名・駅がちょうど 10 件ある | `searchLocations("新宿", null, 10)` | ok で 10 件を返す |
| TC-ports-placeDirectory-18 | "新宿" に合う地名・駅が 11 件以上ある | `searchLocations("新宿", null, 10)` | ok で 10 件を返す |
| TC-ports-placeDirectory-19 | "新宿" に合う地名・駅が 11 件以上ある | `searchLocations("新宿", null, 5)` | ok で 5 件を返す |
| TC-ports-placeDirectory-20 | 検索サービスに届かない | `searchLocations("渋谷", null, 5)` | `DirectoryUnavailable` を返す |
| TC-ports-placeDirectory-21 | 検索サービスが制限で検索を断る | `searchLocations("渋谷", null, 5)` | `DirectoryUnavailable` を返す |
| TC-ports-placeDirectory-22 | 円 A1 = 中心 (35.6640, 139.6990)・半径 1000 の中に場所が 3 件あり、A1 の外 2km の位置に場所が 1 件ある | `searchArea(A1, null)` | ok で A1 の中の 3 件の `PlaceMatch` を返し、`nextPageToken` が null。どの `place.location` も A1 の中 |
| TC-ports-placeDirectory-23 | A1 の中に場所がない | `searchArea(A1, null)` | ok で `places` が `[]`、`nextPageToken` が null |
| TC-ports-placeDirectory-24 | A1 の中に場所が 1 件だけある | `searchArea(A1, null)` | ok で `places` が 1 件、`nextPageToken` が null |
| TC-ports-placeDirectory-25 | A1 の中に場所がちょうど 20 件ある | `searchArea(A1, null)` | ok で `places` が 20 件、`nextPageToken` が null |
| TC-ports-placeDirectory-26 | A1 の中に場所が 21 件ある | `searchArea(A1, null)` の後、返った `nextPageToken` で `searchArea(A1, nextPageToken)` | 1 回目は 20 件と null でない `nextPageToken`。2 回目は 1 件と `nextPageToken` null。2 回の `placeRef` は重ならず、合わせて 21 件すべてになる |
| TC-ports-placeDirectory-27 | 検索サービスに届かない | `searchArea(A1, null)` | `DirectoryUnavailable` を返す |
| TC-ports-placeDirectory-28 | 検索サービスが制限で検索を断る | `searchArea(A1, null)` | `DirectoryUnavailable` を返す |
| TC-ports-placeDirectory-29 | 場所の種類がどのカテゴリーにも当たらない場所 P3（名前 "渋谷区役所"）があり、その名前の場所はほかにない | `lookup({ name: "渋谷区役所", address: null, text: null, near: null })` | ok で `PlaceMatch` を返し、`categoryHint` が null |
| TC-ports-placeDirectory-30 | "渋谷" に合う地名・駅がある | `searchLocations("渋谷", null, 11)` | 例外を投げる |
| TC-ports-placeDirectory-31 | A1 の中に場所が 21 件ある | `searchArea(A1, null)` で `nextPageToken` t を得て、その 5 分後に `searchArea(A1, t)` | 2 回目が ok で 1 件と `nextPageToken` null を返す |
| TC-ports-placeDirectory-32 | A1 の中に場所が 21 件あり、`searchArea(A1, null)` で得た `nextPageToken` t を、検索サービスがもう受け付けない | `searchArea(A1, t)` | `DirectoryUnavailable` を返す |
| TC-ports-placeDirectory-33 | 住所 "京都府京都市中京区木屋町三条1-2"（位置 (35.0090, 135.7710)）があり、(35.0091, 135.7710) から 1km 以内に、これより近い住所はほかにない | `addressNear((35.0091, 135.7710))` | ok で "京都府京都市中京区木屋町三条" で始まる `Address` を返す |
| TC-ports-placeDirectory-34 | (30.0000, 145.0000) から 1km 以内に住所がない | `addressNear((30.0000, 145.0000))` | ok で null を返す |
| TC-ports-placeDirectory-35 | 検索サービスに届かない | `addressNear((35.0091, 135.7710))` | `DirectoryUnavailable` を返す |
| TC-ports-placeDirectory-36 | 住所 "北海道札幌市中央区南一条西二丁目3" があり、位置は L | `geocode("北海道札幌市中央区南1条西2丁目3")`、`geocode("札幌市中央区南1条西2-3")`、`geocode("北海道札幌市中央区南一条西二丁目3")` | どれも ok で L を返す（漢数字と算用数字、「丁目」と「-」、都道府県の有無の違いを、同じ住所とみなす） |
| TC-ports-placeDirectory-37 | 住所 "沖縄県那覇市おもろまち四丁目1"（位置 L1）と "沖縄県那覇市おもろまち四丁目12"（位置 L2）がある | `geocode("那覇市おもろまち4丁目1 2F")`、`geocode("沖縄県那覇市おもろまち四丁目1 新都心ビル201号室")` | どちらも ok で L1 を返す（番地の後の建物・階・部屋は位置を決めるのに使わない） |
| TC-ports-placeDirectory-38 | 同じ市の同じ位置に、町「東町三条」「三条通」「三条」がある | `searchLocations("三条", null, 10)` | 「三条」「三条通」「東町三条」の順 |
| TC-ports-placeDirectory-39 | 同じ位置 T に、町「高崎」（千葉県佐倉市）、駅「高崎駅」（群馬県高崎市）、市「高崎市」（群馬県）、町「高崎町」（愛知県豊田市）がある | `searchLocations("高崎", T, 10)` | 「高崎市」「高崎駅」「高崎」「高崎町」の順（町の「町」は省いた形とみなさない） |
| TC-ports-placeDirectory-40 | T に町「本町」と県「本町県」、T の北 29,800m に市「本町市」、29,900m と 29,940m に駅「本町駅」、29,950m に町「本町」、30,050m に駅「本町駅」、30,100m に町「本町」、大阪に市「本町市」がある | `searchLocations("本町", T, 10)` | 県、29,800m の市、29,900m の駅、29,940m の駅、T の町、29,950m の町、大阪の市、30,050m の駅、30,100m の町の順 |
| TC-ports-placeDirectory-41 | T に町「本町」、T の北 40km と 60km に駅「本町駅」、50km に町「本町」、70km・80km・90km に市「本町市」がある。検索サービスの順は、50km の町、90km・80km・70km の市、60km・40km の駅、T の町 | `searchLocations("本町", T, 10)`、`searchLocations("本町", null, 10)` | 1 つ目は、70km の市、40km の駅、T の町、80km の市、60km の駅、90km の市、50km の町の順。2 つ目は、90km の市、60km の駅、80km の市、40km の駅、70km の市、50km の町、T の町の順 |
| TC-ports-placeDirectory-42 | 町 H1「本町」（群馬県高崎市）と町 H2「本町」（大阪府大阪市）がある | `searchLocations(q, null, 10)`。q は "高崎 本町"、"本町　高崎市"（全角の空白）、"群馬 高崎 本町"、"群馬高崎 本町" | どれも H1 だけ |
| TC-ports-placeDirectory-43 | 町 H1「本町」（群馬県高崎市）と町 H2「本町」（大阪府大阪市）、市「高崎市」（群馬県）がある。2 つ目の操作では市がない | `searchLocations("高崎市", null, 10)`、`searchLocations("群馬県 高崎市", null, 10)` | 1 つ目は「高崎市」だけ、2 つ目は `[]` |
| TC-ports-placeDirectory-44 | 町 H1「本町」（群馬県高崎市）と町 H2「本町」（大阪府大阪市）、町「本町通」（群馬県高崎市）がある | `searchLocations(q, null, 10)`。q は "高崎市本町"、"群馬県高崎市本町"、"高崎本町"、"群馬高崎市本町"、"群馬高崎本町"、"群馬高崎本" | "高崎市本町" と "群馬県高崎市本町" は H1、「本町通」の順、"群馬高崎本" は `[]`、残りは H1 だけ |
| TC-ports-placeDirectory-45 | 市「府中市」（東京都）だけがある | `searchLocations("京都府", null, 10)`、`searchLocations("東京都府中", null, 10)`、`searchLocations("東京府中", null, 10)` | 1 つ目は `[]`、残りは「府中市」 |
| TC-ports-placeDirectory-46 | 町村「軽井沢町」（長野県北佐久郡）と、その中の町「長倉」がある | `searchLocations(q, null, 10)`。q は "長野県北佐久郡軽井沢町"、"長野県軽井沢町" と、それぞれの後に "長倉"、" 長倉" を続けたもの | 「軽井沢町」までの q は「軽井沢町」だけ、"長倉" まで続けた q は「長倉」だけ |
| TC-ports-placeDirectory-47 | T に町村「日野町」、T の北 1km に郡「日野郡」、50km と 70km に町村「日野町」、40km と 60km に駅「日野駅」がある | `searchLocations("日野", T, 10)` | T の町村、1km の郡、50km の町村、40km の駅、70km の町村、60km の駅の順 |
| TC-ports-placeDirectory-48 | 町村「吉岡町」（群馬県北群馬郡）と、その中の町「漆原」がある | `searchLocations(q, null, 10)`。q は "群馬吉岡町"、"群馬県吉岡町" と、それぞれの後に "漆原" を続けたもの、"北群馬吉岡町" | 「吉岡町」までの 2 つは「吉岡町」だけ、"漆原" まで続けた q は「漆原」だけ、"北群馬吉岡町" は `[]` |
| TC-ports-placeDirectory-49 | 町「長倉山」「大字長倉」（長野県北佐久郡軽井沢町）、町「字熊牛原野」（北海道川上郡弟子屈町）、町「天白町大字植田」（愛知県名古屋市）がある | `searchLocations(q, null, 10)`。q は "長倉"、"大字長倉" と、それぞれの前に "長野県軽井沢町"、"軽井沢町"、"軽井沢町 " を付けたもの、"弟子屈町熊牛原野"、"弟子屈町字熊牛原野"、"弟子屈町字"、"字熊牛原野"、"熊牛原野"、"名古屋市天白町植田"、"天白町大字植田"、"長倉 大字"、"大字" | 長倉の q は「大字長倉」「長倉山」の順、熊牛原野の q は「字熊牛原野」だけ、植田の q は「天白町大字植田」だけ、"大字" は `[]` |
| TC-ports-placeDirectory-50 | 駅「尼崎駅」（兵庫県尼崎市潮江）と町「尼崎駅前」（兵庫県尼崎市）がある | `searchLocations(q, null, 10)`。q は "尼崎市尼崎駅"、"兵庫県尼崎駅"、"兵庫尼崎市尼崎駅"、"兵庫県尼崎市潮江尼崎駅" | どれも「尼崎駅」が先頭 |
| TC-ports-placeDirectory-51 | 町「大文字町」（京都府京都市）がある | `searchLocations("文字町", null, 10)`、`searchLocations("大文町", null, 10)` | 1 つ目は「大文字町」、2 つ目は `[]` |
| TC-ports-placeDirectory-52 | T に町「三島」と町村「三島台町」、大阪に市「三島市」がある | `searchLocations("三島", T, 10)` | 「三島市」「三島」「三島台町」の順 |
| TC-ports-placeDirectory-53 | 町 H1「本町」（群馬県高崎市）と町 H2「本町」（大阪府大阪市）がある | `searchLocations("群馬県本町", null, 10)` | `[]` |
| TC-ports-placeDirectory-54 | 駅「軽井沢駅」（長野県北佐久郡軽井沢町）がある | `searchLocations(q, null, 10)`。q は "長野県北佐久郡軽井沢町軽井沢駅"、"長野県軽井沢町軽井沢駅"、"長野県軽井沢駅" | どれも「軽井沢駅」 |
| TC-ports-placeDirectory-55 | 東京都中野区・京都府亀岡市・千葉県市原市・千葉県千葉市・滋賀県大津市・三重県津市のそれぞれに町「本町」がある | `searchLocations(q, null, 10)`。q は "京都 本町"、"千葉市 本町"、"津市 本町" | 順に、亀岡市・千葉市・津市の「本町」だけ |
| TC-ports-placeDirectory-56 | 駅「市岡駅」（岡山県新見市）、駅「岡山駅」（岡山県岡山市）、市「市原市」（岡山県）、市「岡山市」（岡山県）がある | `searchLocations(q, null, 10)`。q は "岡山市"、"岡山市 駅"、"岡山市岡駅" | 順に、「岡山市」だけ、「岡山駅」だけ、「市岡駅」だけ |
| TC-ports-placeDirectory-57 | 町「本町」（千葉県鎌ケ谷市）、駅「市ケ谷駅」（東京都千代田区）、駅「茅ヶ崎駅」（神奈川県茅ヶ崎市）がある | `searchLocations(q, null, 10)`。q は "鎌ヶ谷市 本町"、"千葉県鎌ヶ谷市本町"、"市ヶ谷"、"茅ケ崎駅"、"茅ケ崎市 駅" | 順に、「本町」、「本町」、「市ケ谷駅」、「茅ヶ崎駅」、「茅ヶ崎駅」だけ |
| TC-ports-placeDirectory-58 | 市区町村「西区」（神奈川県横浜市）、駅「横浜駅」（神奈川県横浜市西区）、町「本牧元町」（神奈川県横浜市中区）、町「本町」（東京都中央区）がある | `searchLocations(q, null, 10)`。q は "横浜市中区本牧元町"、"横浜市中区 本牧元町"、"神奈川県横浜市本牧元町"、"横浜市西区 横浜駅"、"横浜市西区"、"横浜西区"、"東京都本町" | 順に、「本牧元町」、「本牧元町」、「本牧元町」、「横浜駅」、「西区」、「西区」だけ、最後は `[]` |
| TC-ports-placeDirectory-59 | T に町「福岡」、T の北 1km に駅「福岡前駅」、40km と 50km に駅「福岡駅」、60km に県「福岡県」、70km に市「福岡市」、80km に町村「福岡町」がある | `searchLocations("福岡", T, 10)` | 県、市、40km の駅、T の町、50km の駅、町村、「福岡前駅」の順 |
| TC-ports-placeDirectory-60 | T に町「本町」、T の北 40km に駅「本町駅」と市「本町台市」がある | `searchLocations("本町", T, 10)` | 「本町」「本町駅」「本町台市」の順 |
| TC-ports-placeDirectory-61 | T に町「緑」、T の北 1km に区「緑区」、40km に駅「緑駅」がある | `searchLocations("緑", T, 10)` | 「緑区」「緑」「緑駅」の順 |
| TC-ports-placeDirectory-62 | T に町「旭」、T の北 1km に駅「旭駅」、40km に駅「旭駅」と市「旭市」がある | `searchLocations("旭", T, 10)` | 1km の駅、市、町、40km の駅の順 |
