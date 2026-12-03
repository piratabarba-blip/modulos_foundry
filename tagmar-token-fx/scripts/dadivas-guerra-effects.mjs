import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';
import {battleInScene} from './battle-grants.mjs';
import {secondsFor} from './cast-rules.mjs';

const ledgerKey='divineWarRequests';
const status='flags.'+MODULE_ID+'.castRequest.status';
const timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const norm=value=>String(value??'').normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();
const esc=value=>foundry.utils.escapeHTML(String(value));
const gods=new Set(['blator','crezir','crizagom','crisagom']);
const allowed=['Voz de Comando','Remover Debilitações','Contra-ataque','Combate com Escudo','Mira','Golpe Letal','Leitura da Batalha','Escolta','Dano Agravado'];

function ledger(actor){
  const previous=actor.getFlag(MODULE_ID,ledgerKey)??{};
  return {count:previous.count??0,day:previous.day??null};
}

async function template(actor,choice,limit){
  const name=allowed.slice(0,limit).find(value=>norm(value)===norm(choice));
  if(!name)throw Error('Escolha uma técnica permitida no nível atual.');
  const own=actor.items.find(row=>row.type==='Tecnica_Combate'&&norm(row.name)===norm(name)&&!row.getFlag(MODULE_ID,'spiritBorrowed'));
  if(own)return own;
  for(const id of ['criando-fichas-t3er','terras-selvagens-t3er','criando-fichas']){
    const pack=game.packs.get(game.system.id+'.'+id);
    if(!pack||pack.documentName!=='Item')continue;
    const entry=(await pack.getIndex()).find(row=>row.type==='Tecnica_Combate'&&norm(row.name)===norm(name));
    if(entry)return pack.getDocument(entry._id);
  }
  throw Error('A técnica '+name+' não foi encontrada no compêndio.');
}

async function lendTechnique({item,c,rule,source,scene,record,message,karma,pay,applyMarker}){
  const actor=item.actor,base=await template(actor,record?.subject,rule.limit);
  const force=Math.max(1,Math.trunc(karma.force));
  const raw=base.toObject();
  for(const field of ['_id','folder','_stats','ownership','sort'])delete raw[field];
  delete raw.flags?.[MODULE_ID];
  delete raw.flags?.tagmarSync?.environmentalTechnique;
  raw.flags={...raw.flags,[MODULE_ID]:{spiritBorrowed:message.id}};
  raw.system={...raw.system,nivel:force,bonus:0,ajuste:{...raw.system.ajuste,atributo:'',valor:0},fa:force};
  const battle=rule.combat?battleInScene(scene):null;
  await message.update({[status]:'running'});
  await pay(actor,karma);
  const [granted]=await actor.createEmbeddedDocuments('Item',[raw]);
  try{
    await applyMarker(actor,item,{...c,effectName:item.name+' · '+base.name,markerKey:message.id,
      effectNote:'FA '+force+'. Imperícia e limite de uso dispensados durante a dádiva.',
      ...(rule.combat?{effectCondition:'Até o fim do '+(battle?'combate atual':'próximo combate'),
        battleGrant:{kind:'warTechnique',sceneId:scene.id,combatId:battle?.id??null}}:{}),
      spiritTrainingState:{benefits:[],created:[granted.id],cast:message.id}
    },source.object,message.id,message.whisper);
  }catch(error){await granted.delete();throw error;}
  await message.update({[status]:'done',content:'<p><strong>'+esc(base.name)+'</strong> disponível na ficha com FA '+force+'.</p>'});
}

async function offerIntervention({item,c,rule,source,scene,targetIds,record,sender,message,karma,pay,applyMarker,previous}){
  const battle=battleInScene(scene);
  if(!battle)throw Error('A intervenção exige uma situação crítica durante o combate.');
  const today=Math.floor((calendarNow(game)??game.time.worldTime)/86400);
  if(previous.day===today)throw Error('A intervenção divina já foi usada hoje.');
  const declared=targetIds.map(id=>scene.tokens.get(id)).filter(token=>token?.actor&&token.actor.uuid!==item.actor.uuid);
  if(declared.length<rule.minAllies||declared.length>rule.maxAllies||new Set(declared.map(token=>token.actor.uuid)).size!==declared.length)
    throw Error('Confira o grupo de beneficiados neste nível.');
  if(declared.some(token=>token.hidden&&!sender.isGM))throw Error('Confira os alvos marcados na cena.');
  const count=previous.count+1;
  await message.update({[status]:'running'});
  await pay(item.actor,karma);
  await item.actor.setFlag(MODULE_ID,ledgerKey,{count,day:today});
  for(const token of [source,...declared])await applyMarker(token.actor,item,{...c,effectName:item.name+' · intervenção',markerKey:message.id,
    effectCondition:'Até o fim da situação crítica',battleGrant:{kind:'warIntervention',combatId:battle.id,cast:message.id},
    effectNote:record.subject
  },token.object,message.id,message.whisper);
  await message.update({[status]:'done',
    ['flags.'+MODULE_ID+'.divineWarRecord']:{actor:item.actor.uuid,combat:battle.id,cast:message.id},
    content:'<p><strong>Intervenção divina</strong> · '+esc(record.subject)+'</p><p>'+
      (count>=3?'Três pedidos registrados. A mestragem poderá liberar uma nova evocação após a retribuição.':'Pedidos até a próxima retribuição: '+count+' de 3.')+'</p>'});
}

export async function resolveWarBlessing(options){
  const {item,c,karma}=options,actor=item.actor;
  const god=actor.system.deus?.value??actor.system.deus?.nome??actor.system.deus;
  if(typeof god==='string'&&god.trim()&&!gods.has(norm(god)))throw Error('Dádivas da Guerra é um milagre de Blator, Crizagom ou Crezir.');
  const previous=ledger(actor),rule=c.warBlessing;
  if(previous.count>=3)throw Error('O sacerdote precisa cumprir a retribuição antes de evocar Dádivas da Guerra novamente.');
  if(!karma)throw Error('Informe o Karma da evocação.');
  if(rule.kind==='intervention')return offerIntervention({...options,rule,previous});
  return lendTechnique({...options,rule});
}

export function registerWarBlessings(enqueue,primary){
  const activeGM=()=>primary()?.id===game.user.id;
  Hooks.on('combatStart',combat=>{
    if(!activeGM()||!combat.scene)return;
    const actors=new Set(combat.combatants.map(fighter=>fighter.actor).filter(Boolean));
    void enqueue(async()=>{
      for(const actor of actors)for(const effect of actor.effects){
        const state=timer(effect)?.battleGrant;
        if(effect.disabled||state?.kind!=='warTechnique'||state.combatId||state.sceneId!==combat.scene.id)continue;
        await effect.update({['flags.'+MODULE_ID+'.spellTimer.battleGrant.combatId']:combat.id});
      }
    });
  });
  Hooks.on('renderChatMessageHTML',(message,html)=>{
    const record=message.getFlag(MODULE_ID,'divineWarRecord');
    if(!record||!activeGM()||!html?.append)return;
    const container=document.createElement('div');
    for(const [label,action] of [['Encerrar intervenção','end'],['Registrar retribuição cumprida','settle']]){
      const button=document.createElement('button');button.type='button';button.textContent=label;
      button.addEventListener('click',()=>{
        if(!activeGM())return;
        void enqueue(async()=>{
          const actor=await fromUuid(record.actor);
          if(action==='settle'){
            if(!actor||ledger(actor).count<3)return;
            await actor.setFlag(MODULE_ID,ledgerKey,{...ledger(actor),count:0});
            ui.notifications.info('Retribuição registrada.');
          }else{
            const battle=game.combats.get(record.combat),actors=new Set(battle?.scene?.tokens.map(token=>token.actor).filter(Boolean)??[]);
            if(actor)actors.add(actor);
            for(const member of actors){
              const ids=member.effects.filter(effect=>timer(effect)?.battleGrant?.cast===record.cast).map(effect=>effect.id);
              if(ids.length)await member.deleteEmbeddedDocuments('ActiveEffect',ids);
            }
          }
        });
      });
      container.append(button);
    }
    html.append(container);
  });
}
