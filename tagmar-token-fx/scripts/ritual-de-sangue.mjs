import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';

const path='flags.'+MODULE_ID+'.';
const status=path+'castRequest.status';
const key='ritualSangue';
const skillTypes=new Set(['Habilidade','Tecnica_Combate']);
const attributes=new Set(['INT','AUR','CAR','FOR','FIS','AGI','PER']);
const stamp=()=>calendarNow(game)??game.time.worldTime;
const fold=text=>String(text??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
const esc=text=>foundry.utils.escapeHTML(String(text));
const timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const level=item=>Number(item.system.nivel);
const tag=item=>item.getFlag(MODULE_ID,'bloodRitualItem');
const depleted=actor=>actor.statuses.has(CONFIG.specialStatusEffects?.DEFEATED??'dead')||
  actor.system[actor.type==='NPC'?'ef_npc':'ef']?.value<=-16;
const actors=()=>new Map([...game.actors,...Array.from(game.scenes).flatMap(scene=>scene.tokens.map(token=>token.actor))]
  .filter(Boolean).map(actor=>[actor.uuid,actor]));

function selectedAttributes(owner,victim,text,c){
  const names=String(text??'').split(',').map(name=>name.trim().toUpperCase()).filter(Boolean);
  if(names.length===1&&names[0]==='NENHUM')return [];
  if(names.length>c.stats||new Set(names).size!==names.length||names.some(name=>!attributes.has(name)))
    throw Error('Selecione até '+c.stats+' atributos diferentes.');
  return names.map(name=>{
    const existing=Number(owner._source.system.atributos?.[name]),available=Number(victim.system.atributos?.[name]);
    if(!Number.isFinite(existing)||(!c.fx&&available<=existing))throw Error('A vítima não tem '+name+' maior que o sacerdote.');
    return {attribute:name,points:c.points};
  });
}

function copies(owner,victim,text,rule,id){
  const fields=String(text??'').split('|').map(value=>value.trim()).filter(Boolean);
  if(fields.length===1&&fold(fields[0])==='nenhuma')return {items:[],memories:[]};
  if(fields.length>rule.slots||new Set(fields.map(fold)).size!==fields.length)
    throw Error('Informe até '+rule.slots+' capacidades diferentes.');
  const grants=[],memories=[];
  for(const field of fields){
    if(/^mem[oó]ria:\s*\S/iu.test(field)){memories.push(field.split(':').slice(1).join(':').trim());continue;}
    const target=victim.items.filter(item=>skillTypes.has(item.type)&&level(item)>0&&
      (fold(item.name)===fold(field)||item.id===field));
    if(target.length!==1)throw Error('Identifique uma habilidade, técnica ou memória válida da vítima.');
    const item=target[0];
    if(!rule.fx&&owner.items.some(owned=>!tag(owned)&&owned.type===item.type&&fold(owned.name)===fold(item.name)&&level(owned)>0))
      throw Error('O sacerdote já comprou níveis de '+item.name+'.');
    const data=item.toObject();
    delete data._id;delete data._stats;
    data.effects=[];
    data.system.nivel=Math.min(level(item),rule.stage===false?rule.cap||Infinity:owner.system.estagio);
    data.flags={...data.flags,[MODULE_ID]:{bloodRitualItem:id}};
    grants.push(data);
  }
  return {items:grants,memories};
}

export async function resolveBloodRitual({item,c,source,target,request,record,message,karma,pay,applyMarker}){
  const owner=item.actor,victim=target?.actor;
  const age=Number(request.amount);
  if(c.bloodRitual.fx){
    if(!victim||!karma)throw Error('Marque a ficha de origem e confira o Karma.');
  }else{
  if(!victim||!depleted(victim)||victim.uuid===owner.uuid||victim.system.estagio<c.reviewedLevel||!karma)
    throw Error('Marque a ficha do inimigo morto de Estágio igual ou maior que o efeito.');
  if(!Number.isSafeInteger(age)||age<0||age>10)throw Error('O ritual precisa começar em até dez rodadas da morte.');
  if(target.getFlag(MODULE_ID,'bloodRitualCorpse'))throw Error('Este corpo já foi usado em um Ritual de Sangue.');
  const lastFatal=victim.getFlag(MODULE_ID,'rewindResources')?.findLast(change=>change.energy==='ef'&&change.kind==='dano');
  if(lastFatal&&stamp()-lastFatal.at>165)throw Error('O último ferimento registrado ultrapassa a janela do ritual.');
  }
  const chosen=selectedAttributes(owner,victim,record?.subject,c.bloodRitual);
  const id=message.id,{items,memories}=copies(owner,victim,record?.trigger,c.bloodRitual,id);
  const past=owner.effects.filter(effect=>timer(effect)?.bloodRitualStats);
  const oldItems=owner.items.filter(tag);
  await message.update({[status]:'running'});
  const created=items.length?await owner.createEmbeddedDocuments('Item',items):[];
  let mark;
  try{
    await applyMarker(owner,item,{...c,markerKey:id,effectName:'Ritual de Sangue · '+victim.name,
      bloodRitualStats:chosen,effectNote:'Capacidades temporárias adquiridas de '+victim.name+'. '+memories.join(' · ')+' '+(c.effectNote??'')},
      source.object,id,message.whisper);
    mark=owner.effects.find(effect=>timer(effect)?.markerKey===id);
    if(!mark)throw Error('O efeito do ritual não foi registrado.');
    await pay(owner,karma);
    if(!c.bloodRitual.fx)await target.setFlag(MODULE_ID,'bloodRitualCorpse',id);
  }catch(error){
    if(created.length)await owner.deleteEmbeddedDocuments('Item',created.map(entry=>entry.id));
    if(mark)await mark.delete();
    throw error;
  }
  if(past.length)await owner.deleteEmbeddedDocuments('ActiveEffect',past.map(effect=>effect.id));
  if(oldItems.length)await owner.deleteEmbeddedDocuments('Item',oldItems.map(entry=>entry.id));
  await message.update({[status]:'done',content:'<p><strong>Ritual de Sangue '+c.reviewedLevel+'</strong> · '+esc(victim.name)+'</p><p>'+
    (chosen.length?chosen.map(entry=>'+'+entry.points+' '+entry.attribute).join(', '):'Sem aumento de atributo')+
    ' · '+created.length+' capacidade(s) temporária(s).</p>'+
    (memories.length?'<ul>'+memories.map(text=>'<li>'+esc(text)+'</li>').join('')+'</ul>':'')});
}

export function registerBloodRitual(enqueue,isGM){
  const advance=(owner=null)=>{
    if(!isGM())return;
    void enqueue(async()=>{
      const list=owner?[owner]:actors().values();
      const current=stamp();
      for(const actor of list){
        const use=new Set(actor.effects.filter(effect=>{
          const data=timer(effect);
          return data?.bloodRitualStats&&!effect.disabled&&!data.expired&&data.endsAt>current;
        }).map(effect=>timer(effect).markerKey));
        const expired=actor.items.filter(item=>tag(item)&&!use.has(tag(item)));
        if(expired.length)await actor.deleteEmbeddedDocuments('Item',expired.map(item=>item.id));
      }
    });
  };
  Hooks.on('updateWorldTime',()=>advance());
  Hooks.on('canvasReady',()=>advance());
  for(const event of ['deleteActiveEffect','updateActiveEffect'])Hooks.on(event,effect=>{
    if(timer(effect)?.bloodRitualStats)advance(effect.parent);
  });
}
