// 席の写真（表紙ふうの画像）と、SNSへの共有。
import { MAGAZINE, HASHTAG, SITE_URL } from './config.js';

const num = '"Dela Gothic One", "Hiragino Kaku Gothic StdN", sans-serif', min = '"Shippori Mincho B1", "Hiragino Mincho ProN", serif', gothic = '"Zen Kaku Gothic New", "Hiragino Sans", sans-serif';

// 画像の形。top/bottom は写真の上端と下端（横幅を100とした長さ）
export const FORMATS = {
  story: { name: 'ストーリー', w: 1080, h: 1920, top: 53, bottom: 141, hour: [36, 47] },
  post: { name: '投稿', w: 1080, h: 1350, top: 29, bottom: 101, hour: [27, 25] },
};

// photo がないときは、写真の部分を透明に抜く（撮る前の枠として使う）
export function drawPhotoCover(g, f, { it, photo, date, line, sub, stamp }) {
  const F = FORMATS[f], [bg, ink] = it.c, u = F.w / 100, H = F.h / u;
  g.save(); g.clearRect(0, 0, F.w, F.h); g.scale(u, u);
  g.fillStyle = bg; g.fillRect(0, 0, 100, F.top); g.fillRect(0, F.bottom, 100, H - F.bottom);
  if (photo) g.drawImage(photo, 0, F.top, 100, F.bottom - F.top);
  stamp?.(g, 0, F.top, 100, F.bottom - F.top);
  g.fillStyle = ink; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  const [size, y] = F.hour; g.font = `400 ${size}px ${num}`; const w = g.measureText(it.h).width; g.fillText(it.h, 5, y); g.font = `400 ${size / 3}px ${num}`; g.fillText('時号', 7 + w, y);
  g.textAlign = 'right'; g.font = `700 4px ${gothic}`; g.fillText(date, 94.5, y - size * 0.62); if (MAGAZINE.name) g.fillText(MAGAZINE.name, 94.5, y - size * 0.62 + 5.6);
  // ことば。長いときは読点で2行に分ける
  g.textAlign = 'left'; const big = f === 'story' ? 9.4 : 8.2; g.font = `800 ${big}px ${min}`;
  const cut = line.indexOf('、') + 1, rows = f === 'story' && cut > 1 && cut < line.length && g.measureText(line).width > 74 ? [line.slice(0, cut), line.slice(cut)] : [line];
  const y0 = F.bottom + big * 1.3; rows.forEach((r, i) => g.fillText(r, 5.5, y0 + i * big * 1.25, 89));
  const y1 = f === 'story' ? F.bottom + 32 : H - 5; g.font = `700 3.5px ${gothic}`; g.fillText(sub, 5.5, y1, 50);
  g.textAlign = 'right'; g.fillText('#' + HASHTAG, 94.5, y1, 40);
  g.restore();
}

// 公開後のURL。自分のPCで試しているあいだは、共有する文にURLを入れない
export const siteUrl = (path = '') => {
  if (SITE_URL) return new URL(path, SITE_URL.endsWith('/') ? SITE_URL : SITE_URL + '/').href;
  return /^(localhost|127\.|\[)/.test(location.hostname) ? '' : new URL(path, location.href).href;
};
export const postToX = (text, url) => open(`https://x.com/intent/post?${new URLSearchParams({ text: `${text}\n#${HASHTAG}`, ...(url ? { url } : {}) })}`, '_blank', 'noopener');
