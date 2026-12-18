# v0.4.3 画像素材
保存先：squishy/assets/images/*.webp（透過背景、512×512）。
画像生成モード：built-in ImageGen。既存動物9種類・たい焼きは前版から継承。
砂クマ・パリパリねこは収録対象から除外。

## 継承：枝豆（edamame.webp）
Use case: product-mockup. Asset type: transparent sprite for a playful mobile realistic squishy toy. One single whole plump green edamame pod, three distinct round raised pea pockets arranged left to right, horizontal silhouette with slightly curved pod and tiny stem on left, viewed almost directly from above with a slight 3D angle. Natural soft green, realistic fine velvet edamame skin, convincing rubbery squeezable tactile toy finish, diffuse studio lighting. Three rounded bulges clear and evenly spaced, pod fully closed, no exposed beans, no separate objects. Centered, entire object visible, generous transparent perimeter, genuine transparent alpha background. No plate, text, hands, face, labels, cast shadow, packaging or logos.

豆はさやの裏に描画し、元の輪郭を軽く変形させます。穴や縁の追加描画はありません。

## 新規：エビフライ（ebi-fry.webp）
生成モード：built-in ImageGen。生成したPNGの透過領域をトリミングし、512pxの透過WebPに格納しています。

Use case: product-mockup. Game sprite for a mobile digital squishy toy. One single whole Japanese ebi fry (deep-fried shrimp), plump thick golden-brown panko breadcrumb coating, naturally slightly curved long body positioned horizontally from left to right with a distinctive intact red-orange shrimp tail fanned at the right end. Viewed from nearly directly above, with slight three-quarter depth. Realistic detailed irregular crisp light golden and toasted brown panko flakes covering the entire thick shrimp body, appetizing and recognizable, convincingly tactile squeezable food replica, soft diffuse natural studio lighting, isolated single object, all of the food in frame, centered on a square canvas with generous transparent perimeter. Crisp detailed silhouette and genuinely transparent alpha background. No plate, sauce, garnish, text, face, hands, cast shadow, falling crumbs, cut surface, logos or other objects.

元画像：generated_images/exec-aff7d4a8-69a5-48e3-9f9a-392bf8ef6760.png

## v0.5 公開用ブランド素材
- `seo/ogp.jpg`：画像生成。実際の axolotl.webp を参照し、同じピンクの丸いウーパーの上部を人の指で軽く押し込んで周囲が膨らむ形、柔らかいマットな素材、自然な光、暖かいアイボリー背景、右側にキャラクター、左側に余白。1200×630 JPEG に調整し、momi. のブランド文字「DIGITAL SQUISHY」「指先で、モミモミ。」を配置。
- `seo/icons/`：サイト内の既存ウーパー画像を使用。淡いピンクベージュ背景に同じキャラクターを配置し、16/32/48px ICO、32/96/180/192/512px PNG、マスク対応の512px PNGを生成。
