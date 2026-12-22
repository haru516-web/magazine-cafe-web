// スマホとタブレットには、画像を小さくした素材を配る（iPhoneはメモリを使いすぎるとページごと落ちる）。
const q = new URLSearchParams(location.search).get('lite');
export const LITE = q ? q === '1' : innerWidth < 860 || matchMedia('(hover: none) and (pointer: coarse)').matches;
export const asset = (n) => `./assets/${LITE ? 'lite/' : ''}${n}`;
