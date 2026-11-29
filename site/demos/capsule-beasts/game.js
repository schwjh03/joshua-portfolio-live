const SAVE_KEY = "capsule-beasts-phase1-save";

const RARITIES = [
  { name: "Common", chance: 60 },
  { name: "Rare", chance: 28 },
  { name: "Epic", chance: 10 },
  { name: "Legendary", chance: 2 },
];

const CREATURES = [
  {
    id: "spriggle",
    name: "Spriggle",
    type: "Leaf",
    rarity: "Common",
    stats: { hp: 76, atk: 58, def: 66, spd: 72 },
  },
  {
    id: "brumble",
    name: "Brumble",
    type: "Stone",
    rarity: "Common",
    stats: { hp: 92, atk: 61, def: 86, spd: 38 },
  },
  {
    id: "glimdrop",
    name: "Glimdrop",
    type: "Tide",
    rarity: "Common",
    stats: { hp: 70, atk: 63, def: 59, spd: 81 },
  },
  {
    id: "cinderbit",
    name: "Cinderbit",
    type: "Flame",
    rarity: "Common",
    stats: { hp: 68, atk: 76, def: 52, spd: 74 },
  },
  {
    id: "mossmunch",
    name: "Mossmunch",
    type: "Leaf",
    rarity: "Common",
    stats: { hp: 88, atk: 55, def: 79, spd: 45 },
  },
  {
    id: "voltib",
    name: "Voltib",
    type: "Volt",
    rarity: "Rare",
    stats: { hp: 78, atk: 91, def: 62, spd: 105 },
  },
  {
    id: "frostelle",
    name: "Frostelle",
    type: "Frost",
    rarity: "Rare",
    stats: { hp: 84, atk: 83, def: 77, spd: 82 },
  },
  {
    id: "rockhorn",
    name: "Rockhorn",
    type: "Stone",
    rarity: "Rare",
    stats: { hp: 104, atk: 87, def: 103, spd: 42 },
  },
  {
    id: "sunnip",
    name: "Sunnip",
    type: "Light",
    rarity: "Rare",
    stats: { hp: 80, atk: 74, def: 70, spd: 100 },
  },
  {
    id: "shadefin",
    name: "Shadefin",
    type: "Shadow",
    rarity: "Epic",
    stats: { hp: 98, atk: 121, def: 80, spd: 116 },
  },
  {
    id: "pyrelume",
    name: "Pyrelume",
    type: "Flame",
    rarity: "Epic",
    stats: { hp: 102, atk: 128, def: 86, spd: 94 },
  },
  {
    id: "stormora",
    name: "Stormora",
    type: "Volt",
    rarity: "Epic",
    stats: { hp: 94, atk: 118, def: 88, spd: 129 },
  },
  {
    id: "aurorox",
    name: "Aurorox",
    type: "Light",
    rarity: "Legendary",
    stats: { hp: 142, atk: 148, def: 132, spd: 121 },
  },
  {
    id: "nightflare",
    name: "Nightflare",
    type: "Shadow",
    rarity: "Legendary",
    stats: { hp: 128, atk: 158, def: 116, spd: 146 },
  },
];

const LORE={spriggle:'A curious forest scout. It grows a new leaf for every friend it makes.',brumble:'A little guardian carrying a mountain of determination.',glimdrop:'A tide-pool wanderer that collects reflections of the moon.',cinderbit:'A warm spark with a habit of following brave travelers.',mossmunch:'The oldest napper in the meadow. Surprisingly difficult to move.',voltib:'A thunderclap small enough to sit on your shoulder.',frostelle:'Its quiet footsteps leave tiny constellations in the frost.',rockhorn:'A patient protector with a heart as steady as stone.',sunnip:'A cheerful guide who always finds the sunniest path.',shadefin:'It swims through shadows as if they were an endless sea.',pyrelume:'A living lantern from the far side of the emberwood.',stormora:'The storm follows, but never quite catches up.',aurorox:'A keeper of the first light. Most travelers know only its silhouette.',nightflare:'A starless night gathered into one fiercely loyal companion.'};
const ADVANTAGE={Leaf:'Tide',Tide:'Flame',Flame:'Leaf',Volt:'Tide',Stone:'Volt',Frost:'Leaf',Light:'Shadow',Shadow:'Light'};
const q=s=>document.querySelector(s),rarityRank=r=>RARITIES.findIndex(x=>x.name===r),escapeHTML=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function cleanCapsuleSave(raw){const base={gems:1000,collection:{},levels:{},squad:[],pity:0,totalSummons:0,wins:0,routeWins:{},storyJournal:[]};if(!raw||typeof raw!=='object')return base;for(const c of CREATURES){const count=raw.collection?.[c.id];if(Number.isInteger(count)&&count>0&&count<=100000)base.collection[c.id]=count;const level=raw.levels?.[c.id];if(Number.isInteger(level)&&level>=1&&level<=5)base.levels[c.id]=level;}for(const key of ['gems','pity','totalSummons','wins'])if(Number.isSafeInteger(raw[key])&&raw[key]>=0)base[key]=Math.min(raw[key],key==='pity'?49:10000000);for(const mode of ['trail','veteran','eclipse'])if(Number.isSafeInteger(raw.routeWins?.[mode])&&raw.routeWins[mode]>=0)base.routeWins[mode]=Math.min(raw.routeWins[mode],1000000);base.storyJournal=[...new Set(Array.isArray(raw.storyJournal)?raw.storyJournal:[])].filter(id=>TRAIL_STORY_IDS.includes(id));base.squad=[...new Set(Array.isArray(raw.squad)?raw.squad:[])].filter(id=>base.collection[id]).slice(0,3);if(!base.squad.length)base.squad=Object.keys(base.collection).slice(0,3);return base;}
function loadGame(){try{return cleanCapsuleSave(JSON.parse(localStorage.getItem(SAVE_KEY)));}catch{return cleanCapsuleSave(null);}}
let gameState=loadGame(),latestPulls=[],isPulling=false,expedition=null,storageOK=true;
function saveGame(){try{localStorage.setItem(SAVE_KEY,JSON.stringify(gameState));storageOK=true;}catch{storageOK=false;}q('#save-status').textContent=storageOK?'Collection saved on this device':'Session only — browser storage is unavailable';}
function announce(text){q('#game-status').textContent=text;}
function statsFor(creature){const level=gameState.levels[creature.id]||1;return Object.fromEntries(Object.entries(creature.stats).map(([k,v])=>[k,Math.round(v*(1+(level-1)*.12))]));}
function rollRarity(random=Math.random){let roll=random()*100;for(const rarity of RARITIES){if(roll<rarity.chance)return rarity.name;roll-=rarity.chance;}return 'Common';}
function rollCreature(forced=null){const rarity=forced||(gameState.pity>=49?'Legendary':rollRarity());const pool=CREATURES.filter(c=>c.rarity===rarity);return pool[Math.floor(Math.random()*pool.length)];}
function pullCreatures(amount){
 const cost=amount===10?900:100;if(isPulling||gameState.gems<cost)return;isPulling=true;gameState.gems-=cost;latestPulls=[];
 for(let i=0;i<amount;i++){const force=amount===10&&i===9&&latestPulls.every(c=>c.rarity==='Common')?'Rare':null;const c=rollCreature(gameState.pity>=49?'Legendary':force),isNew=!gameState.collection[c.id];latestPulls.push({...c,isNew});gameState.collection[c.id]=(gameState.collection[c.id]||0)+1;gameState.pity=c.rarity==='Legendary'?0:gameState.pity+1;gameState.totalSummons++;if(gameState.squad.length<3&&!gameState.squad.includes(c.id))gameState.squad.push(c.id);}
 saveGame();q('#summonStage').classList.add('is-pulling');q('#summonStage').classList.remove('is-revealed');q('#summonReveal').replaceChildren();q('#summonStage>p').textContent='A new story is taking shape…';updateButtons();renderWallet();
 window.setTimeout(()=>{isPulling=false;q('#summonStage').classList.remove('is-pulling');const best=[...latestPulls].sort((a,b)=>rarityRank(b.rarity)-rarityRank(a.rarity))[0];q('#summonStage').dataset.rarity=best.rarity.toLowerCase();q('#summonReveal').innerHTML=creatureArtwork(best.id);q('#summonStage').classList.add('is-revealed');q('#summonStage>p').textContent=`${best.name} · ${best.rarity}${latestPulls.some(c=>c.isNew)?' · NEW DISCOVERY':''}`;announce(`${latestPulls.length} companion${latestPulls.length===1?'':'s'} discovered. ${best.name} leads this arrival.`);render();},window.matchMedia?.('(prefers-reduced-motion: reduce)').matches?80:1300);
}
function updateButtons(){q('#singlePullButton').disabled=isPulling||gameState.gems<100;q('#tenPullButton').disabled=isPulling||gameState.gems<900;q('#claimButton').disabled=isPulling;q('#resetButton').disabled=isPulling||!!expedition;q('#clearResultsButton').disabled=isPulling||!latestPulls.length;}
function renderWallet(){q('#gemCount').textContent=gameState.gems.toLocaleString();q('#pity-count').textContent=`${gameState.pity} / 50 toward a guaranteed legendary`;}
function createCreatureCard(c,owned=0,result=false){const card=document.createElement('article');card.className=`creature-card ${c.rarity.toLowerCase()} ${owned?'':'undiscovered'} ${result?'new-pull':''}`;const stats=statsFor(c);card.innerHTML=`<button class="creature-open" data-detail="${c.id}" aria-label="Inspect ${c.name}${owned?'':' — undiscovered'}"><div class="creature-art" aria-hidden="true">${creatureArtwork(c.id)}</div><div class="creature-info"><div class="creature-title-row"><h3>${owned?c.name:'Undiscovered'}</h3><span class="rarity-pill">${c.rarity}</span></div><p class="type-line">${c.type} · ${owned?`Level ${gameState.levels[c.id]||1}`:'Not yet found'}</p><dl class="stats">${Object.entries(stats).map(([k,v])=>`<div><dt>${k.toUpperCase()}</dt><dd>${owned?v:'—'}</dd></div>`).join('')}</dl><p class="owned-line">${owned?`${owned} ${owned===1?'copy':'copies'}${gameState.squad.includes(c.id)?' · On your team':''}`:'Keep exploring'}</p>${result?`<span class="discovery-tag">${c.isNew?'New discovery':'Companion duplicate'}</span>`:''}</div></button>`;return card;}
function renderResults(){const grid=q('#resultsGrid');grid.replaceChildren();grid.classList.toggle('empty',!latestPulls.length);if(!latestPulls.length){grid.innerHTML='<p>Every adventure starts with a first companion. Open a capsule to meet yours.</p>';return;}for(const c of latestPulls)grid.append(createCreatureCard(c,gameState.collection[c.id],true));}
function renderCollection(){const text=q('#collection-search').value.toLowerCase(),rarity=q('#rarity-filter').value,ownedOnly=q('#owned-only').checked;const owned=Object.keys(gameState.collection).length;q('#collectionCount').textContent=`${owned} / ${CREATURES.length} discovered`;q('#collection-progress').style.width=`${owned/CREATURES.length*100}%`;const list=CREATURES.filter(c=>(!ownedOnly||gameState.collection[c.id])&&(!rarity||c.rarity===rarity)&&`${c.name} ${c.type}`.toLowerCase().includes(text));q('#collectionGrid').replaceChildren(...list.map(c=>createCreatureCard(c,gameState.collection[c.id]||0)));if(!list.length)q('#collectionGrid').innerHTML='<p class="empty">No companions match these filters.</p>';q('#trail-milestones').innerHTML=[['First friend',owned>=1],['Growing circle',owned>=5],['Trail champion',gameState.wins>=1],['Full field journal',owned===14]].map(([label,done])=>`<span class="${done?'earned':''}">${done?'✓':'◇'} ${label}</span>`).join('');}
function renderSquad(){q('#squad-slots').innerHTML=Array.from({length:3},(_,i)=>{const c=CREATURES.find(c=>c.id===gameState.squad[i]);return c?`<button class="squad-slot" data-detail="${c.id}" aria-label="Manage ${c.name}"><div aria-hidden="true">${creatureArtwork(c.id)}</div><span>${c.name}<small>${c.type} · Lv ${gameState.levels[c.id]||1}</small></span></button>`:`<div class="squad-slot vacant"><span>＋</span><p>Open a capsule<br>or choose a companion</p></div>`;}).join('');q('#start-expedition').disabled=!gameState.squad.length||!!expedition;q('#journey-count').textContent=`${gameState.wins} expedition${gameState.wins===1?'':'s'} completed`;}
function showCreature(id){const c=CREATURES.find(x=>x.id===id);if(!c)return;const owned=gameState.collection[id]||0,level=gameState.levels[id]||1,onTeam=gameState.squad.includes(id);q('#creature-detail').innerHTML=`<div class="detail-art ${c.rarity.toLowerCase()}" aria-hidden="true">${creatureArtwork(id)}</div><p class="eyebrow">${c.rarity} · ${c.type}</p><h2 id="detail-name">${c.name}</h2><p>${LORE[id]}</p><dl class="detail-stats">${Object.entries(statsFor(c)).map(([k,v])=>`<div><dt>${k.toUpperCase()}</dt><dd>${v}</dd></div>`).join('')}</dl><p>Level ${level} / 5 · ${owned} ${owned===1?'copy':'copies'} collected</p><div class="detail-actions"><button data-team="${id}" ${!owned||expedition||(!onTeam&&gameState.squad.length>=3)?'disabled':''}>${onTeam?'Remove from team':'Add to team'}</button><button data-train="${id}" ${owned<2||level>=5||expedition?'disabled':''}>${level>=5?'Maximum level':'Train · 1 duplicate'}</button></div><p class="detail-note">${expedition?'Finish your expedition before changing the team.':!owned?'Find this companion in a capsule.':!onTeam&&gameState.squad.length>=3?'Your team is full. Remove a teammate to make room.':'Training raises all stats by 12% of their base value per level.'}</p>`;if(!q('#creature-dialog').open)q('#creature-dialog').showModal();}
function toggleTeam(id){if(expedition||!gameState.collection[id])return;if(gameState.squad.includes(id))gameState.squad=gameState.squad.filter(x=>x!==id);else if(gameState.squad.length<3)gameState.squad.push(id);saveGame();render();showCreature(id);}
function trainCreature(id){if(expedition||(gameState.collection[id]||0)<2||(gameState.levels[id]||1)>=5)return;gameState.collection[id]--;gameState.levels[id]=(gameState.levels[id]||1)+1;saveGame();render();showCreature(id);announce(`${CREATURES.find(c=>c.id===id).name} reached level ${gameState.levels[id]}.`);}

function render(){renderWallet();renderResults();renderCollection();renderSquad();renderTrailJournal();updateButtons();}
q('#singlePullButton').addEventListener('click',()=>pullCreatures(1));q('#tenPullButton').addEventListener('click',()=>pullCreatures(10));q('#claimButton').addEventListener('click',()=>{gameState.gems+=500;saveGame();render();announce('500 free demo gems added.');});q('#clearResultsButton').addEventListener('click',()=>{latestPulls=[];renderResults();updateButtons();});q('#resetButton').addEventListener('click',()=>{if(isPulling||expedition||!confirm('Reset your collection, team, levels, and demo gems?'))return;gameState=cleanCapsuleSave(null);latestPulls=[];saveGame();render();renderBattle();});q('#start-expedition').addEventListener('click',startExpedition);
for(const id of ['collection-search','rarity-filter','owned-only'])q('#'+id).addEventListener('input',renderCollection);
document.addEventListener('click',event=>{const detail=event.target.closest('[data-detail]'),team=event.target.closest('[data-team]'),train=event.target.closest('[data-train]');if(detail)showCreature(detail.dataset.detail);if(team)toggleTeam(team.dataset.team);if(train)trainCreature(train.dataset.train);});q('#close-creature').addEventListener('click',()=>q('#creature-dialog').close());q('#creature-dialog').addEventListener('click',event=>{if(event.target===q('#creature-dialog'))q('#creature-dialog').close();});
render();renderBattle();saveGame();
