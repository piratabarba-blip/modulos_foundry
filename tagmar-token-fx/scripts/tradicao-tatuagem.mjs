import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';
import {spiritCatalogue} from './espirito-treino.mjs';

const key='traditionTattoo';
const pending='traditionTattooRituals';
const trained='traditionTattooTraining';
const path='flags.'+MODULE_ID+'.';
const status=path+'castRequest.status';
const DAY=86400;
const label='Tradição da Tatuagem';
const rollContexts=new WeakMap();
const stamp=()=>calendarNow(game)??game.time.worldTime;
const timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const normalize=text=>String(text??'').normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();
const identity=value=>normalize(value).replace(/\s+/gu,' ');
const esc=value=>foundry.utils.escapeHTML(String(value));
const attrs={
  forca:'FOR',agilidade:'AGI',carisma:'CAR',aura:'AUR',intelecto:'INT',
  'saude fisica':'FIS',fisico:'FIS',sabedoria:'Sabedoria'
};
const groups=['CD','CI','CL','CLD','EL','CmE','CmM','EM','PmA','PmL','CpE','CpM','EP','PP','PpA','PpB'];
const wards=new Set(['veneno','doencas fisicas','medo','controle mental','possessao','loucura','vicios']);
const contexts={
  veneno:/\bvenen\p{L}*/iu,'doencas fisicas':/\bdoenc\p{L}*|infecc\p{L}*/iu,
  medo:/\bmedo\b|\bterror\b|\bcovardia\b|\bpavor\b/iu,
  'controle mental':/\bcontrole mental\b|\bdominio mental\b|\bsugestao\b/iu,
  possessao:/\bposse(ss|c)ao\b|\bpossessao\b/iu,
  loucura:/\bloucura\b|\binsanidade\b/iu,vicios:/\bvicio\p{L}*/iu
};
const all=()=>new Map([...game.actors,...game.scenes.contents.flatMap(scene=>scene.tokens.map(token=>token.actor))]
  .filter(Boolean).map(actor=>[actor.uuid,actor]));
const currentRituals=actor=>actor.getFlag(MODULE_ID,pending)??[];
const inscriptionList=actor=>actor.getFlag(MODULE_ID,key)??[];
const activeMark=(effect,state=timer(effect))=>{
  const time=state?.clock==='world'?game.time.worldTime:calendarNow(game);
  return state?.traditionTattoo&&!effect.disabled&&!effect.isSuppressed&&!state.expired&&
    (!Number.isFinite(state.endsAt)||!Number.isFinite(time)||time<state.endsAt);
};
const live=actor=>Array.from(actor?.effects??[]).filter(effect=>activeMark(effect)).map(effect=>timer(effect).traditionTattoo);

async function family(target,value){
  const [kind,name,...extra]=String(value).split('|').map(word=>word.trim());
  const tag=normalize(kind),types={habilidade:'Habilidade',tecnica:'Tecnica_Combate'};
  if(extra.length||!name)throw Error('Use Grupo | sigla, Habilidade | nome, ou Técnica | nome.');
  if(tag==='grupo'){
    const group=groups.find(entry=>normalize(entry)===normalize(name));
    if(!group)throw Error('Confira a sigla do grupo de armas.');
    return {kind:'group',group};
  }
  if(!types[tag])throw Error('Escolha grupo de armas, habilidade, ou técnica.');
  const owned=target.items.find(doc=>doc.type===types[tag]&&identity(doc.name)===identity(name)&&!doc.getFlag(MODULE_ID,trained));
  const possible=owned?[]:(await spiritCatalogue()).filter(row=>row.type===types[tag]&&identity(row.name)===identity(name));
  const reference=owned??(possible.length?await fromUuid(possible[0].id):null);
  if(!reference)throw Error('O nome deve corresponder a uma habilidade ou técnica da ficha ou do compêndio.');
  return {kind:'skill',reference:reference.uuid,name:reference.name,rank:3};
}

async function parseDesign(target,level,subject){
  if(level===1)return {kind:'value',name:subject};
  if(level===3)return {kind:'task',name:subject};
  if(level===5)return family(target,subject);
  if(level===7){
    const attribute=attrs[normalize(subject)];
    if(!attribute)throw Error('Escolha força, agilidade, carisma, aura, intelecto, sabedoria ou saúde física.');
    if(attribute==='Sabedoria')return {...await family(target,'Habilidade | Sabedoria'),rank:1,kind:'wisdom'};
    return {kind:'attribute',attribute};
  }
  const ward=normalize(subject).replace(/^doenca fisica$/u,'doencas fisicas');
  if(!wards.has(ward))throw Error('Escolha uma das imunidades indicadas na regra.');
  return {kind:'ward',ward};
}

function timeAndPrice(level,mode,prior){
  const permanent=mode==='permanent'||(mode==='retouch'&&prior.permanent);
  const retouch=mode==='retouch';
  return {permanent,seconds:level*3600*(permanent?10:1)*(retouch?.5:1),
    price:(permanent?10:1)*(retouch?.5:1),lifetime:level===9?30*DAY:permanent?361*DAY:7*DAY};
}

export async function invokeTattooTradition({item,c,source,target,record,message,karma,pay}){
  const owner=item.actor,recipient=target?.actor,subject=String(record?.subject??'').trim();
  if(!karma||!recipient||!subject)throw Error('Escolha o portador e informe o desenho ou efeito da tatuagem.');
  const mode=c.tattooTradition.mode,level=c.reviewedLevel;
  const old=inscriptionList(recipient).find(row=>row.owner===owner.uuid&&row.level===level&&identity(row.subject)===identity(subject));
  if(mode==='retouch'&&(!old||!old.permanent&&level!==9))
    throw Error('O retoque exige uma tatuagem permanente ou a imunidade de nível 9 já registrada com este nome.');
  const design=old&&mode==='retouch'?old.design:await parseDesign(recipient,level,subject);
  const profile=c.tattooTradition;
  if(profile.bonus!=null){design.bonus=profile.bonus;if(design.kind==='skill')design.rank=profile.bonus;}
  const plan=timeAndPrice(level,mode,old);
  const scale=mode==='retouch'&&level===9&&old.permanent?10:1;
  if(profile.seconds!=null)plan.seconds=profile.seconds*scale;
  if(profile.price!=null)plan.price=profile.price*scale;
  if(profile.lifetime!=null)plan.lifetime=profile.lifetime;
  const silver=Number(owner.system.dinheiro?.mp);
  if(!Number.isFinite(silver)||silver<plan.price)throw Error('Materiais insuficientes. Custo: '+plan.price+' M.P.');
  const queued=currentRituals(recipient);
  if(queued.some(row=>row.level===level&&row.owner===owner.uuid&&identity(row.subject)===identity(subject)))
    throw Error('O mesmo desenho já está em preparação nesta ficha.');
  const ritual={id:message.id,item:item.uuid,dest:target.uuid,owner:owner.uuid,subject,level,design,plan,
    existing:old?.id??null,readyAt:stamp()+plan.seconds,whisper:message.whisper};
  await recipient.setFlag(MODULE_ID,pending,[...queued,ritual]);
  try{await pay(owner,karma,{'system.dinheiro.mp':silver-plan.price});}
  catch(error){await recipient.setFlag(MODULE_ID,pending,queued);throw error;}
  await message.update({[status]:'done',content:'<p>'+esc(label)+' '+level+' · '+esc(subject)+' entra em vigor após '+
    plan.seconds/3600+' h. Materiais: '+plan.price+' M.P.</p>'});
}

function loan(name,data,id,rank){
  for(const field of ['_id','_stats','folder','ownership','sort'])delete data[field];
  data.name=name;
  data.system.nivel=rank;
  data.flags={...data.flags,[MODULE_ID]:{...data.flags?.[MODULE_ID],[trained]:id}};
  return data;
}

async function finish(recipient,ritual,applyMarker){
  const {design,subject,plan}=ritual,source=await fromUuid(ritual.item),target=await fromUuid(ritual.dest);
  if(target?.actor?.uuid!==recipient.uuid||!source)return false;
  const ends=ritual.readyAt+plan.lifetime;
  const rows=inscriptionList(recipient).filter(row=>row.id!==ritual.existing);
  const registration={id:ritual.id,owner:ritual.owner,subject,design,level:ritual.level,permanent:plan.permanent};
  const previous=recipient.effects.find(effect=>timer(effect)?.traditionTattoo?.id===ritual.existing);
  if(ends>stamp()){
    const cfg={reviewedLevel:ritual.level,duration:ends-stamp(),unit:'seconds',
      markerKey:ritual.id,effectName:label+' · '+subject,effectNote:'Inscrição '+(plan.permanent?'permanente.':'temporária.'),
      traditionTattooState:registration};
    if(design.kind==='attribute')Object.assign(cfg,{resourceMode:'bonuses',bonuses:[{attribute:design.attribute,value:design.bonus??1}]});
    const reference=design.reference&&await fromUuid(design.reference);
    let created;
    try{
      if(reference&&design.kind==='skill'){
        [created]=await recipient.createEmbeddedDocuments('Item',[loan(reference.name,reference.toObject(),ritual.id,design.rank)]);
      }
      await applyMarker(recipient,source,cfg,target.object,ritual.id,ritual.whisper);
    }catch(error){
      if(created)await created.delete();
      throw error;
    }
  }
  if(previous)await previous.delete();
  await recipient.setFlag(MODULE_ID,key,[...rows,registration]);
  return true;
}

export function traditionItem(item){
  if(!['Habilidade','Tecnica_Combate'].includes(item.type)||!item.actor)return item;
  const ids=new Set(live(item.actor).map(row=>row.id));
  return item.actor.items.filter(entry=>entry.type===item.type&&identity(entry.name)===identity(item.name)&&
    ids.has(entry.getFlag(MODULE_ID,trained))).reduce((top,entry)=>Number(entry.system.nivel)>Number(top.system.nivel)?entry:top,item);
}

export function traditionGroupRank(item){
  if(item.type!=='Combate')return 0;
  return Math.max(0,...live(item.actor).filter(({design})=>design.kind==='group'&&item.system.tipo===design.group).map(({design})=>design.bonus??3));
}

export function traditionWard(actor,item,c){
  const name=normalize(item?.name??''),effectType=normalize(c?.affliction?.kind??'');
  if(/^(tradicao|protecao|purifica|cura|resistencia|bencao)/u.test(name))return undefined;
  return live(actor).find(({design})=>{
    if(design.kind!=='ward')return false;
    if(design.ward==='possessao'&&c?.possession)return true;
    if(design.ward==='medo'&&(c?.conditionStatus==='fear'||c?.terror))return true;
    return contexts[design.ward]?.test(name+' '+effectType);
  })?.subject;
}

export function traditionValue(actor,kind,context,item){
  const selected=identity(context);
  const complete=live(actor).find(({design})=>design.kind==='value'&&identity(design.name)===selected);
  const wisdom=kind==='skill'&&identity(item?.name)==='sabedoria'&&live(actor).find(({design})=>design.kind==='wisdom');
  return complete?(complete.design.bonus??2):wisdom?(wisdom.design.bonus??1):0;
}

export function traditionRollValue(item){
  const pending=rollContexts.get(item?.actor);
  const subject=pending&&item.id&&pending.itemId===item.id?pending.subject:null;
  return traditionValue(item.actor,'skill',subject,item);
}

export function traditionActions(effect,state){
  const row=state.traditionTattoo;
  if(!effect.isOwner||!activeMark(effect,state)||row.design.kind!=='value')return '';
  return '<button type="button" data-tagmar-tradition-roll="'+esc(effect.id)+'">Rolar habilidade com o valor</button>';
}

export function bindTraditionActions(panel,actor){
  for(const button of panel.querySelectorAll('[data-tagmar-tradition-roll]'))button.addEventListener('click',async()=>{
    try{
      const effect=actor.effects.get(button.dataset.tagmarTraditionRoll),state=effect&&timer(effect);
      if(!effect?.isOwner||!activeMark(effect,state))return;
      const known=actor.items.filter(item=>item.type==='Habilidade'&&Number(item.system.nivel)>0);
      if(!known.length)throw Error('Escolha uma habilidade aprendida para o teste.');
      const subject=state.traditionTattoo.subject;
      const skill=await foundry.applications.api.DialogV2.prompt({window:{title:label},
        content:'<p>Confirme que '+esc(subject)+' se aplica ao teste.</p><label>Habilidade <select name="item">'+
          known.map(item=>'<option value="'+esc(item.id)+'">'+esc(item.name)+'</option>').join('')+'</select></label>',
        ok:{label:'Rolar teste',callback:(_event,action)=>action.form.elements.item.value},rejectClose:false});
      const item=actor.items.get(skill);
      if(!item||!activeMark(effect))return;
      const learned=traditionItem(item);
      rollContexts.set(actor,{itemId:learned.id,subject});
      try{await learned.rollTagmarItem();}
      finally{rollContexts.delete(actor);}
    }catch(error){ui.notifications.error(error.message);}
  });
}

export function registerTattooTradition(enqueue,isGM,applyMarker){
  const sweep=()=>{
    if(!isGM())return;
    void enqueue(async()=>{
      for(const actor of all().values()){
        let ready=currentRituals(actor);
        for(const ritual of ready){
          if(stamp()<ritual.readyAt)continue;
          if(await finish(actor,ritual,applyMarker)){
            ready=ready.filter(row=>row.id!==ritual.id);
            await actor.setFlag(MODULE_ID,pending,ready);
          }
        }
        const ids=new Set(live(actor).map(row=>row.id));
        const obsolete=actor.items.filter(item=>item.getFlag(MODULE_ID,trained)&&!ids.has(item.getFlag(MODULE_ID,trained)));
        if(obsolete.length)await actor.deleteEmbeddedDocuments('Item',obsolete.map(item=>item.id));
      }
    });
  };
  for(const hook of ['updateWorldTime','canvasReady','deleteActiveEffect'])Hooks.on(hook,sweep);
  Hooks.on('preCreateActiveEffect',effect=>{
    if(effect.parent?.documentName!=='Actor'||timer(effect)?.traditionTattoo)return;
    if(traditionWard(effect.parent,{name:effect.name},null))return false;
  });
}
