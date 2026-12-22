// 席の写真（三分割の画像）と、SNSへの共有。
import { MAGAZINE, HASHTAG, SITE_URL } from './config.js';
import { drawTitle } from './title.js';

const min = '"Shippori Mincho B1", "Hiragino Mincho ProN", serif', gothic = '"Zen Kaku Gothic New", "Hiragino Sans", sans-serif';

// 画像の形。上から、誌名・机の写真・店の外観の三分割。top/bottom は机の写真の上端と下端（横幅を100とした長さ）
const third = (h) => ({ w: 1080, h, top: (h / 1080) * 100 / 3, bottom: (h / 1080) * 200 / 3 });
export const FORMATS = { story: { name: 'ストーリー', ...third(1920), size: 20.5 }, post: { name: '投稿', ...third(1350), size: 15.5, up: 1.8 } };
// 店の外の天気。写真は assets/sky/ にある
export const SKIES = [['sun', '晴れ'], ['dusk', '夕焼け'], ['cloud', 'くもり'], ['rain', '雨'], ['snow', '雪']];

// photo がないときは、机の部分を透明に抜く（撮る前の枠として使う）。front は店の外観の写真
export function drawPhotoCover(g, f, { it, photo, front, date, line, sub, stamp }) {
  const F = FORMATS[f], [bg, ink] = it.c, u = F.w / 100, H = F.h / u, h = F.bottom - F.top, mid = F.top / 2 - (F.up ?? 0);
  g.save(); g.clearRect(0, 0, F.w, F.h); g.scale(u, u);
  g.fillStyle = bg; g.fillRect(0, 0, 100, F.top); g.fillRect(0, F.bottom, 100, H - F.bottom);
  if (photo) g.drawImage(photo, 0, F.top, 100, h);
  if (front) { const k = Math.min(front.width / 100, front.height / h), w = 100 * k, t = h * k; g.drawImage(front, (front.width - w) / 2, (front.height - t) * 0.88, w, t, 0, F.bottom, 100, H - F.bottom); } // 形に合わせて、上下を切る
  stamp?.(g, 0, F.top, 100, h);
  g.fillStyle = ink; g.textBaseline = 'alphabetic';
  // 誌名。昔の雑誌の題字ふうに、左右いっぱいに並べる
  drawTitle(g, MAGAZINE.name, 50, mid + F.size * 0.37, F.size, Math.min((87 - F.size) / Math.max(1, MAGAZINE.name.length - 1), F.size * 1.1), { color: ink, under: it.c[2], u });
  const top = mid - F.size * 0.86, low = mid + F.size * 0.9; // 誌名の上下に、小さく号と日付、ことば
  g.textAlign = 'left'; g.font = `700 3.6px ${gothic}`; g.fillText(`${it.h}時号`, 5.5, top); g.textAlign = 'right'; g.fillText(date, 94.5, top);
  g.textAlign = 'center'; g.font = `800 4.6px ${min}`; g.fillText(line, 50, low, 89); g.font = `700 2.7px ${gothic}`; g.fillText(sub, 50, low + (F.up ? 4.4 : 5.2), 89);
  g.restore();
}

// 公開後のURL。自分のPCで試しているあいだは、共有する文にURLを入れない
export const siteUrl = (path = '') => {
  if (SITE_URL) return new URL(path, SITE_URL.endsWith('/') ? SITE_URL : SITE_URL + '/').href;
  return /^(localhost|127\.|\[)/.test(location.hostname) ? '' : new URL(path, location.href).href;
};
export const postToX = (text, url) => open(`https://x.com/intent/post?${new URLSearchParams({ text: `${text}\n#${HASHTAG}`, ...(url ? { url } : {}) })}`, '_blank', 'noopener');
