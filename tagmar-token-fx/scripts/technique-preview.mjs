import {MODULE_ID as ns} from './core.mjs';
import {penaltyTotal} from './resistance-penalties.mjs';
import {previewShots,techniqueKind} from './ranged-techniques.mjs';
import {previewCharge} from './charge-techniques.mjs';
import {strikeEntries,unavailable} from './strike-effects.mjs';
import {movementEntries} from './movement-techniques.mjs';
import {movementPenalty} from './embedded-arrows.mjs';
import {positionPreview} from './position-techniques.mjs';
import {readColumns} from './reading-techniques.mjs';
import {stanceFor} from './stance-techniques.mjs';
import {guardFor,guardEntry} from './reaction-techniques.mjs';
import {techniqueDetail} from './technique-summary.mjs';

const techniqueFlags=['combatReaction','combatStance','combatReading','movementControl','environment','combatEnergy','strikeEffect','embeddedArrows','hitTimer'];
const signed=n=>n>0?'+'+n:String(n);
const weapon=i=>i.type==='Combate'&&i.system.tipo!=='MAG'&&!i.flags?.tagmarSync?.healingMode&&!i.flags?.tagmarSync?.healTarget&&!i.flags?.[ns]?.conjuredWeapon&&!unavailable(i);
const label=e=>e.name+' ('+signed(e.value)+')';
function collect(entries,columns,other){
 for(const e of entries){
  if(!e.value)continue;
  if(!e.degree)columns.push(e);
  else other.push(label(e)+(e.degree==='damage'?' em níveis de dano':' em níveis de resultado'));
 }
}

// Consulta somente. Nunca prepara, consome ou grava um modificador.
function attack(a,item,marked,manual){
 const pos=marked&&item?positionPreview(item,marked):null;
 const target=pos?.target??marked,b=target?.actor;
 const columns=[],other=[];
 if(pos?.adjust)columns.push({name:pos.info.join(' · '),value:pos.adjust});
 readColumns(a,b,columns);
 const stance=stanceFor(a,b,false,null,columns,manual);
 if(stance.flat)other.push('Dano '+signed(stance.flat)+' em pontos');
 if(stance.steps)other.push('Dano '+signed(stance.steps*25)+'%');
 const guard=target&&guardFor(a,target);
 if(guard)columns.push(guardEntry(guard));
 let prepared=false;
 if(item){
  const shots=previewShots(item),charge=previewCharge(item,techniqueKind);
  prepared=!!(shots.length||charge.length);
  collect([...strikeEntries(item),...movementEntries(item,target),...charge,...shots],columns,other);
  if(shots.length)other.push('Próximo disparo · '+shots.map(e=>e.name).join(', '));
  if(charge.length)other.push(charge[0].name+' · '+charge[0].note);
 }
 return {item,columns,other,prepared};
}

function skill(item){
 const columns=[],other=[];
 const p=movementPenalty(item);
 if(p)columns.push({name:'Disparo Certeiro',value:-p});
 collect(strikeEntries(item),columns,other);
 return {item,columns,other};
}
const key=p=>JSON.stringify([p.columns.map(label),p.other]);
export function adjustmentPreview(actor,kind,manual,chosen){
 const effects=[],techniques=[],extra=[];
 const combat=kind==='combat';
 let skillSpecific=false;
 for(const e of actor.effects??[]){
  if(e.disabled||e.isSuppressed)continue;
  const f=e.flags?.[ns]??{};
  // Cada ajuste geral já participa da rolagem pelo penaltyTotal do sistema.
  const value=-penaltyTotal({effects:[e]},kind);
  if(value)(techniqueFlags.some(k=>f[k])?techniques:effects).push({name:e.name,value});
  if(f.embeddedArrows||f.strikeEffect)skillSpecific=true;
  if(!combat)continue;
  if(f.sequenceDefense||f.occupiedSpace||f.movementControl||f.strikeEffect){
    const fields={'system.d_ativa.valor':'Defesa ativa','system.d_passiva.valor':'Defesa passiva','system.iniciativa':'Iniciativa','system.vb':'VB','system.vbe':'Voo'};
    const changes=(e.changes??[]).filter(c=>fields[c.key]).map(c=>fields[c.key]+' '+(Number(c.mode)===1?'×'+c.value:Number(c.mode)===5?'= '+c.value:signed(Number(c.value))));
    if(changes.length)extra.push(e.name+' · '+changes.join(', '));
  }
  const t=f.combatReaction??f.combatStance??f.combatEnergy??f.environment;
  if(t&&game.combat?.started&&t.combat===game.combat.id&&(!t.end||game.combat.round<t.end)&&
    (t.persistent||t.round==null||t.round===game.combat.round)){
    const detail=techniqueDetail(t,actor);
    extra.push(e.name+(detail?' · '+detail:''));
  }
 }
 const items=Array.from(actor.items??[]);
 let choices=[];
 if(combat){
  const targets=Array.from(game.user?.targets??[]).filter(t=>t.actor);
  const target=targets.length===1?targets[0]:null;
  const weapons=items.filter(weapon);
  choices=(weapons.length?weapons:[null]).map(w=>attack(actor,w,target,manual));
 }else if(skillSpecific){
  choices=items.filter(i=>i.type==='Habilidade').map(skill);
 }
 const varies=choices.length>1&&choices.some(p=>key(p)!==key(choices[0]));
 const selected=choices.find(p=>p.item?.id===chosen)??choices.find(p=>p.prepared)??choices.find(p=>p.columns.length||p.other.length)??choices[0];
 if(selected){
  techniques.push(...selected.columns);
  extra.unshift(...selected.other);
 }
 return {effects,techniques,extra,choices:varies?choices.map(p=>p.item):[],selected:selected?.item};
}
