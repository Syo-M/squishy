import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const SEO_START = '<!-- MOMI:SEO:START -->';
const SEO_END = '<!-- MOMI:SEO:END -->';
const VERSION = '0.5.1';
const IMAGE_ALT = '指でむにっと押され、少し変形したピンクのウーパールーパーのスクイーズ';
const escape = value => String(value).replace(/[&<>"']/g, x => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const jsonScript = value => JSON.stringify(value, null, 2).replace(/</g,'\\u003c');
const meta = (key, name, value) => `<meta ${key}="${escape(name)}" content="${escape(value)}">`;
const link = (rel, href, extra = '') => `<link rel="${rel}" href="${escape(href)}"${extra ? ' '+extra : ''}>`;

function url(value, label, directory = false) {
  if (!value) return null;
  let parsed;
  try { parsed = new URL(value); } catch { throw new Error(label + ' に絶対URLを入力してください'); }
  if (parsed.protocol !== 'https:' || parsed.username || parsed.password || parsed.search || parsed.hash) {
    throw new Error(label + ' は HTTPS の公開URL（クエリ・フラグメントなし）にしてください');
  }
  if (directory && !parsed.pathname.endsWith('/')) throw new Error(label + ' は末尾を / にしてください');
  return parsed;
}

export function makeSeo(config) {
  for (const key of ['siteName','pageTitle','description']) {
    if (typeof config[key] !== 'string' || !config[key].trim()) throw new Error(key+' が必要です');
  }
  const publicUrl = url(config.publicUrl, 'publicUrl');
  const configuredBase = url(config.assetBaseUrl, 'assetBaseUrl', true);
  if (!publicUrl && configuredBase) throw new Error('publicUrl を先に設定してください');
  const base = configuredBase ?? (publicUrl ? new URL('.', publicUrl) : null);
  const asset = p => base ? new URL('seo/'+p, base).href : './seo/'+p;
  const ogp = asset('ogp.jpg');
  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: 'momi.',
    description: config.description,
    applicationCategory: 'EntertainmentApplication',
    operatingSystem: 'iOS, Android, macOS, Windows',
    browserRequirements: 'JavaScript対応のウェブブラウザ',
    inLanguage: 'ja',
    softwareVersion: VERSION,
    ...(publicUrl ? {url: publicUrl.href, image: ogp} : {})
  };
  const pageTags = [
    `<title>${escape(config.pageTitle)}</title>`,
    meta('name','description',config.description),
    meta('name','robots',publicUrl ? 'index,follow,max-image-preview:large' : 'noindex,follow'),
    ...(publicUrl ? [link('canonical',publicUrl.href)] : ['<!-- 公開URLの設定後に canonical / og:url / og:image / twitter:image を生成 -->']),
    meta('property','og:type','website'),
    meta('property','og:locale','ja_JP'),
    meta('property','og:site_name',config.siteName),
    meta('property','og:title',config.pageTitle),
    meta('property','og:description',config.description),
    ...(publicUrl ? [
      meta('property','og:url',publicUrl.href),
      meta('property','og:image',ogp),
      meta('property','og:image:secure_url',ogp),
      meta('property','og:image:type','image/jpeg'),
      meta('property','og:image:width','1200'),
      meta('property','og:image:height','630'),
      meta('property','og:image:alt',IMAGE_ALT)
    ] : []),
    meta('name','twitter:card','summary_large_image'),
    meta('name','twitter:title',config.pageTitle),
    meta('name','twitter:description',config.description),
    ...(publicUrl ? [meta('name','twitter:image',ogp),meta('name','twitter:image:alt',IMAGE_ALT)] : []),
    '<script type="application/ld+json">\n'+jsonScript(structuredData)+'\n</script>'
  ];
  const iconTags = [
    link('icon',asset('icons/favicon.ico'),'sizes="any"'),
    link('icon',asset('icons/favicon-32.png'),'type="image/png" sizes="32x32"'),
    link('icon',asset('icons/favicon-96.png'),'type="image/png" sizes="96x96"'),
    link('apple-touch-icon',asset('icons/apple-touch-icon.png'),'sizes="180x180"'),
    link('manifest',asset('site.webmanifest'))
  ];
  const manifest = {
    name:'momi. — デジタルスクイーズ',
    short_name:'momi.',
    description:config.description,
    lang:'ja',
    start_url:publicUrl ? publicUrl.href : '../index.html',
    display:'standalone',
    background_color:'#f3efe9',
    theme_color:'#f6f3ee',
    icons:[
      {src:'icons/icon-192.png',sizes:'192x192',type:'image/png',purpose:'any'},
      {src:'icons/icon-512.png',sizes:'512x512',type:'image/png',purpose:'any'},
      {src:'icons/icon-maskable-512.png',sizes:'512x512',type:'image/png',purpose:'maskable'}
    ]
  };
  const robots = publicUrl
    ? `# 独立したサイトで使用。既存サイトでは既存の robots.txt に統合してください。\nUser-agent: *\nAllow: /\nSitemap: ${new URL('/sitemap.xml',publicUrl).href}\n`
    : '# 公開URL未設定。公開前に site.config.json の publicUrl を設定し再生成してください。\n# このファイルをそのまま公開しないでください。\n';
  const sitemap = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+(publicUrl ? `  <url><loc>${escape(publicUrl.href)}</loc></url>\n` : '  <!-- 公開URL設定後に追加されます -->\n')+'</urlset>\n';
  const head = [...pageTags, ...iconTags].join('\n  ');
  const snippet = (publicUrl
    ? '<!-- 既存ページの同種タグを置き換え、重複を避けてください。 -->'
    : '<!-- 公開URL未設定・このスニペットは貼り付け厳禁（noindex）。設定後に再生成してください。 -->')+'\n'+pageTags.join('\n')+'\n\n<!-- ウーパーのアイコン：ホストサイト全体のアイコンを変更してよい場合のみ使用 -->\n'+iconTags.join('\n')+'\n';
  return {head,snippet,structuredData,manifest,robots,sitemap,configured:Boolean(publicUrl)};
}

function run() {
  const config = JSON.parse(fs.readFileSync(path.join(root,'seo/site.config.json'),'utf8'));
  const result = makeSeo(config);
  const indexPath = path.join(root,'index.html');
  const html = fs.readFileSync(indexPath,'utf8');
  if (html.split(SEO_START).length !== 2 || html.split(SEO_END).length !== 2 || html.indexOf(SEO_START) > html.indexOf(SEO_END)) throw new Error('SEOマーカーを確認してください');
  fs.writeFileSync(indexPath,html.slice(0,html.indexOf(SEO_START)+SEO_START.length)+'\n  '+result.head+'\n  '+html.slice(html.indexOf(SEO_END)));
  const files = {'head-snippet.html':result.snippet,'structured-data.json':JSON.stringify(result.structuredData,null,2)+'\n','site.webmanifest':JSON.stringify(result.manifest,null,2)+'\n','robots.txt.example':result.robots,'sitemap.xml.example':result.sitemap};
  for (const [name, value] of Object.entries(files)) fs.writeFileSync(path.join(root,'seo',name),value);
  console.log(result.configured ? 'SEO生成完了：公開用メタデータを設定しました。' : 'SEO生成完了：公開URL未設定のため noindex（プレビュー用）。');
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) run();
