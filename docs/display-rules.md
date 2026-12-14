# 表示の決まり

カードに何をどう表示するかと、その理由を説明します。変えるときは、Spotify の [Design & Branding Guidelines](https://developer.spotify.com/documentation/design) と [Developer Policy](https://developer.spotify.com/policy) も確認してください。

## 表示する内容

- **Spotify 専用です。** ほかの音楽サービスの曲や歌詞を組み合わせる機能は入れません。
- **AI は使いません。** 曲の情報を AI に渡すことは、Spotify の規約で禁止されています。
- **ポッドキャストは表示しません。** 再生中は、最後に聴いた曲を時刻つきで出します。

## 色と大きさ

どの貼り方でも、色は見る人の OS のダーク・ライトの設定に合わせます。README 用の画像も、カードの背景を塗ります。貼り付け先の背景の色は分からず、塗らないと文字が背景に紛れて読めないことがあるためです。

カードの幅は、中身に合わせて縮みます。曲名が短いときに、右側が空かないようにするためです。

曲名の下線は、カードにカーソルを乗せたときと、キーボードで選んだときだけ出します。

## 時刻

README のカードの時刻は日本時間です。画像は見る人の時刻を知れないためです。変えるときは `src/render/theme.ts` の `TIME_ZONE` を書き換えます。

サイトに貼るカードの時刻は、見る人の端末に合わせます。ただし、JavaScript が動かないときに出る画像は README のカードと同じものなので、日本時間です。

## 「NOW PLAYING」が青い理由

緑は Spotify のブランドの色で、使うと Spotify の製品だと誤解されやすくなります。[Developer Policy](https://developer.spotify.com/policy) の Section VI（Visual Differentiation）は、そう誤解される配色を禁じています。そこで、緑とはっきり見分けられ、明るい背景でも暗い背景でも読みやすい青にしました。

公式ロゴは決まりどおり白か黒です。
