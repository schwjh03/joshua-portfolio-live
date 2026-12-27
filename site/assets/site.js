document.documentElement.classList.add('js');
const toggle=document.querySelector('.menu-toggle'),nav=document.querySelector('#site-nav');
toggle?.addEventListener('click',()=>{const open=toggle.getAttribute('aria-expanded')!=='true';toggle.setAttribute('aria-expanded',String(open));nav.classList.toggle('open',open);});
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&nav?.classList.contains('open')){nav.classList.remove('open');toggle.setAttribute('aria-expanded','false');toggle.focus();}});
document.querySelector('[data-print]')?.addEventListener('click',()=>window.print());

const search=document.querySelector('#project-search'),cards=[...document.querySelectorAll('.project-detail')],filters=[...document.querySelectorAll('[data-filter]')];let category='All';
function filterProjects(){const term=search.value.trim().toLowerCase();let count=0;for(const card of cards){const visible=(category==='All'||card.dataset.category===category)&&card.dataset.search.includes(term);card.hidden=!visible;if(visible)count++;}document.querySelector('#project-count').textContent=`${count} ${count===1?'project':'projects'}`;document.querySelector('#no-projects').hidden=count>0;}
search?.addEventListener('input',filterProjects);for(const button of filters)button.addEventListener('click',()=>{category=button.dataset.filter;for(const other of filters)other.setAttribute('aria-pressed',String(other===button));filterProjects();});
function openProjectHash(){if(!cards.length||!location.hash)return;let id;try{id=decodeURIComponent(location.hash.slice(1));}catch{return;}const card=cards.find(p=>p.id===id);if(card){category='All';search.value='';for(const button of filters)button.setAttribute('aria-pressed',String(button.dataset.filter==='All'));filterProjects();card.open=true;card.scrollIntoView({block:'start'});}}
const requestedCategory=new URLSearchParams(location.search).get('category');
if(search&&filters.some(button=>button.dataset.filter===requestedCategory)){
 category=requestedCategory;
 for(const button of filters)button.setAttribute('aria-pressed',String(button.dataset.filter===category));
 filterProjects();
}
window.addEventListener('hashchange',openProjectHash);openProjectHash();
for(const tour of document.querySelectorAll('.project-tour')){
 const buttons=[...tour.querySelectorAll('[data-tour-index]')],panels=[...tour.querySelectorAll('.tour-panel')];
 for(const button of buttons)button.addEventListener('click',()=>{
  const index=Number(button.dataset.tourIndex);
  buttons.forEach((item,i)=>item.setAttribute('aria-pressed',String(i===index)));
  panels.forEach((panel,i)=>{panel.hidden=i!==index;});
 });
}
