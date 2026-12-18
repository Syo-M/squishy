const BASE = new URL('../', import.meta.url);
const CSS_URL = new URL('squishy.css', BASE).href;
const ASSET = name => new URL('assets/images/' + name + '.webp', BASE).href;
const MASK_ASSET = name => new URL('assets/masks/' + name + '.png', BASE).href;

export { BASE, CSS_URL, ASSET, MASK_ASSET };
