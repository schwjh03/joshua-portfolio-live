import { paletteColors, paletteCSS, convertInteger, formatJSON, cleanText, checkSize } from './utility-core.js';

const find = (selector, root = document) => root.querySelector(selector);
const all = (selector, root = document) => [...root.querySelectorAll(selector)];
const panels = all('[data-tool]');
const links = all('.u-side nav a');

function showTool() {
  const active = links.find(link => link.hash === location.hash) || links[0];
  for (const link of links) {
    if (link === active) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }
  for (const panel of panels) panel.hidden = '#' + panel.dataset.tool !== active.hash;
}
window.addEventListener('hashchange', showTool);
showTool();

let noticeTimer;
function notify(text) {
  const feedback = find('#feedback');
  feedback.textContent = text;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => { feedback.textContent = ''; }, 2200);
}

async function copy(text) {
  if (!text) return;
  try {
    await navigator.clipboard.writeText(text);
    notify('Copied to clipboard');
  } catch {
    const dialog = find('#copy-manually');
    const area = find('textarea', dialog);
    area.value = text;
    dialog.showModal();
    area.select();
  }
}

function download(blob, filename) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}

function saveCanvas(canvas, type, name, quality) {
  canvas.toBlob(blob => {
    if (!blob || blob.type !== type) {
      notify('Cannot export this format. Try PNG or a smaller image.');
      return;
    }
    download(blob, name + '.' + type.split('/')[1]);
  }, type, quality);
}

const presets = {
  'Twilight': ['#5642AC', '#9980F7', '#F19BC6', '#FFBF94', '#77E0CE'],
  'Light Lab': ['#112544', '#1872CE', '#4BD5E6', '#F3E26A', '#F06379'],
  'Whiskerfall': ['#214539', '#70A673', '#F0D996', '#EA9B63', '#B85150'],
  'Neon Ante': ['#34194E', '#8D36CC', '#FF4999', '#31EACC', '#FDE881'],
  'Moonwood': ['#19254F', '#34578D', '#599DAD', '#ADE9CE', '#DBE1FF']
};
const preset = find('#preset');
const swatches = all('.swatch');
const history = [];
let colors = presets.Twilight.slice();
for (const name in presets) preset.add(new Option(name, name));

function renderPalette() {
  swatches.forEach((tile, i) => {
    const hex = colors[i];
    find('input', tile).value = hex;
    find('.color-tile', tile).style.backgroundColor = hex;
    const button = find('.hex', tile);
    find('span', button).textContent = hex;
    button.setAttribute('aria-label', 'Copy ' + hex);
    button.title = 'Copy ' + hex;
  });
  preset.value = Object.keys(presets).find(key => presets[key].every((c,i) => c === colors[i])) || '';
  find('#undo').disabled = !history.length;
}

function remember() {
  history.push(colors.slice());
  if (history.length > 40) history.shift();
}

swatches.forEach((tile, i) => {
  const pin = find('.pin', tile);
  const picker = find('input', tile);
  pin.onclick = () => {
    const locked = pin.getAttribute('aria-pressed') !== 'true';
    pin.setAttribute('aria-pressed', String(locked));
    pin.title = (locked ? 'Unlock' : 'Lock') + ' color ' + (i + 1);
    find('#shuffle').disabled = all('.pin[aria-pressed="true"]').length === colors.length;
  };
  let editing = false;
  picker.oninput = () => {
    if (!editing) remember();
    editing = true;
    colors[i] = picker.value.toUpperCase();
    renderPalette();
  };
  picker.onchange = picker.onblur = () => { editing = false; };
  find('.hex', tile).onclick = () => copy(colors[i]);
});
preset.onchange = () => {
  remember();
  colors = presets[preset.value].slice();
  renderPalette();
};
find('#shuffle').onclick = () => {
  remember();
  const next = paletteColors();
  colors = colors.map((color,i) => find('.pin', swatches[i]).getAttribute('aria-pressed') === 'true' ? color : next[i]);
  renderPalette();
};
find('#undo').onclick = () => {
  colors = history.pop();
  renderPalette();
};
find('#save-palette').onclick = () => {
  const canvas = document.createElement('canvas');
  canvas.width = 1500;
  canvas.height = 800;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#10101b';
  ctx.fillRect(0,0,1500,800);
  ctx.textAlign = 'center';
  ctx.font = 'bold 38px monospace';
  colors.forEach((color,i) => {
    ctx.fillStyle = color;
    ctx.fillRect(300*i,0,300,690);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(color,300*i+150,757);
  });
  saveCanvas(canvas,'image/png','palette');
};
renderPalette();

const angle = find('#angle');
const stops = all('.stop');
let stopColors = [colors[0], colors[2], colors[3]];
function paintGradient() {
  const gradient = 'linear-gradient(' + angle.value + 'deg, ' + stopColors.join(', ') + ')';
  find('output[for="angle"]').textContent = angle.value + '°';
  find('#gradient-preview').style.background = gradient;
  find('#gradient-css').textContent = 'background: ' + gradient + ';';
}
function resetStops() {
  stops.forEach((stop,i) => {
    stop.hidden = i >= stopColors.length;
    if (stop.hidden) return;
    for (const field of all('input', stop)) field.value = stopColors[i];
    find('button', stop).disabled = stopColors.length === 2;
  });
  find('#add-stop').disabled = stopColors.length === stops.length;
  paintGradient();
}
stops.forEach((stop,i) => {
  const [picker, hex] = all('input', stop);
  picker.oninput = () => {
    stopColors[i] = hex.value = picker.value.toUpperCase();
    paintGradient();
  };
  hex.oninput = () => {
    if (!/^#?[0-9a-f]{6}$/i.test(hex.value)) return;
    picker.value = stopColors[i] = '#' + hex.value.replace('#','').toUpperCase();
    paintGradient();
  };
  hex.onblur = () => {
    if (!/^#?[0-9a-f]{6}$/i.test(hex.value)) notify('Use a six-digit hex color');
    hex.value = stopColors[i];
  };
  find('button', stop).onclick = () => {
    stopColors.splice(i,1);
    resetStops();
  };
});
find('#use-palette').onclick = () => { stopColors = colors.slice(); resetStops(); };
find('#add-stop').onclick = () => { stopColors.push(colors[stopColors.length]); resetStops(); };
angle.oninput = paintGradient;
resetStops();

for (const button of all('[data-copy]')) {
  button.onclick = () => {
    const key = button.dataset.copy;
    if (key === 'palette-css') return copy(paletteCSS(colors));
    const result = document.getElementById(key);
    copy(result.value ?? result.textContent);
  };
}

function status(panel, text, error = false) {
  const note = find('.u-note', panel);
  note.classList.toggle('error', error);
  note.textContent = text;
}

for (const id of ['json','text']) {
  const panel = find('[data-tool="' + id + '"]');
  const input = find('#' + id + '-in');
  const output = find('#' + id + '-out');
  const json = id === 'json';
  function update() {
    output.value = '';
    status(panel, '');
    input.removeAttribute('aria-invalid');
    try {
      if (json && input.value.trim()) {
        const indent = find('#indent').value;
        output.value = formatJSON(input.value, indent === 'tab' ? '\t' : ' '.repeat(Number(indent)));
        status(panel, 'Valid JSON');
      } else if (!json) {
        output.value = cleanText(input.value, find('#mode').value, find('#trim').checked, find('#unique').checked);
        const result = output.value;
        const words = result.match(/\S+/g)?.length || 0;
        const lines = result ? result.split('\n').length : 0;
        status(panel, words + ' words · ' + [...result].length + ' characters · ' + lines + ' lines');
      }
    } catch (err) {
      input.setAttribute('aria-invalid', 'true');
      status(panel, err.message, true);
    }
    for (const button of all('[data-save], [data-copy]', panel)) button.disabled = !output.value;
  }
  panel.addEventListener('input', update);
  find('[data-sample]', panel).onclick = () => {
    input.value = json ? '{"scene":"Moonwood","level":7,"party":["Pip","Tamsin"],"saved":true}' :
      '  moonwood   trail\nLantern Grove\n\n  moonwood   trail\nGlass Observatory';
    update();
  };
  find('[data-clear]', panel).onclick = () => { input.value = ''; update(); input.focus(); };
  find('[data-save]', panel).onclick = () => {
    download(new Blob([output.value], {type: json ? 'application/json' : 'text/plain;charset=utf-8'}), json ? 'formatted.json' : 'cleaned.txt');
  };
  update();
}

const bases = all('[data-base]');
const numberPanel = find('[data-tool="base"]');
function convert(source) {
  let value = null;
  status(numberPanel,'');
  bases.forEach(field => field.removeAttribute('aria-invalid'));
  try {
    value = convertInteger(source.value, source.dataset.base);
  } catch (err) {
    source.setAttribute('aria-invalid','true');
    status(numberPanel,err.message,true);
  }
  for (const field of bases) {
    if (field !== source) field.value = value === null ? '' : value.toString(Number(field.dataset.base)).toUpperCase();
    find('button',field.parentElement).disabled = value === null;
  }
}
bases.forEach(field => { field.oninput = () => convert(field); });
find('[data-clear]',numberPanel).onclick = () => {
  bases[0].value = '';
  convert(bases[0]);
  bases[0].focus();
};
convert(bases[0]);

const imagePanel = find('[data-tool="image"]');
const drop = find('#drop');
const fileInput = find('#photo');
const preview = find('#preview');
const width = find('#width'), height = find('#height');
const keep = find('#proportional');
const format = find('#format'), quality = find('#quality');
const save = find('#save-image');
let filename, requestId = 0;

function validateSize() {
  try {
    checkSize(width.valueAsNumber, height.valueAsNumber);
    if (format.value !== 'PNG' && (!quality.value || !quality.validity.valid)) throw Error('Enter a quality from 1 to 100.');
    save.disabled = false;
    status(imagePanel, format.value === 'JPEG' ? 'Transparent areas will be white in JPEG.' : '');
  } catch (err) {
    save.disabled = true;
    status(imagePanel,err.message,true);
  }
}
function resize(source) {
  if (keep.checked && source.valueAsNumber > 0) {
    const ratio = preview.naturalWidth / preview.naturalHeight;
    if (source === width) height.value = Math.max(1, Math.round(width.valueAsNumber / ratio));
    else width.value = Math.max(1, Math.round(height.valueAsNumber * ratio));
  }
  validateSize();
}
width.oninput = () => resize(width);
height.oninput = () => resize(height);
keep.onchange = () => resize(width);
quality.oninput = validateSize;
format.onchange = () => {
  find('#quality-label').hidden = format.value === 'PNG';
  validateSize();
};

async function openImage(file) {
  const request = ++requestId;
  status(imagePanel, 'Reading image…');
  find('#resize-options').hidden = true;
  find('#empty-image').hidden = false;
  find('#original').textContent = '';
  preview.hidden = true;
  if (preview.src.startsWith('blob:')) URL.revokeObjectURL(preview.src);
  preview.removeAttribute('src');
  if (file && (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > 20000000)) {
    status(imagePanel, 'Choose a PNG, JPEG or WebP file up to 20 MB.', true);
    return;
  }
  filename = file ? file.name.replace(/\.[^.]+$/,'') : 'light-lab';
  preview.src = file ? URL.createObjectURL(file) : '../assets/light-lab.png';
  try {
    await preview.decode();
  } catch {
    if (request === requestId) status(imagePanel,'This image could not be opened. Try another file.',true);
    return;
  }
  if (request !== requestId) return;
  const w = preview.naturalWidth, h = preview.naturalHeight;
  find('#original').textContent = filename + ' · ' + w + ' × ' + h + ' px';
  find('#empty-image').hidden = true;
  preview.hidden = find('#resize-options').hidden = false;
  const scale = Math.min(1, 8192/w, 8192/h, Math.sqrt(16000000/(w*h)));
  width.value = Math.max(1,Math.floor(w * scale));
  height.value = Math.max(1,Math.floor(h * scale));
  validateSize();
}
find('#choose').onclick = () => fileInput.click();
fileInput.onchange = () => {
  if (fileInput.files.length) openImage(fileInput.files[0]);
  fileInput.value = '';
};
find('#example-image').onclick = () => openImage();
drop.ondragover = event => { event.preventDefault(); drop.classList.add('dragging'); };
drop.ondragleave = () => drop.classList.remove('dragging');
drop.ondrop = event => {
  event.preventDefault();
  drop.classList.remove('dragging');
  if (event.dataTransfer.files.length) openImage(event.dataTransfer.files[0]);
};
save.onclick = () => {
  validateSize();
  if (save.disabled) return;
  const canvas = document.createElement('canvas');
  canvas.width = width.valueAsNumber;
  canvas.height = height.valueAsNumber;
  const ctx = canvas.getContext('2d');
  if (!ctx) return status(imagePanel,'Try a smaller image.',true);
  if (format.value === 'JPEG') {
    ctx.fillStyle = 'white';
    ctx.fillRect(0,0,canvas.width,canvas.height);
  }
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(preview,0,0,canvas.width,canvas.height);
  saveCanvas(canvas,'image/' + format.value.toLowerCase(),filename + '-' + canvas.width + 'x' + canvas.height, quality.valueAsNumber/100);
};
