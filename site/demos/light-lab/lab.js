import init from './engine.js';
import {scenes, types, item, clamp, rad, hex, readSave, solve} from './scenes.js';

const $ = id => document.getElementById(id);
const canvas = document.querySelector('canvas');
const ctx = canvas.getContext('2d');
const storageKey = 'light-lab.scene.v1';
const icons = {
  Select:['#bde9ff','M4 3l16 10-7 1-4 7Z'],
  Laser:['#ff8389','M3 9h10v6H3zM16 12h6M10 9v6'],
  Mirror:['#c7ddff','M4 20 20 4M8 20l3 1m2-6 3 1m2-6 3 1'],
  Prism:['#a494ff','M2 20 12 3l10 17ZM1 14l13-3 9 4m-9-4 9 8'],
  Lens:['#74ceff','M12 2Q2 12 12 22 22 12 12 2ZM2 12h20'],
  Splitter:['#68dfdd','M4 20 20 4M2 12h20M12 12V2'],
  Detector:['#ffc17c','M3 19h18M5 15v-4m5 4V4m5 11V7m5 8v-3'],
  Wall:['#c6bbad','M4 4h16v16H4zM4 12h16M9 4v8m6 0v8']
};
let state = { scene:'prism',items:structuredClone(scenes.prism),selected:0,reflections:false };
let engine, result, drag, tool = 'Select', frame, hintTimer;
const undo = [];
const selected = () => state.items[state.selected];
const nameOf = obj => obj.type + ' ' + state.items.slice(0,state.items.indexOf(obj)+1).filter(x => x.type === obj.type).length;
const isLine = o => o.x2 !== undefined;
const isGlass = o => o.type === 'Prism' || o.type === 'Lens';
const aim = o => ({x:o.x+79*Math.cos(o.angle*rad), y:o.y+79*Math.sin(o.angle*rad)});
const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
const pct = n => (100*n).toFixed(1) + '%';

for (const name of ['Select',...types]) {
  const [color,path] = icons[name];
  const btn = document.createElement('button');
  btn.style.setProperty('--tint',color);
  btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="' + path + '"/></svg>' + name;
  btn.onclick = () => choose(name);
  $('tools').append(btn);
}
function choose(name) {
  tool = name;
  clearTimeout(hintTimer);
  for (const b of $('tools').children) b.setAttribute('aria-pressed',String(b.textContent === name));
  canvas.classList.toggle('placing',name !== 'Select');
  $('hint').textContent = name === 'Select'
    ? 'Drag objects to move them. Drag the dot in front of a laser to aim.'
    : ['Laser','Prism','Lens'].includes(name) ? 'Tap to place a ' + name.toLowerCase() + ', or drag to set its angle.'
    : 'Drag across the bench to draw a ' + name.toLowerCase() + '.';
}
function message(text) {
  clearTimeout(hintTimer);
  $('hint').textContent = text;
  hintTimer = setTimeout(() => choose(tool),3500);
}
function remember(snapshot = structuredClone(state)) {
  if (undo.length === 50) undo.shift();
  undo.push(snapshot);
  $('undo').disabled = false;
}
function restore(next) {
  state = next;
  $('scene').value = state.scene;
  $('fresnel').checked = state.reflections;
  choose('Select');
  inspect();
  schedule();
}
function startScene() {
  remember();
  const scene = $('scene').value;
  restore({scene,items:structuredClone(scenes[scene]),selected:scenes[scene].length ? 0 : -1,reflections:false});
}
$('scene').onchange = $('reset').onclick = startScene;
$('undo').onclick = () => {
  if (undo.length) restore(undo.pop());
  $('undo').disabled = !undo.length;
};
$('save').onclick = () => {
  try {
    localStorage.setItem(storageKey,JSON.stringify(state));
    $('load').disabled = false;
    message('Scene saved in this browser. Saving again replaces this slot.');
  } catch { message('Storage is unavailable in this browser.'); }
};
$('load').onclick = () => {
  try {
    const saved = readSave(localStorage.getItem(storageKey));
    remember();
    restore(saved);
    message('Opened your saved scene.');
  } catch { message('Could not read the saved scene.'); }
};
try { $('load').disabled = !localStorage.getItem(storageKey); } catch {}
$('delete').onclick = () => {
  if (!selected()) return;
  remember();
  state.items.splice(state.selected,1);
  state.selected = -1;
  inspect();
  schedule();
};
$('objects').onchange = () => {
  state.selected = Number($('objects').value);
  choose('Select');
  inspect();
  schedule();
};
$('fresnel').onchange = () => {
  remember();
  state.reflections = $('fresnel').checked;
  schedule();
};
$('grid').onchange = () => schedule();

function inspect() {
  const o = selected();
  const menu = $('objects');
  menu.replaceChildren(new Option('Select an object',-1));
  state.items.forEach((obj,i) => menu.add(new Option(nameOf(obj),i)));
  menu.value = state.selected;
  $('delete').disabled = !o;
  $('fields').replaceChildren();
  if (!o) return;

  function field(key,title,values) {
    const range = typeof values[0] === 'number';
    const wrapper = document.createElement('div');
    wrapper.className = 'field';
    const label = document.createElement('label');
    label.textContent = title;
    const control = document.createElement(range?'input':'select');
    control.id = 'field-' + key;
    label.htmlFor = control.id;
    wrapper.append(label,control);
    $('fields').append(wrapper);
    if (range) {
      control.type = 'range';
      control.min = values[0];
      control.max = values[1];
      const output = document.createElement('output');
      label.append(output);
      const show = () => {output.textContent = Math.round(o[key]) + values[2];};
      let editing = false;
      control.oninput = () => {
        if (!editing) remember();
        editing = true;
        o[key] = Number(control.value);
        if (key === 'spread') $('field-rays').parentElement.hidden = !o.spread;
        show();
        schedule();
      };
      control.onchange = () => { editing = false; };
      show();
    } else {
      values.forEach((text,i) => control.add(new Option(text,i)));
      control.onchange = () => {
        remember();
        o[key] = Number(control.value);
        inspect();
        $('field-' + key).focus({preventScroll:true});
        schedule();
      };
    }
    control.value = o[key];
  }
  if (o.type === 'Laser') {
    field('color','Light',['Yellow','Red','Green','Cyan','Violet','White','Blue','Wavelength']);
    if (o.color === 7) field('wavelength','Wavelength',[400,700,' nm']);
    field('mode','Source',['Beam','Point','Laser wall']);
    if (o.mode !== 1) field('angle','Direction',[-180,180,'°']);
    if (o.mode === 0) field('spread','Spread',[0,120,'°']);
    if (o.mode === 2) field('width','Width',[8,400,' mm']);
    field('rays','Rays',[2,41,'']);
    $('field-rays').parentElement.hidden = !o.spread && !o.mode;
  } else if (isGlass(o)) {
    field('material','Material',['Flint glass','Crown glass','Water model']);
    if (o.type === 'Lens') {
      field('shape','Lens shape',['Prism','Biconvex','Plano-convex','Biconcave','Plano-concave','Positive meniscus','Negative meniscus']);
      $('field-shape').options[0].remove();
      const flip = document.createElement('button');
      flip.textContent = 'Flip lens';
      flip.onclick = () => { remember(); o.flip = !o.flip; schedule(); };
      $('fields').append(flip);
    } else field('apex','Apex angle',[20,100,'°']);
    field('angle','Rotation',[-180,180,'°']);
    field('radius','Radius',[24,210,' mm']);
  } else if (o.type === 'Splitter') {
    field('reflectivity','Reflectivity',[0,100,'%']);
  } else {
    const info = document.createElement('p');
    info.textContent = (o.type==='Mirror'?'Mirrors reflect 82% of incident power. ':'') + 'Drag either endpoint to rotate or resize. Length ' +
      (Math.hypot(o.x-o.x2,o.y-o.y2)/10).toFixed(1) + ' cm.';
    $('fields').append(info);
  }
}

function showReadings() {
  const readings = $('readings');
  readings.replaceChildren();
  if (!result.detectors.length) {
    const p = document.createElement('p');
    p.textContent = 'Draw a detector across a beam to measure its power.';
    readings.append(p);
  }
  for (const {object,power,bands} of result.detectors) {
    const row = document.createElement('div');
    row.className = 'meter';
    row.textContent = nameOf(object);
    const value = document.createElement('strong');
    value.textContent = pct(power);
    row.append(value);
    const graph = document.createElement('div');
    graph.className = 'spectrum';
    let max = 0;
    for (let i=1;i<bands.length;i+=3) max = Math.max(bands[i],max);
    for (let i=0;i<bands.length;i+=3) {
      const bar = document.createElement('i');
      bar.style.left = (2+96*(bands[i]-400)/300) + '%';
      bar.style.height = pct(.94*bands[i+1]/max);
      bar.style.background = hex(bands[i+2]);
      bar.title = bands[i] + ' nm · ' + pct(bands[i+1]) + ' of total power';
      graph.append(bar);
    }
    const scale = document.createElement('div');
    scale.className = 'scale';
    scale.innerHTML = '<span>400 nm</span><span>' + bands.length/3 + (bands.length===3?' band':' bands') + '</span><span>700 nm</span>';
    readings.append(row,graph,scale);
  }
}

// Keep the bench in the desktop solver's 1000 × 704 coordinate system.
let view;
function schedule() {
  if (engine && !frame) frame = requestAnimationFrame(render);
}
function render() {
  frame = null;
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(2,window.devicePixelRatio || 1);
  const w = Math.round(rect.width*dpr), h = Math.round(rect.height*dpr);
  if (w !== canvas.width || h !== canvas.height) { canvas.width=w; canvas.height=h; }
  const scale = Math.min(w/1000,h/704);
  const x = (w-scale*1000)/2, y = (h-scale*704)/2;
  view = {scale:scale/dpr, x:x/dpr, y:y/dpr};
  ctx.resetTransform();
  ctx.clearRect(0,0,w,h);
  ctx.setTransform(scale,0,0,scale,x,y);
  result = solve(engine,state.items,state.reflections);
  const back = ctx.createRadialGradient(480,300,5,480,300,650);
  back.addColorStop(0,'#122137');
  back.addColorStop(1,'#080e1b');
  ctx.fillStyle = back;
  ctx.fillRect(0,0,1000,704);
  if ($('grid').checked) {
    for (let i=0;i<=1000;i+=25) {
      const color = i%100 ? '#849eca13' : '#91b4de29';
      stroke(i,0,i,704,color,1);
      if (i<=704) stroke(0,i,1000,i,color,1);
    }
  }
  for (const obj of state.items.filter(isGlass)) {
    const shape = outline(obj);
    const gradient = ctx.createLinearGradient(obj.x-95,obj.y-80,obj.x+95,obj.y+115);
    gradient.addColorStop(0,'#a7f5ff52');
    gradient.addColorStop(.5,'#598fd12a');
    gradient.addColorStop(1,'#a5ccff58');
    ctx.fillStyle = gradient;
    ctx.fill(shape);
    ctx.strokeStyle = obj === selected() ? '#71f3df' : '#b7e3ff';
    ctx.lineWidth = obj === selected() ? 4 : 2.5;
    ctx.stroke(shape);
  }
  const rays = result.lines;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0,0,1000,704);
  ctx.clip();
  ctx.globalCompositeOperation = 'lighter';
  // A broad translucent stroke under a fine core keeps weak branches visible.
  for (let i=0;i<rays.length;i+=7) {
    const color = hex(rays[i+4]);
    const energy = Math.sqrt(Math.min(1,rays[i+5]*(rays[i+6]?10:1)));
    const width = rays[i+6] ? 2.3 : 3;
    ctx.globalAlpha = energy*.095;
    if (rays.length<30000) stroke(rays[i],rays[i+1],rays[i+2],rays[i+3],color,13);
    ctx.globalAlpha = energy;
    stroke(rays[i],rays[i+1],rays[i+2],rays[i+3],color,width);
  }
  ctx.restore();
  for (const obj of state.items) {
    if (obj.type === 'Laser') drawLaser(obj);
    else if (isLine(obj)) drawSurface(obj);
  }
  for (const d of result.detectors) {
    const o = d.object;
    const vertical = Math.abs(o.y2-o.y) > Math.abs(o.x2-o.x);
    const center = clamp((o.x+o.x2)/2,80,920);
    const mid = (o.y+o.y2)/2;
    const top = vertical && Math.min(o.y,o.y2)>60 ? Math.min(o.y,o.y2)-54 :
      (mid>620 ? mid-55 : mid+17);
    ctx.fillStyle = '#0a1729f2';
    ctx.fillRect(center-73,top,146,34);
    ctx.font = 'bold 19px Consolas,monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffda9f';
    ctx.fillText('D'+nameOf(o).split(' ')[1]+' · '+pct(d.power),center,top+24);
  }
  showReadings();
}
function stroke(x,y,x2,y2,color,width) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x,y);
  ctx.lineTo(x2,y2);
  ctx.stroke();
}
function outline(o) {
  const points = result.geometry.get(o);
  const path = new Path2D();
  for (let n=0;n<points.length;n+=2) path.lineTo(points[n],points[n+1]);
  path.closePath();
  return path;
}
function dot(x,y,color,r=8) {
  ctx.beginPath();
  ctx.arc(x,y,r,0,Math.PI*2);
  ctx.fillStyle = '#0e1826';
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.stroke();
}
function drawLaser(o) {
  const color = result.geometry.get(o);
  ctx.save();
  ctx.translate(o.x,o.y);
  ctx.rotate(rad*o.angle);
  const h = o.mode===2 ? o.width+14 : 36;
  const length = o.mode===2 ? 24 : 66;
  const metal = ctx.createLinearGradient(0,-h/2,0,h/2);
  metal.addColorStop(0,'#64758c');
  metal.addColorStop(.45,'#35445b');
  metal.addColorStop(1,'#152038');
  ctx.beginPath();
  ctx.roundRect(-length,-h/2,length,h,6);
  ctx.fillStyle = metal;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = o===selected() ? '#80f7e6' : '#8e9ab1';
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.fillRect(-7,-h/2+5,6,h-10);
  if (o.mode!==2) {
    ctx.fillRect(-51,-3,24,6);
    for (let i=0;i<3;i++) stroke(-25+i*5,-12,-25+i*5,12,'#18293e',2);
  }
  if (o.mode!==1) dot(79,0,o===selected()?'#7cfff3':color,10);
  ctx.restore();
}
function drawSurface(o) {
  const {x,y,x2,y2,type} = o;
  const color = icons[type][0];
  ctx.lineCap = 'round';
  stroke(x,y,x2,y2,'#070a12',15);
  stroke(x,y,x2,y2,o===selected()?'#6ef1de':color,9);
  if (type!=='Mirror') {
    ctx.setLineDash(type==='Splitter'?[12,9]:[3,6]);
    stroke(x,y,x2,y2,'#1a2235',5);
    ctx.setLineDash([]);
  }
  ctx.lineCap = 'butt';
  dot(x,y,color);
  dot(x2,y2,color);
}

function pointer(e) {
  const rect = canvas.getBoundingClientRect();
  return {x:clamp((e.clientX-rect.left-view.x)/view.scale,0,1000),
          y:clamp((e.clientY-rect.top-view.y)/view.scale,0,704)};
}
function hit(o,p,margin) {
  if (o.type==='Laser') {
    if (o.mode!==1 && distance(aim(o),p)<margin) return 'aim';
    const c=Math.cos(o.angle*rad), s=Math.sin(o.angle*rad);
    const dx=p.x-o.x, dy=p.y-o.y;
    const along=dx*c+dy*s, across=-dx*s+dy*c;
    if (along >= -(o.mode===2 ? 32 : 72) && along<margin && Math.abs(across)<Math.max(margin,o.mode===2?o.width/2+8:24)) return 'move';
  } else if (isLine(o)) {
    if (distance(o,p)<margin) return 'from';
    const end = {x:o.x2,y:o.y2};
    if (distance(end,p)<margin) return 'to';
    const a=o.x2-o.x, b=o.y2-o.y;
    const f=clamp(((p.x-o.x)*a+(p.y-o.y)*b)/(a*a+b*b),0,1);
    if (distance(p,{x:o.x+a*f,y:o.y+b*f}) < margin*.8) return 'move';
  } else if (result.geometry.has(o)) {
    ctx.save();
    ctx.resetTransform();
    const inside = ctx.isPointInPath(outline(o),p.x,p.y);
    ctx.restore();
    if (inside || distance(o,p)<margin) return 'move';
  }
}
canvas.onpointerdown = e => {
  if (!view || drag || e.button!==0) return;
  const p = pointer(e);
  if (p.x===0 || p.x===1000 || p.y===0 || p.y===704) return;
  const before = structuredClone(state);
  let action;
  if (tool!=='Select') {
    if (state.items.length>=40 || (tool==='Laser' && state.items.filter(o=>o.type==='Laser').length>=8)) {
      message('This bench holds up to 40 objects and 8 lasers.');
      return;
    }
    const obj = item(tool,p.x,p.y);
    if (isLine(obj)) {
      obj.x2 = p.x + (p.x>750 ? -170 : 170);
      obj.y2 = p.y + (p.y>530 ? -120 : 120);
    }
    state.selected = state.items.push(obj)-1;
    action = 'place';
  } else {
    const margin = clamp((e.pointerType==='touch'?17:12)/view.scale,17,45);
    state.selected = -1;
    for (let i=state.items.length-1;i>=0;i--) {
      action = hit(state.items[i],p,margin);
      if (action) { state.selected=i; break; }
    }
  }
  if (action) {
    canvas.setPointerCapture(e.pointerId);
    drag = {pointer:e.pointerId, action,p,before,original:{...selected()},changed:action==='place'};
  }
  inspect();
  schedule();
};
canvas.onpointermove = e => {
  if (!view) return;
  const p=pointer(e);
  $('position').textContent = (p.x/10).toFixed(1)+' × '+(p.y/10).toFixed(1)+' cm';
  if (!drag || drag.pointer!==e.pointerId) return;
  const o=selected(), original=drag.original;
  if (!o) return;
  const dx=p.x-drag.p.x, dy=p.y-drag.p.y;
  const length=Math.hypot(dx,dy);
  if (drag.action==='place' && length<10) return;
  drag.changed=true;
  if (drag.action==='move') {
    const x2=original.x2 ?? original.x, y2=original.y2 ?? original.y;
    const mx=clamp(dx,-Math.min(original.x,x2),1000-Math.max(original.x,x2));
    const my=clamp(dy,-Math.min(original.y,y2),704-Math.max(original.y,y2));
    o.x=original.x+mx; o.y=original.y+my;
    if (isLine(o)) { o.x2=x2+mx; o.y2=y2+my; }
  } else if (drag.action==='from') {
    o.x=p.x; o.y=p.y;
  } else if (isLine(o)) {
    o.x2=p.x; o.y2=p.y;
  } else {
    o.angle=Math.atan2(p.y-o.y,p.x-o.x)/rad;
    if (isGlass(o)) o.radius=clamp(length,24,210);
  }
  schedule();
};
function finishDrag(e) {
  if (!drag || drag.pointer!==e.pointerId) return;
  const old=drag;
  drag=null;
  if (e.type==='pointercancel') return restore(old.before);
  if (old.changed) remember(old.before);
  if (old.action==='place') choose('Select');
  inspect();
  schedule();
}
canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=finishDrag;
canvas.onpointerleave=() => { $('position').textContent='100 × 70.4 cm'; };
document.addEventListener('keydown', e => {
  if (e.key==='Escape') {
    if (drag) restore(drag.before);
    drag=null;
    choose('Select');
    return;
  }
  if (drag || e.target.matches('input,select')) return;
  if ((e.ctrlKey||e.metaKey) && e.key.toLowerCase()==='z') {
    e.preventDefault();
    $('undo').click();
  } else if (e.key==='Delete') $('delete').click();
});

choose('Select');
inspect();
new ResizeObserver(schedule).observe(canvas);
try {
  engine = await init();
  $('loading').hidden = true;
  schedule();
} catch {
  $('loading').textContent = 'Unable to load the optics engine. Reload this page in a browser with WebAssembly enabled.';
}
