import {isReaction} from './reaction-profiles.mjs';
import {prepareReaction} from './reaction-techniques.mjs';
import {selfDamage,disarmCard} from './strike-effects.mjs';
import {MODULE_ID as ns} from './core.mjs';
import {hitNames,hitRows,hitFields,readHit,validHit,hitSummary,hitFor,hitDescription,hitExtras,updateHitPreview,fatigue} from './hit-techniques.mjs';

export const sequenceNames=new Map([
  ...hitNames,
  ['golpe duplo','doubleBlow'],['retalhar','rend'],['ambidestria','dualWield'],
  ['ataques multiplos','multiAttack'],['golpe giratorio','whirl']
]);
const kinds=new Set(sequenceNames.values());
export const isSequence=kind=>kinds.has(kind);
const saved=item=>item.flags?.[ns]?.rangedTechnique;
const escape=value=>foundry.utils.escapeHTML(String(value??''));
const signed=n=>n>0?'+'+n:String(n);
const fold=s=>String(s??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
const strike=()=>({column:0,degree:0,damage:0,factor:1});
const base=(level,count)=>({level,shared:true,stop:false,defense:0,rounds:1,note:'',strikes:Array.from({length:count},strike)});
const range=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
const maximum=30;
const levelOf=(item,kind)=>Math.max(['multiAttack','waterFight','airFight'].includes(kind)?1:0,Number(item.system.nivel)||0);
const eligible=w=>w.type==='Combate'&&w.system.tipo!=='MAG'&&!w.flags?.tagmarSync?.healingMode&&!w.flags?.tagmarSync?.healTarget&&!w.flags?.[ns]?.conjuredWeapon;

// Algumas fichas reúnem várias idades ou formas na mesma descrição.
function numberOfAttacks(item){
  const match=s=>[...fold(s).matchAll(/ataques multiplos\s*\(\s*(\d+)\s*\)/g)].map(m=>Number(m[1]));
  const direct=match(item.name)[0];
  if(range(direct,1,maximum))return direct;
  const text=String(item.actor?.system.descricao??'').replace(/&[uU]acute;/g,'ú').replace(/&nbsp;/gi,' ').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ');
  const counts=[...new Set(match(text))];
  return counts.length===1&&range(counts[0],1,maximum)?counts[0]:null;
}
export function sequenceDefaults(item,kind){
  const profiles=hitRows(kind);
  if(profiles)return profiles.map((r,i)=>{
    const defaults=base(r.level,kind==='boxing'?[1,2,2,2,3][i]:1);
    if(kind==='pin'){
      const suffix=fold(item?.name).match(/\[(facil|medio|dificil|muito dificil|absurdo|impossivel)\]/)?.[1];
      if(suffix)r.escapeRank=['facil','medio','dificil','muito dificil','absurdo','impossivel'].indexOf(suffix)+1;
    }
    if(kind==='boxing'){
      defaults.strikes.forEach((s,j)=>s.damage=[[1],[0,0],[0,1],[1,1],[1,1,0]][i][j]);
      defaults.note='Escolha o ataque desarmado. A RF é rolada ao aplicar o dano.';
    }
    return {...defaults,...r};
  });
  const row=base(1,2);
  switch(kind){
    case 'doubleBlow':
      row.strikes[1].degree=-2;
      row.note='Dois golpes com a mesma arma pesada, empunhada com as duas mãos.';break;
    case 'rend':
      row.strikes=[{...strike(),factor:2}];row.defense=-5;
      row.note='Combinação com Golpe Duplo. Uma rolagem para os dois golpes. No branco, os adversários podem usar Ataque Oportuno.';break;
    case 'dualWield':
      row.shared=false;row.note='Escolha um ataque por mão. Armas leves, médias ou combate desarmado.';break;
    case 'multiAttack':{
      const count=numberOfAttacks(item);
      row.shared=false;
      row.strikes=Array.from({length:count??2},strike);
      row.note='Escolha os ataques da criatura na mesma iniciativa. Confira os limites na ficha.';
      break;
    }
    case 'whirl':
      return [1,3,5,7,9].map((level,i)=>({...base(level,i+2),stop:true,
        note:'Indique a ordem dos oponentes ao redor. Combine o posicionamento com o mestre.'}));
    default:return [];
  }
  return [row];
}
const rowsFor=(item,kind)=>saved(item)?.levels?.length?saved(item).levels:sequenceDefaults(item,kind);
export const activeSequence=(item,kind)=>rowsFor(item,kind).filter(r=>r.level<=levelOf(item,kind)).sort((a,b)=>b.level-a.level)[0];
const valid=row=>range(row.level,1,100)&&range(row.rounds,1,100)&&range(row.defense,-100,100)&&
  Array.isArray(row.strikes)&&range(row.strikes.length,1,maximum)&&row.strikes.every(s=>
    range(s.column,-100,100)&&range(s.degree,-7,7)&&range(s.damage,-12,12)&&range(s.factor,1,10));
const input=(key,value,min,max)=>'<input type="number" name="'+key+'" min="'+min+'" max="'+max+'" step="1" required value="'+escape(value)+'">';
const styles= '.tg-chain,.tg-chain label,.tg-chain fieldset,.tg-chain [data-list]{display:grid;gap:8px;min-width:0;grid-template-columns:minmax(0,1fr)}'+
  '.tg-chain{max-height:calc(100dvh - 224px);overflow:auto;grid-auto-rows:max-content;padding:4px}'+
  '.tg-chain fieldset{padding:12px;margin:0;border:1px solid #987968;border-radius:6px}'+
  '.tg-chain summary{font-weight:bold;padding:6px 0;cursor:pointer}.tg-chain label{gap:4px;font-weight:bold}'+
  '.tg-chain input:not([type=checkbox]),.tg-chain select,.tg-chain textarea{min-width:0;max-width:100%;width:100%;margin:0;box-sizing:border-box;font-weight:normal}'+
  '.tg-chain textarea{font-family:inherit;resize:vertical;min-height:65px}.tg-chain .check{display:flex;align-items:center;gap:7px}'+
  '.tg-chain .pair,.tg-chain .line{display:grid;gap:9px;align-items:center;grid-template-columns:repeat(2,minmax(0,1fr))}'+
  '.tg-chain .line{grid-template-columns:38px repeat(4,minmax(0,1fr));text-align:center;font-size:0.92em;gap:6px}'+
  '.tg-chain [data-strikes]{display:grid;gap:6px}'+
  '.tg-chain [data-preview]{padding:10px;background:#8776ba22;border:1px solid #8776ba77;border-radius:5px}';
const styleRoot=app=>{
  const root=app.element.querySelector('.tg-chain'),style=document.createElement('style');
  style.textContent=styles;root.prepend(style);return root;
};
const field=(root,name)=>root.querySelector('[name="'+name+'"]');
const check=(name,on,label)=>'<label class="check"><input name="'+name+'" type="checkbox" '+(on?'checked':'')+'>'+label+'</label>';
const summary=row=>hitSummary(row)??(row.strikes.length+(row.strikes.length===1?' rolagem':' rolagens')+(row.stop?' · até errar':'')+(row.defense?' · Defesa '+signed(row.defense):''));
const describe=s=>'Coluna '+signed(s.column)+' · Resultado '+signed(s.degree)+' · Dano '+signed(s.damage*25)+'%'+(s.factor!==1?' · ×'+s.factor:'');

export async function editSequence(item,kind,advanced){
  let read;
  const answer=await foundry.applications.api.DialogV2.wait({
    window:{title:item.name+' · FX da técnica'},position:{width:492},rejectClose:false,
    content:'<div class="tg-chain tg-sequence">'+check('enabled',saved(item)?.enabled!==false,'Usar automação')+
      '<small>Vale o maior nível alcançado. Adicione uma faixa quando os ajustes mudarem.</small>'+
      (kind==='multiAttack'&&!saved(item)?.levels?.length&&!numberOfAttacks(item)?'<small>Confirme o número de ataques da criatura antes de salvar. A ficha não indica uma quantidade única.</small>':'')+
      '<div data-list></div><button type="button" data-add>+ Adicionar nível</button><div data-preview></div>'+
      '<button type="button" data-reset>Restaurar padrão</button></div>',
    render:(_e,app)=>{
      const root=styleRoot(app),box=root.querySelector('[data-list]'),on=field(root,'enabled');
      const sections=()=>[...box.children];
      function append(row,open){
        const d=document.createElement('details');d.open=open;
        const single=hitRows(kind)&&kind!=='boxing';
        const level='<label>Nível inicial'+input('level',row.level,1,100)+'</label>';
        const controls=single?level+hitFields(kind,row):hitFields(kind,row)+'<div class="pair">'+level+
          '<label>Máximo de rolagens'+input('count',row.strikes.length,1,maximum)+'</label></div>'+
          check('shared',row.shared,'Usar a mesma arma em todos os golpes')+check('stop',row.stop,'Interromper ao errar')+
          '<div class="line"><b>Golpe</b><b>Coluna</b><b>Resultado</b><b>Dano</b><b>Fator</b></div><div data-strikes></div>'+
          '<small>Resultado desloca a cor. Cada nível de dano vale 25%. O fator multiplica o dano comum. Para dois golpes simultâneos, use uma rolagem e fator 2.</small>'+
          '<div class="pair"><label>Ajuste de Defesa'+input('defense',row.defense,-100,100)+'</label>'+
          '<label>Duração em rodadas'+input('rounds',row.rounds,1,100)+'</label></div>';
        d.innerHTML='<summary></summary><fieldset>'+controls+
          '<label>Orientação para a mesa<textarea name="note">'+escape(row.note)+'</textarea></label>'+
          '<button type="button" data-remove>Remover nível</button></fieldset>';
        d.querySelector('[data-remove]').onclick=()=>{d.remove();refresh()};
        box.append(d);
        if(single)return;
        const list=d.querySelector('[data-strikes]'),count=field(d,'count');
        function resize(){
          const n=count.valueAsNumber;
          if(!range(n,1,maximum))return;
          while(list.children.length<n){
            const i=list.children.length,s=row.strikes[i]??strike(),line=document.createElement('div');line.className='line';
            line.innerHTML='<b>'+(i+1)+'º</b>'+input('column',s.column,-100,100)+input('degree',s.degree,-7,7)+input('damage',s.damage,-12,12)+input('factor',s.factor,1,10);
            for(const el of line.querySelectorAll('input'))el.setAttribute('aria-label',(i+1)+'º · '+({column:'Coluna',degree:'Resultado',damage:'Dano',factor:'Fator'})[el.name]);
            list.append(line);
          }
          [...list.children].forEach((line,i)=>{line.style.display=i<n?'':'none';for(const el of line.querySelectorAll('input'))el.disabled=i>=n});
        }
        count.oninput=resize;resize();
      }
      function collect(d){
        const number=k=>field(d,k).valueAsNumber;
        if(!field(d,'count'))return {...base(number('level'),1),...readHit(kind,d),note:field(d,'note').value};
        return {...readHit(kind,d),level:number('level'),shared:field(d,'shared').checked,stop:field(d,'stop').checked,defense:number('defense'),
          rounds:number('rounds'),note:field(d,'note').value,strikes:[...d.querySelector('[data-strikes]').children].slice(0,number('count')).map(line=>
            Object.fromEntries([...line.querySelectorAll('input')].map(el=>[el.name,el.valueAsNumber])))};
      }
      function refresh(){
        const rows=sections().map(collect),seen=new Set();
        let ok=rows.length>0;
        sections().forEach((d,i)=>{
          const r=rows[i];d.querySelector('summary').textContent='Nível '+(r.level||'—')+' · '+summary(r);
          d.querySelector('[data-remove]').disabled=rows.length===1;
          if(!valid(r)||!validHit(kind,r)||field(d,'count')?.validity.valid===false||seen.has(r.level))ok=false;
          seen.add(r.level);
        });
        rows.sort((a,b)=>a.level-b.level);
        const current=rows.findLast(r=>r.level<=levelOf(item,kind));
        root.querySelector('[data-preview]').textContent=!ok?'Confira os números e não repita níveis.':!on.checked?'Automação desligada.':
          !current?'Ainda sem ajuste neste nível.':'Prévia · Nível '+current.level+' · '+summary(current);
        app.element.querySelector('[data-action=save]').disabled=!ok;
        root.querySelector('[data-add]').disabled=!ok||rows.at(-1)?.level>=100;
        return ok?{kind,enabled:on.checked,levels:rows}:false;
      }
      function fill(rows){
        box.replaceChildren();const cur=rows.findLast(r=>r.level<=levelOf(item,kind))??rows[0];
        rows.forEach(r=>append(r,r===cur));refresh();
      }
      root.oninput=refresh;
      root.querySelector('[data-add]').onclick=()=>{
        const last=refresh().levels.at(-1);sections().forEach(d=>d.open=false);
        append({...last,level:last.level+1},true);refresh();field(box.lastChild,'level').focus();
      };
      root.querySelector('[data-reset]').onclick=()=>{on.checked=true;fill(sequenceDefaults(item,kind))};
      fill(rowsFor(item,kind));read=refresh;
    },
    buttons:[{action:'save',label:'Salvar',default:true,callback:()=>read()},
      {action:'advanced',label:'Editor avançado',callback:()=> 'advanced'},
      {action:'cancel',label:'Cancelar',callback:()=>false}]
  });
  if(answer==='advanced')return advanced();
  if(answer&&item.isOwner)await item.setFlag(ns,'rangedTechnique',answer);
}

const running=new WeakSet();
const option=(key,label,selected=false)=>'<option value="'+escape(key)+'" '+(selected?'selected':'')+'>'+escape(label)+'</option>';
const hit=color=>['amarelo','laranja','vermelho','azul','roxo','cinza'].includes(color);
const flag=effect=>effect.flags?.[ns]?.sequenceDefense;
async function applyDefense(item,row){
  const actor=item.actor,combat=game.combat;
  if(!row.defense||!combat?.started||!combat.combatants.some(c=>c.actor?.uuid===actor.uuid))return;
  const current=actor.effects.find(e=>flag(e)?.item===item.id&&flag(e).combat===combat.id);
  const data={name:item.name+' · Defesa '+signed(row.defense),img:item.img,origin:item.uuid,
    flags:{[ns]:{sequenceDefense:{item:item.id,combat:combat.id,until:combat.round+row.rounds}}},
    // A duração é controlada por rodada abaixo. Evita duas exclusões no Foundry 14.
    changes:['d_ativa','d_passiva'].map(k=>({key:'system.'+k+'.valor',mode:2,value:String(row.defense),priority:20}))};
  if(current)await current.update({...data,disabled:false});
  else await actor.createEmbeddedDocuments('ActiveEffect',[data]);
}
function expire(combat,actors,end){
  if(game.users.activeGM&&game.users.activeGM.id!==game.user.id)return;
  for(const actor of new Set(actors.filter(Boolean))){
    if(!actor.isOwner)continue;
    const ids=actor.effects.filter(e=>{
      const f=flag(e);
      return f?.combat===combat.id&&(end||!combat.round||combat.round>=f.until);
    }).map(e=>e.id);
    if(ids.length)actor.deleteEmbeddedDocuments('ActiveEffect',ids).catch(e=>console.warn('Tagmar · Defesa da sequência',e));
  }
}
if(globalThis.Hooks?.on){
  Hooks.on('updateCombat',(combat,c)=>{if('round' in c)expire(combat,combat.combatants.map(row=>row.actor),false)});
  Hooks.on('deleteCombat',combat=>expire(combat,combat.combatants.map(row=>row.actor),true));
  Hooks.on('deleteCombatant',c=>{if(c.parent&&c.actor)expire(c.parent,[c.actor],true)});
}

async function chooseSequence(item,kind,row,fa){
  const weapons=item.actor.items.filter(eligible);
  if(kind==='boxing')weapons.sort((a,b)=>Number(b.system.tipo==='CD')-Number(a.system.tipo==='CD'));
  if(!weapons.length&&kind!=='inner')return ui.notifications.info('Adicione uma arma ou ataque natural à ficha.');
  const targets=[...game.user.targets].filter(t=>t.actor);
  const ambiguous=kind==='multiAttack'&&!saved(item)?.levels?.length&&!numberOfAttacks(item);
  const count=row.strikes.length;
  const initial=kind==='whirl'&&targets.length?Math.min(count,targets.length):count;
  const weaponSelect=i=>'<label>Ataque<select name="weapon">'+weapons.map((w,j)=>option(w.id,w.name,i===j)).join('')+'</select></label>';
  const inBattle=game.combat?.started&&game.combat.combatants.some(c=>c.actor?.uuid===item.actor.uuid);
  let read;
  return foundry.applications.api.DialogV2.wait({
    window:{title:item.name+' · '+(count===1?'Usar técnica':'Sequência')},position:{width:464},rejectClose:false,
    content:'<div class="tg-chain tg-combo"><div data-preview>Nível '+row.level+' · '+summary(row)+
      (row.defense?' por '+row.rounds+' rodada(s)'+(inBattle?'':' · fora do combate, aplique a Defesa em mesa'):'')+'</div>'+
      (row.note?'<span>'+escape(row.note)+'</span>':'')+
      hitExtras(item,kind,row,fa)+'<div data-attack style="display:grid;gap:8px">'+
      (ambiguous?'<small>Quantidade indefinida na ficha. Escolha agora ou salve no FX.</small>':'')+
      '<label>Quantas rolagens?<select name="rolls">'+Array.from({length:ambiguous?maximum:count},(_,i)=>option(i+1,i+1,i+1===initial)).join('')+'</select></label>'+
      (row.shared?weaponSelect(0):'')+
      '<small>'+(targets.length?'Escolha entre os tokens marcados. Cada golpe usa a defesa do seu alvo.':'Sem alvos marcados. Vale a defesa informada na ficha.')+'</small>'+
      '<div data-list></div></div></div>',
    render:(_e,app)=>{
      const root=styleRoot(app),box=root.querySelector('[data-list]'),n=field(root,'rolls');
      function resize(){
        while(box.children.length<Number(n.value)){
          const i=box.children.length,s=row.strikes[i]??strike(),line=document.createElement('fieldset');
          line.innerHTML='<legend>'+(i+1)+'º golpe</legend><div class="'+(!row.shared&&targets.length?'pair':'')+'">'+
            (row.shared?'':weaponSelect(kind==='dualWield'?i:0))+
            (targets.length?'<label>Alvo<select name="target">'+targets.map((t,j)=>option(t.id,t.name,j===(kind==='whirl'||kind==='multiAttack'?i%targets.length:0))).join('')+'</select></label>':'')+
            '</div><small>'+describe(s)+'</small>';
          box.append(line);
        }
        [...box.children].forEach((line,i)=>line.style.display=i<Number(n.value)?'':'none');
      }
      if(count===1&&!ambiguous)n.parentElement.style.display='none';
      if(!weapons.length&&field(root,'skill'))field(root,'skill').selectedIndex=1;
      n.onchange=resize;resize();updateHitPreview(root,row);
      read=()=>field(root,'skill')?.value?{skill:field(root,'skill').value}:[...box.children].slice(0,Number(n.value)).map((line,i)=>({
        move:field(root,"move")?.value,spent:field(root,'spent')?.valueAsNumber??0,
        id:field(row.shared?root:line,'weapon').value,target:targets.find(t=>t.id===field(line,'target')?.value),strike:row.strikes[i]??strike()
      }));
    },
    buttons:[{action:'attack',label:kind==='inner'?'Usar':'Atacar',default:true,callback:()=>read()},
      {action:'cancel',label:'Cancelar',callback:()=>false}]
  });
}
export async function runSequence(item,kind,fa=Number(item.system.fa)||0){
  const actor=item.actor;
  if(!actor||!item.isOwner||running.has(actor))return;
  running.add(actor);
  try{
    const row=activeSequence(item,kind);
    if(!row||!valid(row)||!validHit(kind,row))return ui.notifications.warn('Confira os ajustes por nível no FX da técnica.');
    if(isReaction(kind))return await prepareReaction(item,kind,row,fa);
    if(kind==="disarm"&&!row.improved)return disarmCard(item,hitFor(item,kind,row,fa).strike);
    const plan=await chooseSequence(item,kind,row,fa);
    if(!plan||!actor.items.has(item.id)||saved(item)?.enabled===false)return;
    if(plan.skill&&kind==='inner'){
      const skill=actor.items.get(plan.skill);
      if(skill?.type==='Habilidade'&&await skill.rollHabilidade({name:item.name,value:row.skill}))await fatigue(item,row,true);
      return;
    }
    if(!Array.isArray(plan))return;
    const group=kind==='boxing'?foundry.utils.randomID():null;
    const tracked=new Set(plan.filter(p=>Number(actor.items.get(p.id)?.system.municao)>0).map(p=>p.id));
    for(let i=0;i<plan.length;i++){
      const {target,id,strike:s}=plan[i],weapon=actor.items.get(id);
      if(!weapon||!eligible(weapon)||target&&(!target.actor||canvas.tokens.get(target.id)!==target))
        return ui.notifications.warn('O ataque ou alvo saiu da cena. Sequência interrompida.');
      if(tracked.has(id)){
        const cost=weapon.getFlag(game.system.id,'municaoPorNivel')?Number(weapon.system.nivel):1;
        if(Number(weapon.system.municao)<cost)return ui.notifications.warn('Munição esgotada. Sequência interrompida.');
      }
      const name=item.name;
      const spent=plan[i].spent;
      if(kind==='brutal'&&!range(spent,0,row.limit+(row.useFA?Math.max(0,fa):0)))return ui.notifications.warn('Confira as colunas a converter.');
      const rule=hitFor(item,kind,row,fa,group,spent,plan[i].move);
      const entries=[{name,degree:false,value:s.column-spent},{name,degree:true,value:s.degree},{name,degree:'damage',value:s.damage}].filter(e=>e.value);
      const label=name+' · '+(i+1)+'º golpe de '+plan.length+(target?' · '+target.name:'')+(s.factor!==1?' · Dano ×'+s.factor:'')+
        (row.defense?' · Defesa '+signed(row.defense)+' por '+row.rounds+' rodada(s)':'');
      const color=await weapon.rollCombate(i+1,entries,{target,label:label+hitDescription(rule),factor:s.factor,note:row.note,rule});
      if(typeof color!=='string')return;
      if(kind==='shatter'&&color==='verde')await selfDamage(weapon,row);
      if(!i&&kind==='inner')await fatigue(item,row);
      if(!i&&row.defense)await applyDefense(item,row);
      if(row.stop&&!hit(color)&&i+1<plan.length){
        ui.notifications.info(escape(name)+' · O '+(i+1)+'º golpe errou. Sequência encerrada.');break;
      }
    }
  }finally{running.delete(actor)}
}

