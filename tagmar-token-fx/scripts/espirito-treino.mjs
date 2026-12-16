import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';

const groups=['CD','CI','CL','CLD','EL','CmE','CmM','EM','PmA','PmL','CpE','CpM','EP','PP','PpA','PpB'];
const packs=['criando-fichas-t3er','terras-selvagens-t3er'];
const esc=value=>foundry.utils.escapeHTML(String(value));
const fold=value=>String(value??'').trim().normalize('NFC').toLocaleLowerCase('pt-BR');
const timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const itemList=item=>item.flags?.tagmarSync?.acquisitionList??item.folder?.name??'';
const accepted=kind=>kind==='Habilidade'||kind==='Tecnica_Combate';
const learned=(actor,type,name)=>actor.items.some(item=>item.type===type&&fold(item.name)===fold(name)&&Number(item.system.nivel)>0);
const groupRank=(actor,group)=>Number(actor.system.grupos?.[group])||0;
const state=actor=>actor.getFlag(MODULE_ID,'namedTrainingSpirits')??{};

export async function spiritCatalogue(){
  const results=await Promise.all(packs.map(async id=>{
    const pack=game.packs.get(game.system.id+'.'+id);
    if(!pack)return [];
    const index=await pack.getIndex({fields:['type','flags.tagmarSync.acquisitionList']});
    return index.filter(entry=>accepted(entry.type)).map(entry=>({
      id:'Compendium.'+pack.collection+'.Item.'+entry._id,type:entry.type,name:entry.name,list:entry.flags?.tagmarSync?.acquisitionList??''
    }));
  }));
  return results.flat();
}

function choices(actor,type,library){
  const byName=new Map();
  for(const entry of library)if(entry.type===type&&!learned(actor,type,entry.name))
    byName.set(fold(entry.name)+'|'+fold(entry.list),entry);
  for(const item of actor.items)
    if(item.type===type&&!item.getFlag(MODULE_ID,'spiritBorrowed')&&!learned(actor,type,item.name)){
      const list=itemList(item);
      byName.set(fold(item.name)+'|'+fold(list),{id:'owned:'+item.id,name:item.name,list});
    }
  return [...byName.values()].sort((a,b)=>a.name.localeCompare(b.name,'pt-BR')||a.list.localeCompare(b.list,'pt-BR'));
}

function select(label,field,entries,maximum){
  return '<label>'+esc(label)+' (até '+maximum+')<select multiple size="4" data-spirit-'+field+'>'+
    entries.map(entry=>'<option value="'+esc(entry.id)+'">'+esc(entry.name+(entry.list?' · '+entry.list:''))+'</option>').join('')+
    '</select></label>';
}

export function spiritFields(rule,item,library){
  if(!rule.spiritTraining)return '';
  const level=rule.reviewedLevel,actor=item.actor;
  const skills=[1,5,9].includes(level)?select('Habilidades sem nível','skills',choices(actor,'Habilidade',library),level===1?3:5):'';
  const techniques=level>=7?select('Técnicas sem nível da mesma lista','techniques',choices(actor,'Tecnica_Combate',library),4):'';
  let weapons='';
  if([3,7,9].includes(level)){
    const option=(mode,label)=>'<option value="'+mode+'">'+label+'</option>';
    weapons='<label>Grupos de armas<select data-spirit-mode><option value="">Nenhum</option>'+
      (level!==9?option('new',level===7?'Todos os grupos sem nível':'Dois grupos sem nível'):'')+option('known','Grupos já conhecidos')+
      '</select></label>'+select('Grupos selecionados','groups',groups.map(id=>({id,name:id,list:groupRank(actor,id)>0?'Com nível':'Sem nível'})),level===3?2:3);
  }
  return '<fieldset data-spirit-form><legend>Capacidades do espírito</legend>'+skills+techniques+weapons+
    '<p>Em nova evocação de um espírito nomeado, deixe as capacidades em branco para reutilizar o registro.</p></fieldset>';
}

export function readSpiritFields(row){
  const selected=name=>[...(row.querySelector('[data-spirit-'+name+']')?.selectedOptions??[])].map(entry=>entry.value);
  return {skills:selected('skills'),techniques:selected('techniques'),groups:selected('groups'),
    mode:row.querySelector('[data-spirit-mode]')?.value??''};
}

async function selectedDocuments(actor,ids,type,maximum){
  if(!Array.isArray(ids)||ids.length>maximum||new Set(ids).size!==ids.length)throw Error('Confira a quantidade de capacidades selecionadas.');
  const resolved=[];
  for(const id of ids){
    if(typeof id!=='string')throw Error('Capacidade inválida.');
    const owned=id.startsWith('owned:'),document=owned?actor.items.get(id.slice(6)):await fromUuid(id);
    const allowed=packs.some(pack=>document?.pack===game.system.id+'.'+pack);
    if(!document||document.type!==type||!owned&&!allowed||learned(actor,type,document.name))
      throw Error('Escolha uma capacidade que o evocador ainda não conhece.');
    if(resolved.some(choice=>fold(choice.document.name)===fold(document.name)))throw Error('A mesma capacidade não pode ser escolhida duas vezes.');
    resolved.push({document,owned});
  }
  return resolved;
}

export async function spiritPlan(item,config,input,record){
  const actor=item.actor,level=config.reviewedLevel,spirit=config.spiritTraining,named=spirit!=='anonymous';
  if(!input||!['skills','techniques','groups'].every(key=>Array.isArray(input[key])))throw Error('Confira as capacidades do espírito.');
  const registry=state(actor),previous=named?registry[level]:null;
  if(previous&&(fold(previous.name)!==fold(record?.subject)||previous.kind!==spirit))
    throw Error('Já existe um espírito nomeado para este nível: '+previous.name+'.');
  const empty=!input.skills.length&&!input.techniques.length&&!input.groups.length&&!input.mode;
  const selected=empty&&previous?previous.selected:input;
  if(previous&&JSON.stringify(previous.selected)!==JSON.stringify(selected))
    throw Error('O espírito nomeado mantém as capacidades registradas na primeira evocação.');
  const skills=await selectedDocuments(actor,selected.skills,'Habilidade',level===1?3:[5,9].includes(level)?5:0);
  const techniques=await selectedDocuments(actor,selected.techniques,'Tecnica_Combate',level>=7?4:0);
  const lists=techniques.map(({document})=>fold(itemList(document)));
  if(lists.length>1&&(!lists.every(Boolean)||new Set(lists).size!==1))
    throw Error('As técnicas devem pertencer à mesma lista identificada no compêndio.');
  let groupItems=[];
  if(!['','new','known'].includes(selected.mode)||new Set(selected.groups).size!==selected.groups.length||
    selected.groups.some(group=>!groups.includes(group)))throw Error('Confira os grupos de armas.');
  if(![3,7,9].includes(level)&&(selected.mode||selected.groups.length))throw Error('Este nível não concede grupos de armas.');
  if(selected.mode==='known'){
    if(selected.groups.length>(level===3?2:3)||!selected.groups.every(group=>groupRank(actor,group)>0)||
      (level===3&&selected.groups.length!==2))throw Error('Escolha a quantidade prevista de grupos já conhecidos.');
    groupItems=selected.groups.map(group=>({group,bonus:level===3?1:4}));
  }else if(selected.mode==='new'){
    if(level===9||level===3&&(selected.groups.length!==2||selected.groups.some(group=>groupRank(actor,group)>0))||
      level===7&&selected.groups.length)throw Error('No nível 3, marque dois grupos sem nível. No nível 7, todos os grupos sem nível são incluídos.');
    groupItems=(level===7?groups.filter(group=>groupRank(actor,group)<=0):selected.groups).map(group=>({group,column:2}));
  }else if(selected.groups.length||level===3)throw Error('Escolha uma modalidade de grupos de armas.');

  const count=named?(previous?.count??0)+1:0;
  const synergy=named&&(spirit==='guardian'||count>=3)?Math.max(0,Number(actor.system.atributos?.PER)||0):0;
  return {skills,techniques,groupItems,synergy,
    ...(named?{registry:{...registry,[level]:{name:record.subject,kind:spirit,count,selected}}}:{})};
}

export async function applySpirit(item,config,plan,token,message,applyMarker){
  const actor=item.actor,level=config.reviewedLevel,created=[];
  const benefits=[];
  const grip=plan.synergy;
  try{
    for(const [entries,base] of [[plan.skills,level===1?1:4],[plan.techniques,3]]){
      for(const {document,owned} of entries){
        let target=document;
        if(!owned){
          const raw=document.toObject();delete raw._id;delete raw.folder;
          [target]=await actor.createEmbeddedDocuments('Item',[{...raw,system:{...raw.system,nivel:0},
            flags:{...raw.flags,[MODULE_ID]:{spiritBorrowed:message.id}}}]);
          created.push(target.id);
        }
        benefits.push({itemId:target.id,rank:base+grip});
      }
    }
    for(const group of plan.groupItems)
      benefits.push(group.column!==undefined?{group:group.group,column:group.column+grip}:{group:group.group,bonus:group.bonus+grip});
    const bonuses=level===9?[{attribute:'DEF',value:3+grip},{attribute:'EH',value:15+grip}]:[];
    await applyMarker(actor,item,{...config,useKey:'compartilhar-carne',effectNote:config.effectNote+(grip?' Sinergia: +'+grip+'.':''),
      resourceMode:'bonuses',bonuses,temporaryEH:level===9?15+grip:0,
      spiritTrainingState:{benefits,created,cast:message.id}},token,message.id,message.whisper);
  }catch(error){
    if(created.length)await actor.deleteEmbeddedDocuments('Item',created);
    throw error;
  }
  if(plan.registry)await actor.setFlag(MODULE_ID,'namedTrainingSpirits',plan.registry);
}

// Os níveis do evocador são lidos uma vez. A técnica própria do alvo nunca é regravada.
export async function applyFuryTouch(actor,item,c,token,message,applyMarker,context){
  const settings=c.furyTouch,source=item.actor;
  const eh=Math.ceil((Number(source.system[source.type==='NPC'?'eh_npc':'eh']?.max)||0)*settings.eh/100);
  const benefits=[],created=[],ranks=new Map();
  for(const technique of source.items){
    if(technique.type!=='Tecnica_Combate'||technique.getFlag(MODULE_ID,'spiritBorrowed'))continue;
    const rank=Math.floor(Number(technique.system.nivel)*settings.tech/100);
    const key=fold(technique.name);
    if(rank>0&&rank>(ranks.get(key)?.rank??0))ranks.set(key,{technique,rank});
  }
  for(const group of groups){
    const bonus=Math.floor(groupRank(source,group)*settings.groups/100);
    if(bonus>0)benefits.push({group,bonus});
  }
  const cast=message.id;
  try{
    for(const [key,{technique,rank}] of ranks){
      let own=actor.items.find(i=>i.type==='Tecnica_Combate'&&fold(i.name)===key);
      if(!own&&settings.borrow){
        const raw=technique.toObject();
        [own]=await actor.createEmbeddedDocuments('Item',[{type:technique.type,name:technique.name,img:technique.img,
          system:{...raw.system,nivel:0,bonus:0},flags:{[MODULE_ID]:{spiritBorrowed:cast}}}]);
      }
      if(!own)continue;
      if(own.getFlag(MODULE_ID,'spiritBorrowed'))created.push(own.id);
      benefits.push({itemId:own.id,rank});
    }
    const applied=await applyMarker(actor,item,{...c,resourceMode:'bonuses',temporaryEH:eh,bonuses:[{attribute:'EH',value:eh}],
      effectNote:['EH temporária +'+eh,...benefits.map(b=>b.group?b.group+' +'+b.bonus:actor.items.get(b.itemId).name+' +'+b.rank),settings.note].filter(Boolean).join(' · '),
      spiritTrainingState:{created,benefits,cast,furyTouch:true}},token,cast,message.whisper,context);
    if(!applied)throw Error('Não foi possível aplicar Toque de Fúria.');
    const parent=actor.effects.find(e=>timer(e)?.spiritTrainingState?.cast===cast);
    const old=actor.effects.find(e=>timer(e)?.source===item.uuid&&timer(e)?.markerKey==='toque-atordoado');
    if(settings.stun&&parent){
      const duration=Math.min(settings.stun*15,parent.duration.seconds);
      if(duration>0)await applyMarker(actor,item,{effectName:item.name+' · atordoamento',markerKey:'toque-atordoado',
        reviewedLevel:c.reviewedLevel,duration,unit:'seconds',conditionStatus:'stunned',blocksTraining:true,blocksMovement:true,
        blocksSpells:true,blocksWeaponAttacks:true,blocksSkills:true},token,cast,message.whisper);
    }else if(old)await old.delete();
    return true;
  }catch(error){
    const unused=created.filter(id=>actor.items.get(id)?.getFlag(MODULE_ID,'spiritBorrowed')===cast);
    if(unused.length)await actor.deleteEmbeddedDocuments('Item',unused);
    throw error;
  }
}

export function spiritTraining(item){
  const result={rank:0,bonus:0,column:null};
  for(const effect of item.actor.effects){
    const data=timer(effect),spirit=data?.spiritTrainingState;
    if(!spirit||data.expired||effect.disabled||effect.isSuppressed)continue;
    const now=data.clock==='world'?game.time.worldTime:calendarNow(game);
    if(Number.isFinite(now)&&now>=data.endsAt)continue;
    for(const grant of spirit.benefits){
      if(grant.itemId===item.id){
        const rank=grant.total!==undefined?Math.max(0,grant.total-(Number(item.system.fa)||0)):grant.keepBest?Math.max(0,grant.rank-(Number(item.system.nivel)||0)):grant.rank;
        result.rank=Math.max(result.rank,rank);
      }
      if(item.type!=='Combate'||grant.group!==item.system.tipo)continue;
      if(grant.column!==undefined)result.column=Math.max(result.column??0,grant.column);
      else result.bonus=Math.max(result.bonus,grant.bonus);
    }
  }
  return result;
}

export function registerSpiritTraining(enqueue,primary){
  const clean=effect=>{
    if(primary()?.id!==game.user.id||!timer(effect)?.spiritTrainingState)return;
    const actor=effect.parent;
    void enqueue(async()=>{
      if(timer(effect)?.spiritTrainingState?.furyTouch&&!actor.effects.some(e=>!e.disabled&&!timer(e)?.expired&&timer(e)?.source===timer(effect).source&&timer(e)?.spiritTrainingState?.furyTouch)){
        const onset=actor.effects.find(e=>timer(e)?.source===timer(effect).source&&timer(e)?.markerKey==='toque-atordoado');
        if(onset)await onset.delete();
      }
      const activeIds=new Set(actor.effects.filter(entry=>!entry.disabled&&!timer(entry)?.expired)
        .flatMap(entry=>timer(entry)?.spiritTrainingState?.created??[]));
      const ids=actor.items.filter(item=>item.getFlag(MODULE_ID,'spiritBorrowed')&&!activeIds.has(item.id)).map(item=>item.id);
      if(ids.length)await actor.deleteEmbeddedDocuments('Item',ids);
    });
  };
  Hooks.on('updateActiveEffect',clean);
  Hooks.on('deleteActiveEffect',clean);
}
