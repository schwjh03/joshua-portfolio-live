// Deterministic enemy intentions make every turn a readable decision.
const TRAILS={
 trail:{name:'Moonwood',factor:.72,reward:450,heals:2,foes:['brumble','voltib','pyrelume']},
 veteran:{name:'Starfall Ridge',factor:1.03,reward:900,heals:2,foes:['rockhorn','frostelle','stormora','shadefin','aurorox']},
 eclipse:{name:'Eclipse Summit',factor:1.28,reward:1400,heals:1,foes:['rockhorn','stormora','pyrelume','aurorox','nightflare']}
};
function startExpedition(){
 if(expedition||!gameState.squad.length)return;
 const mode=q('#trail-difficulty')?.value||'trail',route=TRAILS[mode]||TRAILS.trail;
 expedition={mode,route:{...route,foes:[...route.foes]},members:gameState.squad.map(id=>{const c=CREATURES.find(c=>c.id===id),stats=statsFor(c);return {...c,stats,hp:stats.hp,cooldown:0};}),active:0,stage:0,heals:route.heals,energy:2,log:[`Your team enters ${route.name}.`],round:0,totalTurns:0,guard:false,camp:false,effect:''};
 makeOpponent();openTrailPrologue(expedition);renderBattle();renderSquad();updateButtons();q('#trail-difficulty').disabled=true;q('#expedition-arena').scrollIntoView({behavior:'smooth',block:'center'});
}
function makeOpponent(){const e=expedition,c=CREATURES.find(c=>c.id===e.route.foes[e.stage]);const factor=(e.route.factor+Math.min(gameState.wins,4)*.025)*(e.nextThreat||1);e.nextThreat=1;e.enemy={...c,stats:Object.fromEntries(Object.entries(c.stats).map(([k,v])=>[k,Math.round(v*factor)])),hp:Math.round(c.stats.hp*factor)};e.log.push(`Encounter ${e.stage+1}: ${c.name} appears.`);e.round=0;e.camp=false;e.effect='arrive';}
function damageFor(attacker,defender,multiplier=1){const advantage=ADVANTAGE[attacker.type]===defender.type?1.35:ADVANTAGE[defender.type]===attacker.type?.8:1;return Math.max(5,Math.round((attacker.stats.atk*.37-defender.stats.def*.1)*multiplier*advantage));}
function enemyIntent(e=expedition){
 if(!e)return null;const next=e.round+1;
 if(next%3===0)return {kind:'charge',name:'Charged attack',copy:'A heavy hit is coming. Brace or switch to a resistant companion.',multiplier:1.85};
 if(e.stage>=1&&next%4===0)return {kind:'guard',name:'Guarding stance',copy:'The next hit deals less damage. Recover energy or use berries.',multiplier:.65};
 return {kind:'strike',name:e.enemy.hp<e.enemy.stats.hp*.4&&e.mode!=='trail'?'Enraged strike':'Quick strike',copy:'A direct attack. Build energy or exploit its element.',multiplier:e.enemy.hp<e.enemy.stats.hp*.4&&e.mode!=='trail'?1.3:1};
}
function battleAction(action){
 const e=expedition;if(!e||e.camp||e.storyScene||!['attack','skill','guard','heal'].includes(action))return;const a=e.members[e.active];if(!a||a.hp<=0)return;
 if(action==='skill'&&(a.cooldown>0||e.energy<3))return;if(action==='heal'&&(!e.heals||a.hp===a.stats.hp))return;
 const intent=enemyIntent(e);e.round++;e.totalTurns++;e.effect=action==='attack'||action==='skill'?'hit-enemy':action==='heal'?'healing':'bracing';
 // All surviving companions recover cooldowns, including on a finishing blow.
 e.members.forEach(c=>c.cooldown=Math.max(0,c.cooldown-1));
 if(action==='heal'){e.heals--;const restored=Math.min(a.stats.hp-a.hp,Math.round(a.stats.hp*.45));a.hp+=restored;e.log.push(`${a.name} restores ${restored} HP with trail berries.`);}
 else if(action==='guard'){e.guard=true;e.energy=Math.min(5,e.energy+2);e.log.push(`${a.name} braces. Team energy +2.`);}
 else{const burst=action==='skill',advantage=ADVANTAGE[a.type]===e.enemy.type;const damage=damageFor(a,e.enemy,(burst?1.9:1)*(intent.kind==='guard'?.4:1));e.enemy.hp=Math.max(0,e.enemy.hp-damage);if(burst){e.energy-=3;a.cooldown=2;}else e.energy=Math.min(5,e.energy+1);e.log.push(`${a.name} ${burst?'unleashes an elemental burst':'strikes'} for ${damage}${advantage?' · super effective':''}${intent.kind==='guard'?' · guarded':''}.`);}
 if(e.enemy.hp<=0){e.guard=false;e.log.push(`${e.enemy.name} yields.`);if(e.stage===e.route.foes.length-1){finishExpedition(true);return;}e.camp=true;renderBattle();return;}
 enemyTurn(intent);
}
function enemyTurn(intent){const e=expedition;if(!e)return;const a=e.members[e.active],damage=damageFor(e.enemy,a,intent.multiplier*(e.guard?.25:1));a.hp=Math.max(0,a.hp-damage);e.log.push(`${e.enemy.name}: ${intent.name.toLowerCase()} · ${damage} damage${e.guard?' · braced':''}.`);e.guard=false;if(!a.hp){const next=e.members.findIndex(c=>c.hp>0);if(next<0){finishExpedition(false);return;}e.log.push(`${a.name} rests. ${e.members[next].name} steps in.`);e.active=next;}renderBattle();}
function switchCompanion(index){const e=expedition;if(!e||e.camp||e.storyScene||index===e.active||!e.members[index]?.hp)return;const intent=enemyIntent(e);e.active=index;e.round++;e.totalTurns++;e.members.forEach(c=>c.cooldown=Math.max(0,c.cooldown-1));e.effect='arrive';e.log.push(`${e.members[index].name} takes the lead.`);enemyTurn(intent);}
function campChoice(choice){
 const e=expedition;if(!e?.camp||!applyTrailChoice(e,choice))return;
 e.stage++;makeOpponent();renderBattle();
}
function finishExpedition(won){const e=expedition;if(!e)return;let result;
 if(won){const ending=trailEpilogue(e),reward=e.route.reward+(e.bonusGems||0);gameState.wins++;gameState.gems+=reward;gameState.routeWins??={};gameState.routeWins[e.mode]=(gameState.routeWins[e.mode]||0)+1;saveGame();result={won:true,name:e.route.name,reward,ending,turns:e.totalTurns,standing:e.members.filter(c=>c.hp>0).length};announce(`${e.route.name} cleared. ${reward} demo gems earned.`);}
 else{result={won:false,name:e.route.name,turns:e.totalTurns,standing:0};announce('Your team returns to camp. Collection, training, and gems were kept.');}
 expedition=null;q('#trail-difficulty').disabled=false;render();renderBattle(result);
}
function renderBattle(result=null){
 const arena=q('#expedition-arena');if(!expedition){arena.innerHTML=result?`<div class="trail-result"><span class="result-medallion" aria-hidden="true">${result.won?'✦':'☾'}</span><p class="eyebrow">${escapeHTML(result.name)}</p><h3>${result.won?'The summit is yours.':'The trail will be here.'}</h3><p>${result.won?`+${result.reward} demo gems · ${result.turns} turns · ${result.standing} companions standing`:'No collection or gems were lost. Read enemy intentions and try a new lineup.'}</p>${result.ending?`<p class="story-epilogue">${escapeHTML(result.ending)}</p>`:""}<button id="explore-again">Explore again</button></div>`:'<div class="trail-empty"><span aria-hidden="true">✧</span><h3>Choose your trail.</h3><p>Three companions. Shared energy. Visible enemy intentions. A camp decision between encounters. Start in Moonwood, then take on the summit.</p></div>';q('#explore-again')?.addEventListener('click',startExpedition);return;}
 if(expedition.storyScene){renderTrailPrologue(arena,expedition);return;}
 const e=expedition,a=e.members[e.active],enemy=e.enemy,intent=enemyIntent(e),advantage=ADVANTAGE[a.type]===enemy.type,resistant=ADVANTAGE[enemy.type]===a.type;
 const progress=`<div class="trail-progress" aria-label="Trail progress">${e.route.foes.map((id,i)=>`<span class="${i<e.stage?'complete':i===e.stage?'current':''}" aria-label="Encounter ${i+1}${i<e.stage?' complete':i===e.stage?' current':''}">${i<e.stage?'✓':i===e.route.foes.length-1?'✦':i+1}</span>`).join('')}</div>`;
 if(e.camp){renderTrailCamp(arena,e,progress);return;}
 arena.innerHTML=`<div class="arena-top"><span>${e.route.name} · Encounter ${e.stage+1} / ${e.route.foes.length}</span><span>Turn ${e.totalTurns+1} · ${e.mode==='trail'?'Explorer':e.mode==='veteran'?'Veteran':'Eclipse'}</span></div>${progress}<div class="enemy-intent ${intent.kind}"><span class="intent-symbol" aria-hidden="true">${intent.kind==='charge'?'✹':intent.kind==='guard'?'⬡':'✧'}</span><div><strong>Next: ${intent.name}</strong><p>${intent.copy}</p></div></div><div class="combatants ${e.effect}"><div class="combatant ally"><p>${a.name} <small>Lv ${gameState.levels[a.id]||1} · ${a.type}</small></p><div class="combat-art" aria-hidden="true">${creatureArtwork(a.id)}</div><meter min="0" max="${a.stats.hp}" value="${a.hp}">${a.hp} HP</meter><span>${a.hp} / ${a.stats.hp} HP</span></div><span class="versus" aria-hidden="true">✦</span><div class="combatant enemy"><p>${enemy.name} <small>${enemy.type}${e.stage===e.route.foes.length-1?' · Trail guardian':''}</small></p><div class="combat-art" aria-hidden="true">${creatureArtwork(enemy.id)}</div><meter min="0" max="${enemy.stats.hp}" value="${enemy.hp}">${enemy.hp} HP</meter><span>${enemy.hp} / ${enemy.stats.hp} HP</span></div></div><p class="matchup ${advantage?'strong':resistant?'weak':''}">${advantage?'Element advantage · 35% stronger':resistant?'Element resistance · 20% weaker':'Neutral matchup · read the next move'}</p><div class="team-energy"><span>Team energy</span><div aria-label="${e.energy} of 5 energy">${Array.from({length:5},(_,i)=>`<i class="${i<e.energy?'filled':''}"></i>`).join('')}</div><strong>${e.energy}/5</strong></div><div class="battle-actions"><button data-battle="attack">Strike <small>+1 energy</small></button><button data-battle="skill" ${a.cooldown||e.energy<3?'disabled':''}>${a.cooldown?`Burst · ${a.cooldown} ${a.cooldown===1?'turn':'turns'}`:'Elemental burst'} <small>3 energy</small></button><button data-battle="guard">Brace <small>+2 energy · 75% protection</small></button><button data-battle="heal" ${!e.heals||a.hp===a.stats.hp?'disabled':''}>Berries · ${e.heals} <small>Restore 45% HP</small></button></div><div class="team-switch" aria-label="Switch active companion">${e.members.map((c,i)=>`<button data-switch="${i}" ${i===e.active||!c.hp?'disabled':''}>${c.name} · ${c.hp} HP${ADVANTAGE[c.type]===enemy.type?' · Advantage':''}</button>`).join('')}</div><p class="battle-tip">Bursts spend shared energy. Bracing protects against a charged attack. Switching uses a turn.</p><ol class="battle-log" aria-live="polite" aria-label="Battle log">${e.log.slice(-4).map(line=>`<li>${escapeHTML(line)}</li>`).join('')}</ol><button class="secondary" id="retreat-expedition">Return to camp</button>`;
 arena.querySelectorAll('[data-battle]').forEach(b=>b.addEventListener('click',()=>battleAction(b.dataset.battle)));arena.querySelectorAll('[data-switch]').forEach(b=>b.addEventListener('click',()=>switchCompanion(Number(b.dataset.switch))));q('#retreat-expedition').addEventListener('click',()=>{expedition=null;q('#trail-difficulty').disabled=false;render();renderBattle();announce('Returned to camp. Your collection was kept.');});
}
