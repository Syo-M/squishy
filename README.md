# momi. v0.4.4 — デジタルスクイーズ
スマートフォン中心の HTML / CSS / Vanilla JavaScript コンテンツ。外部ライブラリ・CDN・サーバーAPIは不要です。

## 使い方
- `momi-preview-v0.4.4.html`：画像・CSS・JSを内蔵した単体プレビュー。ダウンロードしてブラウザで開きます。
- `momi-secret-check-v0.4.4.html`：演出確認専用。任意のスクイーズを選んで「演出を再生」を押すと、抽選・記録なしで全12種類を確認できます。公開サイトに組み込む場合はこのファイルではなく通常の `squishy/` を使用してください。
- `index.html`：組み込み実装の動作確認用。Live Server / ローカルHTTPサーバーから開きます。
- 傾き操作は HTTPS で公開し、対応するスマートフォンで「傾き操作を有効にする」を押して試してください。

## 既存サイトへの組み込み
同梱の `squishy/` フォルダ全体をコピーし、表示したい位置に次のコードを配置します。

```html
<section data-squishy aria-label="デジタルスクイーズ"></section>
<script type="module" src="./squishy/squishy.js"></script>
```

Shadow DOM 内に独立 CSS を読み込むので、グローバル CSS は不要です。画像・CSS のパスは JS の位置基準です。
初期表示を固定するときは `data-squishy-start="taiyaki"` のように指定できます。指定しなければランダムになります。
複数セクションに対応します。動的追加は `mountSquishy(host)` の export を使用できます。
外す際は戻り値の `destroy()`、または DOM から host を削除してください。
発見記録は同一オリジンの localStorage に保存され、利用不可の場合もページ内では動作します。

## 収録スクイーズ（12種類）
| 分類 | ID |
|---|---|
| 既存の動物（9） | cat, dog, rabbit, panda, seal, axolotl, jelly-bear, jelly-axolotl, wax-bird |
| 食べ物（3） | ebi-fry, taiyaki, edamame |

### v0.4.4 の変更
- シークレットを約3.85秒の専用シーンに刷新。全12種類固有の動き、テーマカラー、粒子、専用の演出音を実装しました。
- パンダの分身、アザラシの水面、ウーパのダンス、ゼリーくまの虹、ゼリーウーパの泡、ことりの羽ばたき、エビフライの黄金の衣、たい焼きのジャンプ、枝豆の豆の軌道など、個別の演出にしています。
- Canvas の専用レイヤーに合成し、通常のスクイーズを壊さずに終了後元の状態へ戻ります。出現は引き続き1%、クールダウン15秒、発見記録や再生の動作も維持します。
- 音量・効果音OFF・特殊演出OFFを維持。OSの動きを減らす設定では動きを抑え、反復する強い点滅は使いません。
- 演出確認専用HTMLを追加。本番用の抽選率・保存内容には影響しません。
- v0.4.3 までの枝豆の裏側から出る描画、エビフライの無限サクサク、全12種類一覧、各種操作・物理特性は維持しています。

## ソース構成
- `squishy/squishy.css`：独立スタイル
- `squishy/squishy.js`：配布用 ES Module
- `squishy/assets/`：透過 WebP、素材マスク
- `squishy/src/`：編集用 ES Modules
  - data.js / assets.js / view.js：プリセット、画像、UI
  - physics.js / gestures.js / render.js：変形、複数指、描画
  - sensor.js：傾き・振動する物理モデルに用いるセンサー
  - fracture.js / matter.js：既存素材
  - edamame.js：輪郭の裏から出る豆・なぞり操作・さやの変形
  - crispy.js：繰り返し衣の粒を発生させる素材（表面ダメージなし）
  - audio.js：効果音、12種類の短い合成ファンファーレ
  - secrets.js / effects.js：1%抽選・記録、12種類の専用演出
  - entry.js：統合処理

ビルド・テスト（Node.js 標準 API のみ、npm install 不要）:
```sh
node build.mjs
node tests/mesh.test.mjs
node tests/materials.test.mjs
node tests/v043.test.mjs
```

## 留意点
- 物理表現は2Dの近似であり、枝豆は Canvas の描画順と透過画像の輪郭変形、エビフライは合成粒子による近似です。
- ASMR は Web Audio API の合成音で、実物の録音ではありません。
- Chrome で演出確認専用HTMLからパンダ、エビフライ、ゼリーくまの演出を目視確認。自動テストで全12種類の描画処理、低モーション、演出完了時の解除、1%抽選・クールダウン、合成音のスケジューリングを確認。実機スマホでの使用感・振動・効果音の試聴は未確認です。
- CSP を使用するサイトでは画像・CSS・スクリプトの許可が必要な場合があります。通信は画像・CSS・JS の取得のみで、センサー値や操作情報を送信しません。
