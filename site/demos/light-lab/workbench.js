'use strict';
const el=id=>document.getElementById(id);
const canvas=el('canvas'), picker=el('picker'), bench=el('bench');
const cursor={x:-10,y:-10,down:false,pressed:false,released:false};
let ready=false, opening=false, temporary=false;

function showError() {
  el('message').textContent='The desktop workbench needs WebGL and WebAssembly. Try the smaller editor or download the Windows version.';
  el('loading').hidden=false;
}
function position(event) {
  const bounds=canvas.getBoundingClientRect();
  cursor.x=(event.clientX-bounds.left)*1280/bounds.width;
  cursor.y=(event.clientY-bounds.top)*800/bounds.height;
}
function release() { cursor.down=false; cursor.released=true; }
canvas.addEventListener('pointermove',event=>{if(event.isPrimary)position(event)});
canvas.addEventListener('pointerdown',event=>{
  if(!event.isPrimary || event.button!==0)return;
  canvas.focus({preventScroll:true});
  canvas.setPointerCapture(event.pointerId);
  position(event);
  cursor.down=cursor.pressed=true;
});
canvas.addEventListener('pointerup',event=>{if(event.isPrimary){position(event);release()}});
canvas.addEventListener('pointercancel',release);
canvas.addEventListener('contextmenu',event=>event.preventDefault());
window.addEventListener('blur',release);
window.addEventListener('keydown',event=>{
  if(document.activeElement===canvas && event.ctrlKey && ['s','o'].includes(event.key.toLowerCase()))event.preventDefault();
},true);
const expand=el('expand');
expand.hidden=!document.fullscreenEnabled;
expand.onclick=async()=>{
  try {await bench.requestFullscreen();canvas.focus({preventScroll:true})}
  catch {el('tip').textContent='Full screen is unavailable in this browser.'}
};

const directory='/library/LightLab2D/scenes';
function scenePicker(open) {
  opening=Boolean(open);
  const files=Module.FS.readdir(directory).filter(name=>name.endsWith('.lightscene')).sort();
  el('files').replaceChildren(...files.map(file=>new Option(file.slice(0,-11),file)));
  el('name').value='';
  el('name').disabled=opening;
  el('file-field').hidden=!opening;
  el('name-field').hidden=opening;
  el('confirm').disabled=opening && !files.length;
  el('confirm').textContent=opening?'Open':'Save';
  el('picker-title').textContent=opening?'Open scene':'Save scene';
  el('notice').textContent=opening && !files.length?'Save your first scene to open it here.':temporary?'Storage unavailable. Saves will last only until you leave this tab.':'';
  picker.returnValue='cancel';
  picker.showModal();
  el(opening?'files':'name').focus();
}
picker.addEventListener('keydown',event=>{
  event.stopPropagation();
  if(event.key==='Enter' && event.target===el('name')){
    event.preventDefault();
    el('confirm').click();
  }
});
picker.addEventListener('keyup',event=>event.stopPropagation());
picker.querySelector('form').addEventListener('submit',event=>{
  if(opening || event.submitter?.value==='cancel')return;
  const name=el('name').value.trim();
  if(!name || /[\\/]/.test(name)) {
    event.preventDefault();el('notice').textContent='Enter a scene name without slashes.';
  } else if(Array.from(el('files').options).some(file=>file.text===name)) {
    event.preventDefault();el('notice').textContent='That name is already taken. Choose another name.';
  }
});
picker.addEventListener('close',()=>{
  const name=opening?el('files').value:el('name').value.trim()+'.lightscene';
  if(!Module.ccall('finish_dialog','number',['number','string'],[Number(opening),picker.returnValue==='ok'?name:''])) {
    el('tip').textContent='Unable to open or save this scene. Please check browser storage.';
  }
  canvas.focus({preventScroll:true});
});
function report() {
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([Module.FS.readFile('/tmp/observations.html')],{type:'text/html'}));
  a.download='Light-Lab-observations.html';
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),10000);
}
var Module={
  canvas,cursor,scenePicker,report,
  temporaryStorage() {
    temporary=true;
    el('tip').textContent='Browser storage is unavailable. Scenes and notes will only last in this tab.';
  },
  labReady() {
    ready=true;
    el('loading').hidden=true;
    canvas.focus({preventScroll:true});
  },
  onAbort:showError
};
document.addEventListener('visibilitychange',()=>{
  if(ready && document.hidden && !picker.open)Module.ccall('persist_session',null,[],[]);
});
const runtime=document.createElement('script');
window.addEventListener('error',()=>{if(!ready)showError()});
window.addEventListener('unhandledrejection',()=>{if(!ready)showError()});
runtime.src='desktop.js';
runtime.onerror=showError;
document.head.append(runtime);
