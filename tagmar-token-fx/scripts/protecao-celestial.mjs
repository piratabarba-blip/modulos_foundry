import {MODULE_ID} from './core.mjs';
import {apeloEnvoys} from './apelo.mjs';
import {calendarNow} from './timers.mjs';

const prayerFlag='celestialPrayer', angelFlag='prayerEnvoy';
const statuses='flags.'+MODULE_ID+'.castRequest.status';
const stamp=()=>calendarNow(game)??game.time.worldTime;
const fold=text=>String(text??'').normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();
const esc=text=>foundry.utils.escapeHTML(String(text));
const ef=actor=>actor.system[actor.type==='NPC'?'ef_npc':'ef']?.value;
const noPrayer=actor=>ef(actor)<=0||actor.statuses.has('unconscious')||
  actor.statuses.has(CONFIG.specialStatusEffects?.DEFEATED??'dead');
const actors=()=>new Map([...game.actors,...game.scenes.contents.flatMap(scene=>scene.tokens.filter(token=>!token.actorLink).map(token=>token.actor))]
  .filter(Boolean).map(actor=>[actor.uuid,actor]));
const forms={III:'iii',IV:'iv',V:'v'};
const blessing=actor=>actor?.getFlag(MODULE_ID,prayerFlag);

function matchesType(string,type){
  return new RegExp('\\benviado\\b.*\\btipo\\s+'+forms[type]+'\\b','u').test(fold(string));
}

async function findForms(caster,deity,types){
  const pack=game.packs.get(game.system.id+'.criaturas-t3er');

  const target=fold(deity);
  return Promise.all(types.map(async type=>{
    const [envoy]=await apeloEnvoys(caster,{III:3,IV:4,V:5}[type],deity);
    if(envoy)return {type,uuid:envoy.formUuid,variant:true};
    const index=await pack?.getIndex()??[];
    const same=index.find(row=>matchesType(row.name,type)&&fold(row.name).startsWith(target+' '));
    const origin=index.find(row=>matchesType(row.name,type)&&fold(row.name).startsWith('enviado '));
    const form=(same??origin)&&await pack.getDocument((same??origin)._id);
    if(form?.type!=='NPC')throw Error('Não encontrei Enviado Tipo '+type+' no compêndio.');
    return {type,uuid:form.uuid,variant:Boolean(same)};
  }));
}

async function createEnvoys(caster,link){
  const scene=game.scenes.get(link.sceneId),source=scene?.tokens.get(link.sourceId);
  if(!source)throw Error('O token do sacerdote já não está na cena.');
  const created=[],tokens=[];
  try{
    const step=scene.grid.size;
    for(const [index,entry] of link.forms.entries()){
      const form=await fromUuid(entry.uuid);
      if(form?.type!=='NPC'||!matchesType(form.name,entry.type))throw Error('Ficha do Enviado indisponível.');
      const data=form.toObject(),prototype=source.toObject();
      for(const key of ['_id','folder','_stats','sort'])delete data[key];
      const role=index===0?'Missão':'Proteger o sacerdote';
      data.name=form.name+(entry.variant?'':' · '+link.deity)+' · '+role;
      data.ownership={default:0};
      data.flags={...data.flags,[MODULE_ID]:{[angelFlag]:link.id}};
      for(const attribute of ['INT','AUR','CAR','FOR','FIS','AGI','PER'])
        data.system.atributos[attribute]=(Number(data.system.atributos[attribute])||0)+(Number(caster.system.atributos?.[attribute])||0);
      const actor=await Actor.create(data,{renderSheet:false});
      created.push(actor);
      const texture=form.prototypeToken.texture?.src??form.img;
      const width=form.prototypeToken.width??1,height=form.prototypeToken.height??1;
      const candidates=[[source.width,0],[-width,0],[0,source.height],[0,-height]];
      const chosen=candidates.map(([dx,dy])=>({x:source.x+dx*step,y:source.y+dy*step})).find(({x,y})=>
        !tokens.some(token=>token.x===x&&token.y===y)&&scene.dimensions.rect.contains(x,y)&&
        scene.dimensions.rect.contains(x+width*step-1,y+height*step-1));
      if(!chosen)throw Error('Deixe espaço perto do sacerdote para os Enviados.');
      const [token]=await scene.createEmbeddedDocuments('Token',[{...prototype,...chosen,width,height,actorId:actor.id,actorLink:true,
        _id:undefined,delta:{},effects:[],flags:{},name:data.name,texture:{src:texture}}]);
      tokens.push(token);
    }
    await caster.setFlag(MODULE_ID,prayerFlag,{...link,created:true,
      tokens:tokens.map(token=>({id:token.id,actorId:token.actorId}))});
  }catch(error){
    if(tokens.length)await scene.deleteEmbeddedDocuments('Token',tokens.map(token=>token.id));
    if(created.length)await Actor.deleteDocuments(created.map(actor=>actor.id));
    throw error;
  }
}

export async function invokeCelestialGuard({item,c,source,record,message,karma,pay,applyMarker}){
  const caster=item.actor, configured=caster.system.deus?.trim(),declared=record?.subject?.trim(),deity=configured||declared;
  if(!karma||noPrayer(caster)||blessing(caster)||!deity)
    throw Error('Informe a divindade e confira que o sacerdote pode iniciar a oração.');
  if(configured&&declared&&fold(configured)!==fold(declared))throw Error('A divindade deve coincidir com a ficha do sacerdote.');
  if(!caster.items.some(entry=>entry.type==='Magia'&&fold(entry.name)==='apelo'&&Number(entry.system.nivel)>=10))
    throw Error('Proteção Celestial exige Apelo 10.');
  const id=message.id,forms=await findForms(caster,deity,c.celestialGuard.types),delay=c.celestialGuard.delay;
  const link={id,sceneId:source.parent.id,sourceId:source.id,starts:stamp()+delay*15,deity,forms,whisper:message.whisper};
  await message.update({[statuses]:'running'});
  let marker;
  try{
    await applyMarker(caster,item,{reviewedLevel:c.reviewedLevel,markerKey:id,effectName:'Proteção Celestial · Oração',
      effectCondition:'Enquanto continuar orando',blocksSpells:true,blocksWeaponAttacks:true,blocksTraining:true,
      effectNote:'Remova este efeito para encerrar a oração e devolver os Enviados. O Enviado menor protege o sacerdote quando houver dois.'},
      source.object,id,message.whisper);
    marker=caster.effects.find(effect=>effect.getFlag(MODULE_ID,'spellTimer')?.markerKey===id);
    if(!marker)throw Error('A oração não pôde ser registrada.');
    await pay(caster,karma,{['flags.'+MODULE_ID+'.'+prayerFlag]:{...link,marker:marker.id}});
  }catch(error){
    if(marker)await marker.delete();
    throw error;
  }
  if(!delay){
    try{await createEnvoys(caster,blessing(caster));}
    catch(error){await closePortal(caster,blessing(caster),marker);throw error;}
  }
  await message.update({[statuses]:'done',content:'<p>Proteção Celestial · '+esc(deity)+'. Enviados '+forms.map(entry=>entry.type).join(' e ')+
    (delay?' após '+delay+' rodada(s).':'.')+' Para fechar o portal, encerre o efeito de oração.</p>'});
}

async function closePortal(actor,link,marker){
  const scene=game.scenes.get(link.sceneId);
  for(const entry of link.tokens??[]){
    if(scene?.tokens.get(entry.id)?.actorId===entry.actorId)await scene.tokens.get(entry.id).delete();
    const envoy=game.actors.get(entry.actorId);
    if(envoy?.getFlag(MODULE_ID,angelFlag)===link.id)await envoy.delete();
  }
  await actor.unsetFlag(MODULE_ID,prayerFlag);
  if(marker)await marker.delete();
}

export function registerCelestialGuard(enqueue,isGM){
  const sweep=()=>{
    if(!isGM())return;
    void enqueue(async()=>{
      for(const actor of actors().values()){
        const link=blessing(actor);
        if(!link)continue;
        const marker=actor.effects.get(link.marker),scene=game.scenes.get(link.sceneId);
        if(!marker||marker.disabled||noPrayer(actor)||!scene?.tokens.has(link.sourceId)){
          await closePortal(actor,link,marker);
          continue;
        }
        if(!link.created&&stamp()>=link.starts){
          try{await createEnvoys(actor,link);}
          catch(error){
            await closePortal(actor,link,marker);
            await ChatMessage.create({whisper:link.whisper,content:'<p>Proteção Celestial encerrada. '+esc(error.message)+'</p>'});
          }
        }
      }
    });
  };
  Hooks.on('updateWorldTime',sweep);
  Hooks.on('canvasReady',sweep);
  Hooks.on('deleteActiveEffect',effect=>{if(blessing(effect.parent)?.marker===effect.id)sweep();});
  Hooks.on('updateActiveEffect',effect=>{if(blessing(effect.parent)?.marker===effect.id)sweep();});
  Hooks.on('updateActor',(actor,changed)=>{if(blessing(actor)&&(changed.system?.ef||changed.system?.ef_npc||changed.statuses))sweep();});
  Hooks.on('deleteToken',sweep);
}

