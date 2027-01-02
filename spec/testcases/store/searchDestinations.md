# searchDestinations

[usecases/store.md#searchDestinations](../../usecases/store.md#searchdestinations)

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-store-searchDestinations-01 | `PlaceDirectory.searchLocations("谷中")` が地名「谷中」（`area`）と駅「千駄木駅」（`station`）を返す。店名「谷中珈琲」の掲載中の店 S | `searchDestinations(query: "谷中", near: null)` | 地名・駅の候補の列は「谷中」「千駄木駅」。店の候補の列は S |
| TC-store-searchDestinations-02 | 店名に「谷中」を含む、閉店の店 A、確認待ちの店 B、掲載中の店 C | `searchDestinations(query: "谷中", near: null)` | 店の候補の列は C だけ |
| TC-store-searchDestinations-03 | 「zzzz」に合う地名・駅も店もない | `searchDestinations(query: "zzzz", near: null)` | 地名・駅の候補の列も店の候補の列も空 |
| TC-store-searchDestinations-04 | `PlaceDirectory.searchLocations` は `DirectoryUnavailable` を返す。店名「谷中珈琲」の掲載中の店 S | `searchDestinations(query: "谷中", near: null)` | 地名・駅の候補は `LocationsUnavailable`。店の候補の列は S |
| TC-store-searchDestinations-05 | 大阪と東京に、町「谷中」と、名前が「谷中」で始まる掲載中の店が 1 つずつある | `searchDestinations(query: "谷中", near: 東京の位置)` | 地名・駅の候補の列も店の候補の列も、東京、大阪の順 |
