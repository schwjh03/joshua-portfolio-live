export const types = ['Laser', 'Mirror', 'Prism', 'Lens', 'Splitter', 'Detector', 'Wall'];
const surfaces = ['Mirror', 'Wall', 'Splitter', 'Detector'];
export const clamp = (x,min,max) => Math.min(max, Math.max(min,x));
export const rad = Math.PI / 180;
export const hex = n => '#' + n.toString(16).padStart(6, '0');

export function item(type, x, y, options = {}) {
  const defaults = {
    Laser: {angle: 0, mode: 0, color: 5, spread: 0, rays: 11, width: 140, wavelength: 550},
    Prism: {angle: 57, radius: 112, material: 0, apex: 60},
    Lens: {angle: 0, radius: 125, material: 1, shape: 1, flip: false}
  };
  return {type,x,y,...(defaults[type] || {x2:x, y2:y, reflectivity:50}),...options};
}

const line = (type,x,y,x2,y2) => item(type,x,y,{x2,y2});
export const scenes = {
  prism: [
    item('Laser',110,205), item('Prism',420,205),
    line('Detector',480,620,770,620)
  ],
  focus: [
    item('Laser',120,350,{mode:2,color:3,width:180,rays:13}),
    item('Lens',480,350), line('Detector',825,195,825,505)
  ],
  split: [
    item('Laser',120,340), line('Splitter',450,440,650,240),
    line('Detector',460,120,640,120), line('Detector',790,250,790,430)
  ],
  relay: [
    item('Laser',170,450,{color:2,spread:12,rays:15}),
    line('Mirror',550,530,710,370), line('Mirror',550,180,710,340),
    line('Detector',210,180,210,340)
  ],
  room: [
    item('Laser',280,340,{angle:-10,color:0}),
    line('Mirror',820,150,820,530), line('Mirror',350,120,640,120),
    line('Mirror',510,565,705,435), line('Wall',290,620,655,620)
  ],
  blank: []
};

// Only accept known shapes, finite positions and bounded settings from local storage.
export function readSave(text) {
  const state = JSON.parse(text);
  const valid = (n, min, max) => Number.isFinite(n) && n >= min && n <= max;
  const int = (n, min, max) => Number.isInteger(n) && valid(n,min,max);
  const point = (x,y) => valid(x,0,1000) && valid(y,0,704);
  if (!state || !Object.hasOwn(scenes,state.scene) || !Array.isArray(state.items) ||
      !int(state.selected,-1,state.items.length-1) || typeof state.reflections !== 'boolean' ||
      state.items.length > 40 || state.items.filter(o => o.type === 'Laser').length > 8 ||
      !state.items.every(o => {
        if (!types.includes(o.type) || !point(o.x,o.y)) return false;
        if (Object.keys(o).some(key => !Object.hasOwn(item(o.type,0,0),key))) return false;
        if (surfaces.includes(o.type)) return point(o.x2,o.y2) && int(o.reflectivity,0,100);
        if (!valid(o.angle,-180,180)) return false;
        if (o.type === 'Laser') return int(o.mode,0,2) && int(o.color,0,7) && int(o.rays,2,41)
          && valid(o.width,8,400) && valid(o.spread,0,120) && int(o.wavelength,400,700);
        return valid(o.radius,24,210) && int(o.material,0,2) &&
          (o.type === 'Prism' ? valid(o.apex,20,100) : int(o.shape,1,6));
      })) throw Error('Invalid scene');
  return state;
}

// Read the current heap after each native call, since WebAssembly memory may grow.
// The vertex and detector results share a temporary buffer in bridge.cpp.
export function solve(engine, objects, reflections) {
  engine._begin_scene(Number(reflections));
  const geometry = new Map(), detectors = [];
  let index = 0;
  for (const o of objects) {
    if (o.type === 'Laser') {
      const p = engine._laser(o.x,o.y,o.angle,o.color,o.mode,o.width,o.spread,o.rays,
        o.color === 7 ? o.wavelength : 0) / 4;
      const data = engine.HEAPF32;
      o.x = data[p]; o.y = data[p+1];
      geometry.set(o,hex(data[p+2]));
    } else if (o.type === 'Prism' || o.type === 'Lens') {
      const p = engine._glass(o.x,o.y,o.radius,o.angle,o.apex ?? 60,o.material,o.shape ?? 0,+!!o.flip) / 4;
      const data = engine.HEAPF32;
      o.x = data[p]; o.y = data[p+1];
      geometry.set(o,data.slice(p+3,p+3+2*data[p+2]));
    } else {
      engine._surface(o.x,o.y,o.x2,o.y2,surfaces.indexOf(o.type),o.reflectivity / 100);
      if (o.type === 'Detector') detectors.push({index, object:o});
      index++;
    }
  }
  const first = engine._solve() / 4;
  const lines = engine.HEAPF32.slice(first+1,first+engine.HEAPF32[first]);
  for (const detector of detectors) {
    const p = engine._detector(detector.index) / 4;
    const data = engine.HEAPF32;
    detector.power = data[p];
    detector.bands = data.slice(p+2,p+2+data[p+1]*3);
  }
  return {lines, geometry, detectors};
}
