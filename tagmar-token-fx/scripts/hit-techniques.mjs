import {techniqueKind} from './technique-identity.mjs';
import {reactionNames,reactionRows,reactionFields,reactionSummary,isReaction,validReaction} from './reaction-profiles.mjs';
import {strikeNames,strikeRows,strikeFields,validStrike,strikeSummary,strikeRule,strikeExtras,moves} from './strike-profiles.mjs';
import {MODULE_ID as ns} from './core.mjs';

export const hitNames=new Map([
  ...strikeNames,...reactionNames,
  ['dano agravado','aggravate'],['golpe letal','lethal'],['brutalizar','brutal'],
  ['forca interior','inner'],['combate nao letal','subdue'],['pugilato','boxing']
]);
const esc=s=>foundry.utils.escapeHTML(String(s??''));
const flag=item=>item?.flags?.[ns]?.rangedTechnique;
const fold=s=>String(s??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
const nameKind=item=>techniqueKind(item)??hitNames.get(fold(item.name).replace(/^tecnicas de combate\s*[-–]\s*/,''))
  ??hitNames.get(fold(item.flags?.tagmarSync?.sourceName));
const thresholds=[1,3,5,7,9];
export function hitRows(kind){
  if(isReaction(kind))return reactionRows(kind);
  if(strikeRows(kind))return strikeRows(kind);
  switch(kind){
    case 'aggravate':return [{level:1,minimum:50,extra:25}];
    case 'lethal':return [{level:1,minimum:50,extra:25,follow:true,carry:true}];
    case 'brutal':return [{level:1,useFA:true,limit:0,rate:1}];
    case 'subdue':return thresholds.map((level,i)=>({level,floor:-20-i*5}));
    case 'inner':return [1,2,4,6,8,10].map((level,i)=>({level,flat:4+2*i,skill:4+2*i,penalty:-Math.max(i,1),turns:1,hours:2}));
    case 'boxing':return thresholds.map((level,i)=>({level,stun:[0,0,0,1,2][i],rfBonus:0}));
  }
}
const fields={
  minimum:['Dano mínimo (%)',0,500,25],extra:['Acréscimo (%)',0,300,25],
  follow:['Usar os valores de Dano Agravado da ficha'],carry:['Passar o excedente da EH para a EF'],
  useFA:['Somar a FA ao limite de colunas'],limit:['Limite base',0,100],rate:['Dano por coluna',0,100],
  flat:['Bônus no dano',-100,100],skill:['Bônus em habilidade',-100,100],penalty:['Penalidade em colunas',-100,0],
  turns:['Rodadas de penalidade',0,100],hours:['Horas após habilidade',0,100],
  floor:['Limite negativo de EF',-1000,0],stun:['Rodadas sem atacar',0,100],rfBonus:['Ajuste na FA do teste',-100,100]
};
const help={
  aggravate:'O acréscimo sobe o dano na tabela. Exemplo: 50% passa para 75% com acréscimo de 25%.',
  lethal:'Os valores abaixo também servem quando não há Dano Agravado ativo na ficha.',
  brutal:'Cada coluna cedida reduz a coluna de ataque e soma pontos ao dano se o golpe acertar.',
  subdue:'Use o botão não letal no cartão. Dentro do limite, a vítima fica inconsciente com EF zero.',
  inner:'Em combate a penalidade começa na rodada seguinte. Em habilidade começa após o teste. Combine a corrida curta com o mestre.',
  boxing:'A partir de uma rodada, a vítima testa RF contra a FA da técnica uma vez por sequência ao sofrer dano.'
};
const keys=kind=>Object.keys(hitRows(kind)?.[0]??{}).filter(k=>k!=='level');
export function hitFields(kind,r){
  if(isReaction(kind))return reactionFields(kind,r);
  if(!help[kind])return strikeFields(kind,r);
  const row={...hitRows(kind)[0],...r};
  const html=keys(kind).map(k=>{
    const [label,min,max,step=1]=fields[k];
    return min===undefined?'<label class="check"><input name="'+k+'" type="checkbox" '+(row[k]?'checked':'')+'>'+label+'</label>':
      '<label>'+label+'<input type="number" name="'+k+'" value="'+esc(row[k])+'" min="'+min+'" max="'+max+'" step="'+step+'" required></label>';
  });
  return html.join('')+'<small>'+esc(help[kind])+'</small>';
}
export function readHit(kind,root){
  return Object.fromEntries(keys(kind).map(k=>{
    const el=root.querySelector('[name="'+k+'"]');
    return [k,el.type==='checkbox'?el.checked:el.valueAsNumber];
  }));
}
export function validHit(kind,row){
  if(isReaction(kind))return validReaction(kind,row);
  if(strikeRows(kind))return validStrike(kind,row);
  return keys(kind).every(k=>{
    const [,min,max,step=1]=fields[k],v=row[k];
    return min===undefined?typeof v==='boolean':Number.isInteger(v)&&v>=min&&v<=max&&v%step===0;
  });
}
export function hitSummary(r){
  if(reactionSummary(r))return reactionSummary(r);
  if(strikeSummary(r))return strikeSummary(r);
  if(r.floor!==undefined)return 'até '+r.floor+' EF';
  if(r.rate!==undefined)return 'limite '+(r.useFA?'FA + ':'')+r.limit+' · '+r.rate+' por coluna';
  if(r.minimum!==undefined)return (r.follow?'Dano Agravado da ficha':r.minimum+'% ou mais · +'+r.extra+'%')+(r.carry?' · excedente na EF':'');
  if(r.flat!==undefined)return 'Dano '+(r.flat>=0?'+':'')+r.flat+' · Penalidade '+r.penalty;
}
function learned(actor,kind){
  const technique=actor?.items?.find?.(i=>i.type==='Tecnica_Combate'&&i.system.nivel>0&&flag(i)?.enabled!==false&&nameKind(i)===kind);
  if(!technique)return;
  const rows=flag(technique)?.levels??hitRows(kind);
  return rows.filter(r=>r.level<=technique.system.nivel&&validHit(kind,r)).sort((a,b)=>b.level-a.level)[0];
}
export function nonLethal(actor){return learned(actor,'subdue')?.floor}
export function hitFor(item,kind,row,fa,group,spent,move){
  if(strikeRows(kind))return strikeRule(item,kind,row,fa,learned(item.actor,"aggravate"),move);
  switch(kind){
    case 'aggravate':case 'lethal':{
      const source=row.follow&&learned(item.actor,'aggravate')||row;
      return {minimum:source.minimum,extra:source.extra,carry:!!row.carry};
    }
    case 'brutal':return {flat:spent*row.rate};
    case 'inner':return {flat:row.flat};
    case 'subdue':return {floor:row.floor};
    case 'boxing':return row.stun?{group,fa:fa+row.rfBonus,stun:row.stun}:undefined;
  }
}
export function hitDescription(hit){
  if(hit?.strike?.move)return " · "+moves[hit.strike.move]+" · substitui o dano";
  if(hit?.minimum!=null)return ' · +'+hit.extra+'% a partir de '+hit.minimum+'%'+(hit.carry?' · excedente na EF':'');
  if(hit?.flat!=null)return ' · Dano '+(hit.flat>=0?'+':'')+hit.flat;
  if(hit?.floor!=null)return ' · Sem matar até '+hit.floor+' EF';
  if(hit?.stun)return ' · RF contra FA '+hit.fa+' · '+hit.stun+' rodada(s)';
  return '';
}
export function hitExtras(item,kind,row,fa){
  if(strikeRows(kind))return strikeExtras(kind);
  if(kind==='brutal'){
    const cap=row.limit+(row.useFA?Math.max(0,fa):0);
    return '<label>Colunas a converter (0 a '+cap+')<input type="number" name="spent" min="0" max="'+cap+'" step="1" required value="'+cap+'"></label><strong data-conversion></strong>';
  }
  if(kind==='inner'){
    const skills=item.actor.items.filter(w=>w.type==='Habilidade');
    skills.sort((a,b)=>Number(['FOR','FIS'].includes(b.system.ajuste?.atributo))-Number(['FOR','FIS'].includes(a.system.ajuste?.atributo))||a.name.localeCompare(b.name));
    return '<label>Usar em<select name="skill"><option value="">Ataque corpo a corpo</option>'+
      skills.map(w=>'<option value="'+esc(w.id)+'">'+esc(w.name)+' · '+esc(w.system.ajuste?.atributo)+'</option>').join('')+
      '</select></label><small>Habilidades de Força ou Físico aparecem primeiro. Após o uso, '+row.penalty+' por '+row.turns+' rodada(s) ou '+row.hours+' h para habilidade.</small>';
  }
  return '';
}
export function updateHitPreview(root,row){
  const spent=root.querySelector('[name=spent]');
  if(spent){
    const update=()=>{root.querySelector('[data-conversion]').textContent=spent.validity.valid?
      'Coluna −'+spent.value+' · Dano +'+spent.valueAsNumber*row.rate:'Confira a quantidade de colunas.'};
    spent.oninput=update;update();
  }
  const skill=root.querySelector('[name=skill]');
  if(skill){
    const update=()=>{root.querySelector('[data-attack]').style.display=skill.value?'none':'grid'};
    skill.onchange=update;update();
  }
}

const state=e=>e.flags?.[ns]?.hitTimer;
const combatFor=actor=>game.combat?.started&&game.combat.combatants.some(c=>c.actor?.uuid===actor.uuid)?game.combat:null;
const changes=value=>['Combat','Skill'].map(k=>({key:'system.tagmarFx'+k+'Adjustment',mode:2,value:String(value),priority:20}));
const clock=()=>game.time.worldTime;
const format=t=>t.stun?'Pugilato · Sem atacar':(t.waiting?'Força Interior · Próxima rodada':'Força Interior · Colunas '+t.value);
async function addTimer(actor,t,img){
  const existing=actor.effects.find(e=>state(e)?.key===t.key);
  const data={name:format(t),img,flags:{[ns]:{hitTimer:t}},changes:t.stun||t.waiting?[]:changes(t.value)};
  if(existing)await existing.update({...data,disabled:false});
  else await actor.createEmbeddedDocuments('ActiveEffect',[data]);
}
export async function fatigue(item,row,skill=false){
  const actor=item.actor,combat=combatFor(actor);
  if(!row.penalty||!(skill?row.hours:row.turns))return;
  const t={key:skill?'innerSkill':'innerCombat',value:row.penalty,waiting:!skill,stun:false};
  if(skill)t.ends=clock()+row.hours*3600;
  else if(combat)Object.assign(t,{combat:combat.id,start:combat.round+1,until:combat.round+1+row.turns});
  else return ui.notifications.info('Força Interior · Fora de combate, aplique '+row.penalty+' na rodada seguinte.');
  await addTimer(actor,t,item.img);
}
export function fatigueValue(actor){
  return actor.effects.reduce((sum,e)=>{
    const t=state(e);
    return !t||t.waiting||t.stun||e.disabled||e.isSuppressed?sum:sum+t.value;
  },0);
}
const resolved=new Map();
export async function afterDamage(actor,hit,subdued){
  if(subdued){
    if(CONFIG.statusEffects.some(status=>status.id==='unconscious'))await actor.toggleStatusEffect('unconscious',{active:true});
    else if(!actor.effects.some(e=>e.flags?.[ns]?.subdued))await actor.createEmbeddedDocuments('ActiveEffect',[
      {name:'Inconsciente · Combate Não Letal',img:'icons/svg/unconscious.svg',flags:{[ns]:{subdued:true}}}
    ]);
  }
  if(!hit?.group||!Number.isInteger(hit.stun)||hit.stun<1||!Number.isInteger(hit.fa))return;
  const key=hit.group+'-'+actor.uuid;
  if(resolved.has(key))return;
  resolved.set(key,true);if(resolved.size>512)resolved.delete(resolved.keys().next().value);
  const result=await actor._rollResistencia(hit.fa,'Física');
  if(result?.success!==false)return;
  const combat=combatFor(actor);
  ui.notifications.info(esc(actor.name)+' · Pugilato · Sem atacar por '+hit.stun+' rodada(s).');
  if(combat)await addTimer(actor,{key:'boxing',combat:combat.id,stun:true,until:combat.round+hit.stun},'icons/svg/daze.svg');
}
const pending=new WeakSet();
async function tick(actor,combat,end=false){
  if(!actor?.isOwner||game.users.activeGM&&game.users.activeGM.id!==game.user.id)return;
  for(const effect of actor.effects){
    const t=state(effect);
    if(!t||pending.has(effect)||t.combat!==combat?.id)continue;
    pending.add(effect);
    try{
      if(end||(combat?!combat.round||combat.round>=t.until:clock()>=t.ends))await effect.delete();
      else if(t.waiting&&combat?.round>=t.start){
        const next={...t,waiting:false};
        await effect.update({name:format(next),changes:changes(t.value),['flags.'+ns+'.hitTimer']:next});
      }
    }catch(error){console.warn('Tagmar · Duração da técnica',error)}
    finally{pending.delete(effect)}
  }
}
if(globalThis.Hooks?.on){
  const round=(combat,end)=>{for(const actor of new Set(combat.combatants.map(c=>c.actor)))void tick(actor,combat,end)};
  Hooks.on('updateCombat',(c,delta)=>{if('round' in delta)round(c,false)});
  Hooks.on('deleteCombat',c=>round(c,true));
  Hooks.on('deleteCombatant',c=>{if(c.parent)void tick(c.actor,c.parent,true)});
  const timed=new Set();
  function remember(effect){if(state(effect)?.ends)timed.add(effect.parent)}
  Hooks.on('createActiveEffect',remember);
  Hooks.on('updateActiveEffect',remember);
  Hooks.on('canvasReady',()=>{
    timed.clear();
    for(const a of new Set([...game.actors,...canvas.tokens.placeables.map(t=>t.actor)])){
      if(!a?.effects)continue;
      for(const effect of a.effects){
        const t=state(effect);if(!t)continue;
        if(t.combat){
          const c=game.combats.get(t.combat);
          void tick(a,c??{id:t.combat},!c);
        }else remember(effect);
      }
    }
    for(const a of timed)void tick(a);
  });
  Hooks.on('updateWorldTime',()=>{
    for(const a of timed){
      if(a.effects.some(e=>state(e)?.ends))void tick(a);
      else timed.delete(a);
    }
  });
}
