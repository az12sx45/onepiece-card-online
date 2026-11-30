const CJK = /[\u3400-\u9fff\uf900-\ufaff]/;
const FONT = '"PingFang TC","Microsoft JhengHei","Noto Sans TC",sans-serif';

export function createDisplayAdapter({ locale, display = {}, expectedKeys, onMissing = () => {} }) {
  if (Object.keys(locale).length !== expectedKeys) throw new Error('繁體中文資料不完整');
  const cache = new Map();
  const measuring = document.createElement('canvas').getContext('2d');
  const aliases = new Map();
  for (const [english, chinese] of Object.entries(display)) {
    aliases.set(english, chinese);
    aliases.set(english.toUpperCase(), chinese);
  }
  const localize = raw => {
    const text = String(raw);
    if (aliases.has(text)) return aliases.get(text);
    const arrows = text.match(/^← (.+) →$/);
    if (arrows && aliases.has(arrows[1])) return `← ${aliases.get(arrows[1])} →`;
    const versus = text.match(/^(.+) VS (.+)$/);
    if (versus && aliases.has(versus[1]) && aliases.has(versus[2])) return `${aliases.get(versus[1])} 對 ${aliases.get(versus[2])}`;
    const player = text.match(/^J([12])( · VOUS)?$/);
    if (player) return `玩家${player[1]}${player[2] ? '・你' : ''}`;
    return text;
  };
  function measure(text, scale = 1) {
    measuring.font = `700 ${8 * scale}px ${FONT}`;
    return Math.ceil(measuring.measureText(text).width);
  }
  function texture(text, style) {
    const scale = Math.max(0.5, Number(style.scale ?? 1));
    const key = JSON.stringify([text, scale, style.color, style.outline, style.shadow, style.gradient]);
    if (cache.has(key)) { const value = cache.get(key); cache.delete(key); cache.set(key, value); return value; }
    const pad = Math.ceil(3 * scale);
    const width = measure(text, scale);
    const canvas = document.createElement('canvas');
    canvas.width = width + pad * 2 + 1;
    canvas.height = Math.ceil(12 * scale + pad * 2);
    const ctx = canvas.getContext('2d');
    ctx.font = `700 ${8 * scale}px ${FONT}`;
    ctx.textBaseline = 'top';
    ctx.lineJoin = 'round';
    if (style.shadow) { ctx.fillStyle = style.shadow; ctx.fillText(text, pad + scale, pad + scale); }
    if (style.outline) { ctx.strokeStyle = style.outline; ctx.lineWidth = 2 * scale; ctx.strokeText(text, pad, pad); }
    if (style.gradient && typeof style.gradient === 'string') {
      const gradient = ctx.createLinearGradient(0, pad, 0, pad + 8 * scale);
      gradient.addColorStop(0, style.color ?? '#fff'); gradient.addColorStop(1, style.gradient); ctx.fillStyle = gradient;
    } else ctx.fillStyle = style.color ?? '#fff';
    ctx.fillText(text, pad, pad);
    const value = { canvas, width, pad };
    cache.set(key, value);
    if (cache.size > 600) cache.delete(cache.keys().next().value);
    return value;
  }
  return {
    translate(key, args, original) {
      let text = locale[key];
      if (typeof text !== 'string') { onMissing(key); text = original(key, args); }
      if (args) text = text.replace(/\{(\w+)\}/g, (token, name) => Object.hasOwn(args, name) ? String(args[name]) : token);
      return text;
    },
    render(original, ctx, raw, x, y, style = {}) {
      if (!raw) return;
      const text = localize(raw);
      if (!CJK.test(text)) return original(ctx, text, x, y, style);
      const value = texture(text, style);
      const left = style.align === 'center' ? x - value.width / 2 : style.align === 'right' ? x - value.width : x;
      ctx.drawImage(value.canvas, Math.round(left - value.pad), Math.round(y - value.pad));
    },
    width(original, raw, scale = 1, tight = false) {
      const text = localize(raw);
      return CJK.test(text) ? measure(text, scale) : original(text, scale, tight);
    },
    wrap(original, raw, maxWidth, scale = 1) {
      const text = localize(raw);
      if (!CJK.test(text)) return original(text, maxWidth, scale);
      const lines = [];
      for (const paragraph of text.split('\n')) {
        let line = '';
        for (const character of paragraph) {
          if (line && measure(line + character, scale) > maxWidth) {
            lines.push(line.trimEnd()); line = character.trimStart();
          } else line += character;
        }
        lines.push(line.trimEnd());
      }
      return lines;
    },
    localize,
    clear() { cache.clear(); },
  };
}
