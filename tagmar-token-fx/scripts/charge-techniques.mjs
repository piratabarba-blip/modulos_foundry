import {announce} from './technique-summary.mjs';
import {MODULE_ID as ns} from './core.mjs';

export const chargeNames=[
  ['carga','charge'],['carga montada','mountedCharge'],['carga aerea','airCharge'],
  ['carga de quadrupede','quadCharge'],['carga de arremesso','throwCharge'],['bote','pounce']
];
const formula={fa:'FA da técnica',double:'FA da técnica × 2',mount:'Nível da técnica + Físico da montaria',
  stage:'Estágio da criatura',level:'Nível da técnica',fixed:'Valor fixo'};
const tests={none:'Sem efeito adicional',rf:'Resistência Física contra FA',fis:'Físico · Difícil',table:'Resolver em mesa'};
const base={level:1,mode:'fa',column:0,damage:0,range:0,round:false,hold:0,trigger:'full',test:'rf',
  movement:'5 m em linha reta',note:'Se falhar, queda ou desequilíbrio conforme o peso. Ataque Oportuno até o próximo turno da vítima.'};
const beast={...base,movement:'Metade da velocidade base',test:'fis',trigger:'blue',
  note:'Se falhar, queda e perda da ação. Para manter objetos nas mãos, Malabarismo (Médio).'};
const profiles={
  charge:base,
  mountedCharge:{...base,mode:'mount',movement:'10 m de corrida',test:'table',
    note:'Avaliar queda e Ataque Oportuno. No crítico amarelo ou melhor, opção de nocaute por 2 rodadas e arremesso de 4 m em 45°.'},
  airCharge:beast,
  quadCharge:{...beast,mode:'double',note:beast.note+' Avaliar ataque extra com Ataque Oportuno.'},
  throwCharge:{...base,range:50,test:'none',movement:'5 m de corrida',note:'Arremesso com uma mão.'},
  pounce:{...base,mode:'stage',round:true,hold:7,movement:'Primeiro ataque do combate',
    test:'table',note:'Se dominar a vítima, marque-a e use Manter domínio em Bote. Para sair, Escapar (Médio) ou Agilidade (Muito Difícil).'}
};
export const isCharge=kind=>Object.hasOwn(profiles,kind);
const esc=x=>foundry.utils.escapeHTML(String(x??''));
const signed=n=>n>0?'+'+n:String(n);
const num=n=>Number.isSafeInteger(Number(n))?Number(n):0;
const saved=item=>item?.flags?.[ns]?.rangedTechnique;
const state=actor=>actor?.flags?.[ns]?.preparedCharge;
const mark=()=>game.user?.targets?.size===1?[...game.user.targets][0]?.document?.uuid:null;
const round=()=>game.combat?.started?game.combat.id+'/'+game.combat.round:null;
const eligible=w=>w?.type==='Combate'&&w.system.tipo!=='MAG'&&!w.flags?.tagmarSync?.healTarget&&!w.flags?.tagmarSync?.healingMode;
const rowsFor=(item,kind)=>saved(item)?.levels?.length?saved(item).levels:[profiles[kind]];
function activeRow(item,rows){
  return rows.filter(r=>r.level<=Number(item.system.nivel)).sort((a,b)=>b.level-a.level)[0];
}
function column(row,item,fa,mount){
  const level=num(item.system.nivel);
  return ({fa,double:2*fa,mount:level+mount,stage:num(item.actor?.system.estagio),level,fixed:0})[row.mode]+row.column;
}
function weaponMeters(weapon){
  const match=/^\s*(\d+(?:[.,]\d+)?)\s*(?:m|metros?)?\.?\s*$/i.exec(weapon?.system.alcance);
  return match?Number(match[1].replace(',','.')):0;
}
const reach=(meters,bonus)=>Number((meters*(100+bonus)/100).toFixed(2)).toLocaleString('pt-BR')+' m';
function hint(row,item,fa,mount,meters){
  const parts=['Coluna '+signed(column(row,item,fa,mount))];
  if(row.damage)parts.push('Dano '+signed(row.damage*25)+'%');
  if(row.range)parts.push('Alcance '+signed(row.range)+'%'+(meters?' · '+reach(meters,row.range):''));
  return parts.join(' · ');
}
const options=(all,current)=>Object.entries(all).map(([key,label])=>'<option value="'+esc(key)+'"'+(key===current?' selected':'')+'>'+esc(label)+'</option>').join('');

export async function editCharge(item,kind,advanced){
  const cfg=saved(item),original=rowsFor(item,kind);
  let read;
  const answer=await foundry.applications.api.DialogV2.wait({
    window:{title:item.name+' · FX da técnica'},position:{width:470},rejectClose:false,
    content:'<div class="tg-charge">'+
      '<label class="check"><input name="enabled" type="checkbox" '+(cfg?.enabled===false?'':'checked')+'>Usar automação</label>'+
      '<small>Vale a configuração do maior nível alcançado. Adicione um nível somente quando a regra mudar.</small>'+
      '<div data-rows></div><button type="button" data-add>+ Adicionar nível</button><div data-preview></div>'+
      '<button type="button" data-reset>Restaurar padrão</button></div>',
    render:(_event,app)=>{
      const root=app.element.querySelector('.tg-charge'),box=root.querySelector('[data-rows]'),on=root.querySelector('[name=enabled]');
      const style=document.createElement('style');
      style.textContent=`
        .tg-charge,.tg-charge fieldset,.tg-charge label,.tg-charge [data-rows]{display:grid;grid-template-columns:minmax(0,1fr);gap:9px;min-width:0}
        .tg-charge{max-height:calc(100dvh - 165px);overflow:auto;padding:4px;grid-auto-rows:max-content}
        .tg-charge fieldset{padding:12px;margin:0;border:1px solid #987968;border-radius:6px}
        .tg-charge label{gap:4px;font-weight:bold}
        .tg-charge .pair{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
        .tg-charge .check{display:flex;align-items:center;gap:6px}
        .tg-charge input:not([type=checkbox]),.tg-charge textarea,.tg-charge select{box-sizing:border-box;display:block;max-width:100%;width:100%;min-width:0;margin:0;font-weight:normal}
        .tg-charge textarea{resize:vertical;font-family:inherit;min-height:78px}
        .tg-charge summary{cursor:pointer;font-weight:bold;padding:5px 0}
        .tg-charge [data-preview]{padding:10px;background:#8776ba22;border:1px solid #8776ba77;border-radius:5px}
      `;
      root.prepend(style);
      const rows=()=>Array.from(box.children);
      function append(r,open){
        const section=document.createElement('details');section.open=open;
        const number=(name,label,min=-100,max=100)=>'<label>'+label+'<input name="'+name+'" type="number" required min="'+min+'" max="'+max+'" step="1" value="'+num(r[name])+'"></label>';
        section.innerHTML='<summary></summary><fieldset><div class="pair" style="grid-template-columns:minmax(0,1fr) minmax(0,2fr)">'+number('level','Nível inicial',1,100)+
          '<label>Base da coluna<select name="mode">'+options(formula,r.mode)+'</select></label></div>'+
          '<div class="pair">'+number('column','Ajuste em colunas')+number('damage','Níveis de dano',-12,12)+'</div>'+
          '<small>Um nível de dano vale 25%. Com valor fixo, só o ajuste entra na coluna.</small>'+
          '<label class="check"><input type="checkbox" name="round" '+(r.round?'checked':'')+'>Repetir na mesma rodada de combate</label>'+
          '<label>Movimento sugerido<input type="text" name="movement" value="'+esc(r.movement)+'"></label>'+
          '<div class="pair">'+number('range','Ajuste de alcance (%)',-100,1000)+number('hold','Domínio do alvo (colunas)')+'</div>'+
          '<label>Impacto<select name="test">'+options(tests,r.test)+'</select></label>'+
          '<label>Quando oferecer<select name="trigger">'+options({full:'EF ou EH ≥ 100%',blue:'EF ou azul/cinza na EH',any:'Qualquer dano',physical:'Apenas EF'},r.trigger)+'</select></label>'+
          '<label>Orientação para a mesa<textarea name="note" rows="3">'+esc(r.note)+'</textarea></label>'+
          '<button type="button" data-remove>Remover nível</button></fieldset>';
        section.querySelector('[data-remove]').onclick=()=>{section.remove();refresh()};
        box.append(section);
      }
      function collect(){
        return rows().map(section=>Object.fromEntries([...section.querySelectorAll('[name]')].map(el=>
          [el.name,el.type==='checkbox'?el.checked:el.type==='number'?el.valueAsNumber:el.value])));
      }
      function refresh(){
        const list=collect(),seen=new Set();
        let valid=list.length>0;
        rows().forEach((section,i)=>{
          const r=list[i];
          section.querySelector('summary').textContent='Nível '+(r.level||'—')+' · '+formula[r.mode]+' · '+signed(r.column);
          section.querySelector('[data-remove]').disabled=list.length===1;
          section.querySelector('[name=trigger]').disabled=r.test==='none';
          if(seen.has(r.level)||[...section.querySelectorAll('input')].some(el=>!el.validity.valid))valid=false;
          seen.add(r.level);
        });
        const row=activeRow(item,list);
        root.querySelector('[data-preview]').textContent=!valid?'Confira os valores e não repita níveis.':
          !on.checked?'Automação desligada.':!row?'Ainda sem ajuste no nível da ficha.':
          'Prévia · '+hint(row,item,num(item.system.fa),0,0)+(row.mode==='mount'?' · informe o Físico ao preparar':'');
        app.element.querySelector('[data-action=save]').disabled=!valid;
        return valid;
      }
      function fill(list){
        box.replaceChildren();const current=activeRow(item,list)??list[0];
        list.forEach(r=>append(r,r===current));refresh();
      }
      root.oninput=refresh;
      root.querySelector('[data-add]').onclick=()=>{
        const last=collect().sort((a,b)=>b.level-a.level)[0];
        rows().forEach(d=>d.open=false);
        append({...last,level:last.level+1},true);refresh();box.lastChild.querySelector('input').focus();
      };
      root.querySelector('[data-reset]').onclick=()=>{on.checked=true;fill([profiles[kind]])};
      fill(original);
      read=()=>refresh()?{kind,enabled:on.checked,levels:collect().sort((a,b)=>a.level-b.level)}:false;
    },
    buttons:[{action:'save',label:'Salvar',default:true,callback:()=>read()},
      {action:'advanced',label:'Editor avançado',callback:()=> 'advanced'},
      {action:'cancel',label:'Cancelar',callback:()=>false}]
  });
  if(answer==='advanced')return advanced();
  if(!answer||!item.isOwner)return;
  await item.setFlag(ns,'rangedTechnique',answer);
  if(state(item.actor)?.id===item.id)await item.actor.unsetFlag(ns,'preparedCharge');
}

export function chargeFor(item){
  const s=state(item?.actor);
  if(!s||s.id!==item.id||saved(item)?.enabled===false||s.round&&s.round!==round())return;
  return s;
}

// A verificação em chargeFor também cobre quem trocou de cena ou ficou offline.
function endRound(combat,ended){
  if(game.users.activeGM?.id!==game.user.id)return;
  const prefix=combat.id+'/';
  for(const actor of new Set(combat.combatants.map(c=>c.actor))){
    const s=state(actor);
    if(s?.round?.startsWith(prefix)&&(ended||s.round!==prefix+combat.round))
      actor.unsetFlag(ns,'preparedCharge').catch(e=>console.warn('Tagmar · Encerrar impulso',e));
  }
}
if(globalThis.Hooks?.on){
  Hooks.on('updateCombat',(combat,changes)=>{if('round' in changes)endRound(combat,false)});
  Hooks.on('deleteCombat',combat=>endRound(combat,true));
}

export async function prepareCharge(item,kind,force){
  const actor=item.actor,row=activeRow(item,rowsFor(item,kind)),active=chargeFor(item);
  if(!row)return ui.notifications.info('Sem configuração para este nível. Confira o FX.');
  const fa=num(force),target=mark();
  const weapons=Object.fromEntries(actor.items.filter(eligible).map(w=>[w.id,w.name]));
  let params;
  const choice=await foundry.applications.api.DialogV2.wait({
    window:{title:item.name},position:{width:440},rejectClose:false,
    content:'<div class="tg-impulse" style="display:grid;gap:10px"><b data-calc></b>'+
      '<label>Ataque<select style="width:100%" name="weapon"><option value="">Próxima arma ou ataque natural</option>'+options(weapons)+'</select></label>'+
      (row.mode==='mount'?'<label>Físico da montaria<input name="mount" type="number" step="1" value="0" required></label>':'')+
      (row.range?'<label>Alcance da arma em metros (opcional)<input name="meters" type="number" min="0" step="any"></label>':'')+
      '<span>'+esc(row.movement)+'</span><span>'+esc(row.note)+'</span>'+
      (row.hold?'<small>Manter domínio · '+signed(row.hold)+' em coluna contra o alvo marcado até encerrar.</small>':'')+
      '<small>'+(row.round&&round()?'Até o fim desta rodada.':'Vale para um ataque, mesmo se errar.')+
      (state(actor)?' Preparar substitui o impulso anterior.':'')+'</small></div>',
    render:(_e,app)=>{
      const root=app.element.querySelector('.tg-impulse'),el=n=>root.querySelector('[name="'+n+'"]');
      function refresh(){
        const mount=num(el('mount')?.value),meters=Number(el('meters')?.value)||0;
        const text=hint(row,item,fa,mount,meters);
        root.querySelector('[data-calc]').textContent=text;
        params={weapon:el('weapon').value,value:column(row,item,fa,mount),summary:text,meters};
      }
      if(row.range)el('weapon').onchange=()=>{
        el('meters').value=weaponMeters(actor.items.get(el('weapon').value))||'';
      };
      root.oninput=refresh;root.onchange=refresh;refresh();
    },
    buttons:[{action:'prepare',default:true,label:'Preparar',callback:()=> 'prepare'},
      ...(row.hold&&target?[{action:'hold',label:'Manter domínio',callback:()=> 'hold'}]:[]),
      ...(active?[{action:'clear',label:'Encerrar',callback:()=> 'clear'}]:[]),
      {action:'cancel',label:'Cancelar',callback:()=>false}]
  });
  if(!actor.items.has(item.id)||saved(item)?.enabled===false)return;
  if(choice==='clear'&&state(actor)?.key===active?.key)return actor.unsetFlag(ns,'preparedCharge');
  if(!['prepare','hold'].includes(choice))return;
  const hold=choice==='hold';
  // Os campos são substituídos também ao passar do domínio para outro impulso.
  await actor.setFlag(ns,'preparedCharge',{id:item.id,key:foundry.utils.randomID(),fa,
    weapon:hold?'':params.weapon,target:hold?target:'',round:!hold&&row.round?round():null,used:false,
    value:hold?row.hold:params.value,meters:params.meters,summary:hold?'Domínio · '+signed(row.hold):params.summary});
  await announce(item,hold?'Domínio '+signed(row.hold):params.summary,hold?'Enquanto mantiver o domínio.':row.round?'Nesta rodada.':'No próximo ataque compatível.');
}

const taking=new WeakSet();
function chargePlan(weapon,kindOf,targetUuid,shot){
  const actor=weapon?.actor,s=state(actor);
  if(!s||!eligible(weapon)||taking.has(actor)||s.weapon&&s.weapon!==weapon.id||s.target&&s.target!==targetUuid)return;
  const item=actor.items.get(s.id),kind=kindOf(item);
  if(!isCharge(kind)||!chargeFor(item)||shot>1&&!s.round&&!s.target)return;
  const r=activeRow(item,rowsFor(item,kind));
  if(!r)return;
  const entry={name:item.name,value:s.value,degree:false,note:s.summary};
  if(s.target)return {entries:[entry],consume:false};
  if(r.range&&!s.meters&&weaponMeters(weapon))entry.note+=' · '+reach(weaponMeters(weapon),r.range);
  const first=!s.used;
  entry.impact=r.test==='none'||!first&&r.hold?null:{name:item.name,fa:s.fa,test:r.test,trigger:r.trigger,note:r.note};
  if(r.test==='none'&&r.note)entry.note+=' · '+r.note;
  const entries=r.damage?[entry,{name:item.name,value:r.damage,degree:'damage'}]:[entry];
  return {entries,consume:!s.round||first&&r.hold};
}
export function previewCharge(weapon,kindOf){
  return chargePlan(weapon,kindOf,mark(),0)?.entries??[];
}

export async function takeCharge(weapon,kindOf,targetUuid=mark(),shot=0){
  const plan=chargePlan(weapon,kindOf,targetUuid,shot);
  if(!plan)return [];
  const {entries,consume}=plan;
  if(consume){
    const actor=weapon.actor,s=state(actor);
    taking.add(actor);
    try{
      if(s.round)await actor.update({['flags.'+ns+'.preparedCharge.used']:true});
      else await actor.unsetFlag(ns,'preparedCharge');
    }finally{taking.delete(actor)}
  }
  return entries;
}

// A mesa decide peso, queda, trajetória e liberação. Só perguntar após perda real.
export async function withImpact(actor,impact,apply){
  if(!impact||!actor.isOwner||!['Personagem','NPC'].includes(actor.type))return apply();
  const suffix=actor.type==='NPC'?'_npc':'';
  const pool=k=>Number(actor.system[k+suffix]?.value);
  const eh=pool('eh'),ef=pool('ef');
  await apply();
  if(!(pool('ef')<ef)){
    if(!(pool('eh')<eh))return;
    if(impact.trigger==='physical'||impact.trigger==='blue'&&!['azul','cinza'].includes(impact.color)||
       impact.trigger==='full'&&impact.percent<100&&impact.color!=='cinza')return;
  }
  const rf=impact.test==='rf',fis=impact.test==='fis';
  const label=rf?'RF contra FA '+num(impact.fa):fis?'Físico · Difícil':'Resolver em mesa';
  const test=await foundry.applications.api.DialogV2.wait({
    window:{title:impact.name+' · '+actor.name},position:{width:410},rejectClose:false,
    content:'<p class="tg-impact"><strong>'+label+'</strong></p><p>'+esc(impact.note)+'</p>',
    buttons:[...(rf||fis?[{action:'roll',label:rf?'Rolar RF':'Rolar Físico',callback:()=>true}]:[]),
      {action:'close',label:rf||fis?'Resolver em mesa':'Fechar',default:true,callback:()=>false}]
  });
  if(test===true){
    if(rf)await actor._rollResistencia(num(impact.fa),'Física');
    if(fis)await actor._rollAtributo('FIS');
  }
}

