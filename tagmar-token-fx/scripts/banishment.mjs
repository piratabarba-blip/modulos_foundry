import {spellResistance} from './spell-resistance.mjs';
import {MODULE_ID} from './core.mjs';
import {chimeraPower} from './quimera-e-besta.mjs';
import {symbiosisImmune} from './simbionte-infernal.mjs';
import {center} from './resistance-areas.mjs';

const flag='planeDeparture';
const scoped='flags.'+MODULE_ID;
const escape=text=>foundry.utils.escapeHTML(String(text));
const fold=name=>String(name??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();

export function elementalRank(actor){
  const sync=actor.flags?.tagmarSync;
  const identity=fold(sync?.syncKey??actor.name);
  if(sync?.categoryCode&&sync.categoryCode!=='EL')return null;
  if(!/\b(?:paraelemental|elemental)\b/.test(identity))return null;
  if(/\bforte\b/.test(identity))return 'strong';
  if(/\bmedio\b/.test(identity))return 'medium';
  if(/\b(?:fraco|menor)\b/.test(identity))return 'weak';
  if(/\bparaelemental\b/.test(identity)&&Number(actor.system.estagio)===16)return 'strong';
  return null;
}

export function prepareBanishment(scene,source,rule,marked,sender){
  if(!rule)return null;
  const origin=center(source),scale=scene.grid.size/scene.grid.distance;
  if(!origin||!Number.isFinite(scale)||scale<=0)throw Error('Confira a escala da cena para calcular o alcance.');
  const ids=new Set(marked??[]);
  const candidates=[];
  for(const token of scene.tokens){
    if(token.id===source.id||!token.actor||token.getFlag(MODULE_ID,flag)||symbiosisImmune(token.actor)||token.hidden&&!sender.isGM&&rule.kind!=='turn')continue;
    if(!['NPC','Personagem'].includes(token.actor.type))continue;
    const position=center(token);
    if(!position)continue;
    const dz=Number(token.elevation??0)-Number(source.elevation??0);
    const distance=Math.hypot((position.x-origin.x)/scale,(position.y-origin.y)/scale,dz);
    if(['return','turn'].includes(rule.kind)?distance<rule.range:distance<=rule.range+0.001)candidates.push({token,distance});
  }
  candidates.sort((a,b)=>a.distance-b.distance||a.token.id.localeCompare(b.token.id));
  if(rule.kind==='turn'){
    const category=token=>token.actor.flags?.tagmarSync?.categoryCode;
    const eligibleRows=candidates.filter(({token})=>['MV','DE'].includes(category(token))||
      sender.isGM&&!category(token)&&token.actor.type==='NPC'&&ids.has(token.id));
    const eligible=eligibleRows.map(({token,distance})=>({token,distance,stage:Number(token.actor.system.estagio)}))
      .filter(row=>Number.isSafeInteger(row.stage)&&row.stage>=0)
      .sort((a,b)=>a.stage-b.stage||a.distance-b.distance||a.token.id.localeCompare(b.token.id));
    const chosen=[],actors=new Set();
    let remaining=rule.budget;
    for(const row of eligible){
      if(actors.has(row.token.actor.uuid))continue;
      if(row.stage>remaining)break;
      remaining-=row.stage;
      actors.add(row.token.actor.uuid);
      chosen.push({...row,resist:true,private:row.token.hidden&&!sender.isGM,destroy:rule.destroy!==null&&row.stage<=rule.destroy});
    }
    if(!chosen.length)throw Error('Nenhum morto-vivo ou demônio elegível a menos de 20 metros, dentro da cota de Estágio.');
    return chosen;
  }
  if(rule.kind==='expel'){
    const found=candidates.filter(({token})=>ids.has(token.id)&&!chimeraPower(token.actor)&&Number.isFinite(Number(token.actor.system.estagio))&&Number(token.actor.system.estagio)<=rule.stage);
    if(!found.length)throw Error('Marque extraplanares fora do plano de origem dentro do alcance e do Estágio do efeito.');
    return found.map(({token})=>({token,resist:true}));
  }
  const counters={weak:0,medium:0,strong:0},chosen=[];
  for(const {token} of candidates){
    const rank=elementalRank(token.actor),quota=rule.quotas[rank];
    if(!quota||counters[rank]>=quota.total)continue;
    chosen.push({token,resist:counters[rank]>=quota.automatic});
    counters[rank]++;
  }
  if(!chosen.length)throw Error('Nenhum elemental elegível dentro do alcance.');
  return chosen;
}

export async function leaveScene(token,message){
  const combatants=Array.from(game.combats).flatMap(combat=>Array.from(combat.combatants)
    .filter(row=>combat.scene?.id===token.parent.id&&row.tokenId===token.id)
    .map(row=>({combatId:combat.id,id:row.id,wasDefeated:row.defeated})));
  const state={castId:message.id,wasHidden:token.hidden,combatants};
  await token.update({hidden:true,[scoped+'.'+flag]:state});
  for(const entry of combatants){
    if(!entry.wasDefeated)await game.combats.get(entry.combatId)?.combatants.get(entry.id)?.update({defeated:true});
  }
}

export async function restoreDeparture(token,castId,{show=false,relocate}={}){
  const state=token?.getFlag(MODULE_ID,flag);
  if(token?.documentName!=='Token'||state?.castId!==castId)return false;
  const options={animate:false};
  if(relocate)Object.assign(options,{tagmarRegionResolved:true,tagmarWallResolved:true,
    movement:{[token.id]:{waypoints:[{...relocate,action:'displace',snapped:false}]}}});
  await token.update({...relocate,hidden:show?false:state.wasHidden,[scoped+'.'+flag]:null},options);
  for(const entry of state.combatants){
    const row=game.combats.get(entry.combatId)?.combatants.get(entry.id);
    if(row?.tokenId===token.id&&row.defeated!==entry.wasDefeated)await row.update({defeated:entry.wasDefeated});
  }
  return true;
}

export async function resolveTurning(targets,fa,message,{item,config,applyMarker}){
  const lines=[];
  for(const {token,destroy,private:concealed} of targets){
    const actor=token.actor;
    const card=concealed?await ChatMessage.create({
      content:'<p>Esconjuração · criatura oculta.</p>',whisper:game.users.filter(user=>user.isGM).map(user=>user.id)
    }):message;
    const report=async html=>concealed?card.update({content:html}):lines.push(html);
    const result=await spellResistance(actor,fa,'Magía',{whisper:card.whisper,card});
    if(typeof result?.success!=='boolean')throw Error('O teste de RM da criatura não retornou resultado.');
    const target='<p><strong>'+escape(token.name)+'</strong> · ';
    if(result.success){await report(target+'Passou na RM.</p>');continue;}
    const controls=actor.effects.filter(effect=>{
      const kind=effect.getFlag(MODULE_ID,'spellTimer')?.controlKind;
      return !effect.disabled&&(kind==='undead'||kind?.startsWith('demon-'));
    }).map(effect=>effect.id);
    if(controls.length)await actor.deleteEmbeddedDocuments('ActiveEffect',controls);
    if(destroy){
      await leaveScene(token,card);
      await report(target+'Falhou na RM. Corpo destruído. <button type="button" data-restore-departure="'+escape(token.uuid)+'">Recolocar token</button></p>');
    }else{
      await applyMarker(actor,item,{
        reviewedLevel:config.reviewedLevel,duration:1,unit:'days',markerKey:item.actor.uuid,
        effectName:'Esconjuração · fuga',effectNote:'Fuja do evocador '+item.actor.name+' por um dia.'
      },token.object,card.id,card.whisper);
      await report(target+'Falhou na RM. Foge do evocador por um dia.</p>');
    }
  }
  return lines.join('')||'<p>Esconjuração resolvida na área.</p>';
}

export async function resolveBanishment(targets,fa,message){
  const results=[];
  for(const {token,resist} of targets){
    const result=resist?await spellResistance(token.actor,fa,'Magía',{whisper:message.whisper,card:message,token:token}):{success:false};
    if(typeof result?.success!=='boolean')throw Error('O teste de RM da criatura não retornou resultado.');
    if(!result.success)await leaveScene(token,message);
    results.push({name:token.name,uuid:token.uuid,departed:!result.success,rolled:resist});
  }
  return results.map(row=>'<p><strong>'+escape(row.name)+'</strong> · '+(row.departed?
    (row.rolled?'Falhou na RM. ':'')+'Retornou ao plano de origem. <button type="button" data-restore-departure="'+escape(row.uuid)+'">Recolocar token</button>':'Passou na RM.')+'</p>').join('');
}

export function registerDepartures(){
  Hooks.on('renderChatMessageHTML',(message,html)=>{
    const root=html instanceof HTMLElement?html:html?.[0];
    for(const button of root?.querySelectorAll('[data-restore-departure]')??[]){
      if(!game.user.isGM){button.remove();continue;}
      button.addEventListener('click',async()=>{
        button.disabled=true;
        try{
          const token=await fromUuid(button.dataset.restoreDeparture);
          await restoreDeparture(token,message.id);
        }catch(error){ui.notifications.error(error.message);button.disabled=false;}
      });
    }
  });
}
