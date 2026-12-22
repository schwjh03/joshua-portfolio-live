// Shared by the browser tools and their Node tests.
export function paletteColors(random = Math.random) {
  const hue = random() * 360;
  const turn = (random() < .5 ? -1 : 1) * (22 + random() * 28);
  return [32, 52, 68, 81, 71].map((light, i) => {
    const h = (hue + i * turn + 360) % 360;
    const l = light / 100, a = (.58 + random() * .32) * Math.min(l, 1 - l);
    // HSL to hex, with a three-channel phase shift.
    return '#' + [0, 8, 4].map(offset => {
      const k = (offset + h / 30) % 12;
      const value = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
      return Math.round(value * 255).toString(16).padStart(2, '0');
    }).join('').toUpperCase();
  });
}

export function paletteCSS(colors) {
  return ':root {\n' + colors.map((color,i) => '  --color-' + (i+1) + ': ' + color + ';').join('\n') + '\n}';
}

export function convertInteger(input, base) {
  const value = input.trim();
  if (!value) return null;
  const formats = {
    2: [/^[01]+$/, '0b'], 8: [/^[0-7]+$/, '0o'],
    10: [/^\d+$/, ''], 16: [/^[0-9a-f]+$/i, '0x']
  };
  const [valid, prefix] = formats[base];
  let digits = value.replace(/^[+-]/, '');
  if (prefix && digits.toLowerCase().startsWith(prefix)) digits = digits.slice(2);
  if (!valid.test(digits) || digits.length > 512) throw Error('Enter up to 512 digits valid in base ' + base + '.');
  return BigInt(prefix + digits) * (value.startsWith('-') ? -1n : 1n);
}

export function formatJSON(text, indent) {
  if (text.length > 500000) throw Error('Use JSON under 500,000 characters.');
  JSON.parse(text);
  // Change only whitespace. Serializing the parsed value would round large
  // integers, drop duplicate keys, or reorder numeric property names.
  const tokens = text.match(/"(?:[^"\\]|\\.)*"|[{}[\],:]|[^\s{}[\],:"]+/g);
  const parts = [];
  let depth = 0, length = 0, previous = '';
  for (const token of tokens) {
    let leading = '';
    if (indent) {
      const empty = (previous === '[' && token === ']') || (previous === '{' && token === '}');
      const closing = token === ']' || token === '}';
      if (closing) depth--;
      if (!empty && (closing || [',','[','{'].includes(previous))) {
        leading = '\n' + indent.repeat(depth);
      } else if (previous === ':') {
        leading = ' ';
      }
      if (token === '[' || token === '{') depth++;
    }
    length += leading.length + token.length;
    if (length > 2000000) throw Error('Formatted JSON is too large. Try minifying it.');
    parts.push(leading, token);
    previous = token;
  }
  return parts.join('');
}

export function cleanText(text, mode, trim, unique) {
  let lines = text.split(/\r\n?|\n/);
  if (trim) lines = lines.map(line => line.trim().replace(/\s+/g, ' ')).filter(Boolean);
  if (unique) lines = [...new Set(lines)];
  if (mode === 'sort') lines.sort((a, b) => a.localeCompare(b, 'en', {numeric: true}));
  const value = lines.join('\n');
  switch (mode) {
    case 'upper': return value.toUpperCase();
    case 'lower': return value.toLowerCase();
    case 'title': return value.toLowerCase().replace(/(^|[\s-])\p{L}/gu, s => s.toUpperCase());
    case 'slug': return value.trim().toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, '-').replace(/^-|-$/g, '');
    default: return value;
  }
}

export function checkSize(width, height) {
  if (![width,height].every(n => Number.isInteger(n) && n >= 1 && n <= 8192)) {
    throw Error('Width and height must be whole numbers from 1 to 8,192.');
  }
  if (width * height > 16000000) throw Error('Reduce the output to 16 megapixels or less.');
}
