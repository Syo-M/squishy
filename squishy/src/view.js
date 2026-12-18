import { PRESETS } from "./data.js";
import { ASSET } from "./assets.js";

const ICONS = {
  sound:'<path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16 9c2 2 2 4 0 6m3-9c4 3 4 9 0 12"/>',
  mute:'<path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="m16 9 5 6m0-6-5 6"/>',
  vibration:'<rect x="7" y="5" width="10" height="14" rx="2"/><path d="M4 8v8m16-8v8M2 10v4m20-4v4"/>',
  noVibration:'<rect x="7" y="5" width="10" height="14" rx="2"/><path d="M3 3l18 18"/>',
  tilt:'<rect x="7" y="3" width="10" height="18" rx="2" transform="rotate(22 12 12)"/><path d="M4 8a9 9 0 0 1 3-4m13 11a9 9 0 0 1-3 4"/>',
  reset:'<path d="M4 11a8 8 0 1 1 2.2 6M4 11V5m0 6h6"/>',
  random:'<path d="M3 6h3c5 0 6 12 11 12h4m-4-4 4 4-4 4M3 18h3c1.8 0 3.2-1.8 4.3-4.2m3.4-4C15 7 16 6 18 6h3m-4-4 4 4-4 4"/>'
};
const svg = name => '<svg aria-hidden="true" viewBox="0 0 24 24">'+ICONS[name]+'</svg>';
const markup = () => `
<div class="sq-shell">
  <header class="sq-header">
    <div class="sq-brand"><span class="sq-wordmark">momi<span class="sq-dot">.</span></span><span class="sq-tag">DIGITAL SQUISHY</span></div>
    <div class="sq-controls">
      <button class="sq-iconbtn sq-sound" type="button" aria-pressed="true" aria-label="効果音をオフにする" title="効果音">${svg('sound')}</button>
      <button class="sq-iconbtn sq-vibrate" type="button" aria-pressed="true" aria-label="振動をオフにする" title="振動">${svg('vibration')}</button>
    </div>
  </header>
  <div class="sq-playfield">
    <div class="sq-oval"></div>
    <canvas class="sq-canvas" role="img" aria-label="スクイーズを指で押したり引っぱったりできます" tabindex="0"></canvas>
    <canvas class="sq-particles" aria-hidden="true"></canvas><canvas class="sq-secret-art" aria-hidden="true"></canvas><div class="sq-secret-toast" hidden role="status"><span class="sq-secret-kicker">SECRET!</span><strong class="sq-secret-name"></strong></div>
    <div class="sq-start" role="status">読み込み中…</div>
    <div class="sq-copy">触って、押して、引っぱって。</div>
  </div>
  <div class="sq-detail">
    <div class="sq-detail-text"><h2 class="sq-title"></h2><div class="sq-material"></div></div>
    <div class="sq-detail-actions"><button class="sq-action sq-reset-all" type="button" title="リセット" aria-label="スクイーズをリセット">${svg('reset')}</button><button class="sq-random" type="button">${svg('random')}<span>ランダム</span></button></div>
  </div>
  <div class="sq-extra sq-tilt-panel" hidden>
    <div class="sq-extra-line"><button class="sq-action sq-tilt" type="button" aria-pressed="false">${svg('tilt')}<span>傾き操作を有効にする</span></button>
      <button class="sq-action sq-recenter" type="button" hidden aria-label="傾きをリセット">${svg('reset')}<span>基準をリセット</span></button></div>
    <div class="sq-tilt-status" aria-live="polite">スマホを傾けると、ゼリーがぷるぷる動きます。</div>
  </div>
  <div class="sq-extra sq-wax-panel" hidden>
    <div class="sq-extra-line"><div class="sq-wax-info"><span class="sq-wax-text">表面のワックス</span><span class="sq-wax-percent">100%</span></div>
      <button class="sq-action sq-wax-reset" type="button">${svg('reset')}<span>新しい表面</span></button></div>
    <div class="sq-meter" role="progressbar" aria-label="残っているワックス" aria-valuemin="0" aria-valuemax="100" aria-valuenow="100"><div class="sq-meter-fill"></div></div>
  </div>
  <div class="sq-picks" role="group" aria-label="スクイーズを選ぶ">
    ${PRESETS.map(p=>`<button class="sq-pick" data-id="${p.id}" type="button" aria-label="${p.name}を選ぶ" aria-pressed="false"><span style="--thumb:${p.color}" class="sq-pick-img"><img alt="" src="${ASSET(p.id)}" draggable="false"></span><span>${p.short}</span></button>`).join('')}
  </div>
  <div class="sq-gesture" aria-live="off">タップ・長押し・つまむ・ひねる</div>
  <div class="sq-options"><label>音量 <input class="sq-volume" aria-label="効果音の音量" type="range" min="0" max="100" value="75"></label><label><input class="sq-secrets-enabled" type="checkbox" checked> 特殊演出</label></div>
  <button class="sq-collection sq-action" type="button" aria-expanded="false">シークレットコレクション <span class="sq-secret-count">0 / ${PRESETS.length}</span></button>
  <div class="sq-secret-panel" hidden><div class="sq-secret-list"></div><button class="sq-action sq-secret-clear" type="button">発見記録をリセット</button></div>
  <div class="sq-foot"><span>タップ</span><span>長押し</span><span>ドラッグ</span><span>複数の指</span></div>
  <div class="sq-sr sq-status" aria-live="polite"></div>
</div>`;

export { svg, markup };
