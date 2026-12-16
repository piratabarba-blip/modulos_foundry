import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';

const dayLength=86400;
const timerOf=effect=>effect?.getFlag(MODULE_ID,'spellTimer');
const currentTime=timer=>timer.clock==='world'?game.time.worldTime:calendarNow(game);
const isWeapon=item=>item?.type==='Combate'&&item.system.tipo&&item.system.tipo!=='MAG';
const escape=text=>foundry.utils.escapeHTML(String(text));

export function honorRelicField(rule,targets){
  if(!rule.honorBond)return '';
  const items=targets.length===1?targets[0].actor?.items.filter(isWeapon)??[]:[];
  return '<label>Arma do portador<select data-honor-relic><option value="">Escolha</option>'+
    items.sort((a,b)=>a.name.localeCompare(b.name,'pt-BR')).map(item=>`<option value="${escape(item.id)}">${escape(item.name)}</option>`).join('')+'</select></label>';
}

export function validateHonorBond(actor,weaponId,level,settings){
  const weapon=actor?.items.get(weaponId);
  if(!isWeapon(weapon))throw Error('Selecione a arma gravada que pertence ao portador.');
  return {weaponId,level,...(settings && typeof settings==="object"?{fx:settings}:{})};
}

function dailyUses(actor,timer){
  const now=currentTime(timer),day=Number.isFinite(now)?Math.floor(now/dayLength):null;
  const used=actor.getFlag(MODULE_ID,'honorRelicUses');
  const maximum=timer.honorBond.fx?.uses??(timer.honorBond.level>=5?2:1);
  return {day,spent:day!==null&&used?.day===day&&used.clock===timer.clock?used.spent:0,maximum};
}

export function honorUsesAvailable(actor,timer){
  const quota=dailyUses(actor,timer);
  return quota.day===null||!isWeapon(actor.items.get(timer.honorBond.weaponId))?0:Math.max(0,quota.maximum-quota.spent);
}

export async function requestHonorUse(actor,effect){
  const timer=timerOf(effect);
  if(!actor.isOwner||!timer?.honorBond||!honorUsesAvailable(actor,timer))throw Error('A relíquia ou seu uso diário está indisponível.');
  const mount=(timer.honorBond.fx?.mount??(timer.honorBond.level===9))&&game.user.targets.size===1?[...game.user.targets][0]:null;
  const text=mount?`<p>Confirme que o portador tem a arma e está montado em ${escape(mount.name)}.</p>`:
    '<p>Confirme que o portador tem consigo a arma vinculada.</p>';
  if(!await foundry.applications.api.DialogV2.confirm({window:{title:'Invocar a honra do lugar'},content:text}))return;
  await ChatMessage.create({user:game.user.id,whisper:[...new Set([game.user.id,...game.users.filter(user=>user.isGM).map(user=>user.id)])],
    content:'<p>Invocando a honra do lugar.</p>',flags:{[MODULE_ID]:{honorRelicRequest:{actor:actor.uuid,effectId:effect.id,
      mount:mount?.document.uuid??null,status:'pending'}}}});
}

function bonusConfig(holder,{level,fx}){
  const giant=level>=7;
  const base=fx??{FOR:1,FIS:level>=3?1:0,AGI:level>=5?1:0};
  const stats=['FOR','FIS','AGI'].filter(a=>base[a]).map(attribute=>({attribute,value:base[attribute]}));
  const suffix=holder.type==='NPC'?'_npc':'';
  const extra=name=>{
    const max=Number(holder.system[name+suffix]?.max);
    const percent=fx?.[name]??(giant?10:0);
    return Number.isFinite(max)&&max>0?Math.floor(max*percent/100):0;
  };
  const temporaryEH=extra('eh'),temporaryEF=extra('ef');
  if(temporaryEH)stats.push({attribute:'EH',value:temporaryEH});
  if(temporaryEF)stats.push({attribute:'EF',value:temporaryEF});
  return {reviewedLevel:level,effectName:'Lugar de Honra · poder da relíquia',unit:'rounds',duration:fx?.rounds??(giant?15:level>=3?10:5),
    useKey:'lugar-de-honra-poder',resourceMode:'bonuses',bonuses:stats,temporaryEH,temporaryEF,strictTemporaryEH:!!fx,strictTemporaryEF:!!fx,
    ...((fx?.size??(giant?10:0))?{effectNote:'Aumento de '+(fx?.size??10)+'% no tamanho. A mesa representa a alteração no mapa.'}:{})};
}

export function registerHonorRelics(enqueue,primary,applyMarker){
  Hooks.on('createChatMessage',message=>{
    const request=message.getFlag(MODULE_ID,'honorRelicRequest');
    if(request?.status!=='pending'||primary()?.id!==game.user.id)return;
    enqueue(async()=>{
      const status='flags.'+MODULE_ID+'.honorRelicRequest.status';
      if(message.getFlag(MODULE_ID,'honorRelicRequest')?.status!=='pending')return;
      try{
        const actor=await fromUuid(request.actor),sender=message.author;
        const effect=actor?.effects?.get(request.effectId),timer=timerOf(effect);
        if(!actor?.testUserPermission(sender,'OWNER')||!timer?.honorBond||effect.disabled||timer.expired)
          throw Error('O vínculo de Lugar de Honra não está disponível.');
        const now=currentTime(timer),bond=timer.honorBond;
        if(!Number.isFinite(now)||now>=timer.endsAt||!honorUsesAvailable(actor,timer))throw Error('A arma, o vínculo ou o limite de usos não permite esta ativação.');
        const item=await fromUuid(timer.source);
        if(item?.type!=='Magia')throw Error('A magia original do vínculo não está disponível.');
        const mount=request.mount?await fromUuid(request.mount):null;
        if(request.mount&&(!(bond.fx?.mount??(bond.level===9))||mount?.documentName!=='Token'||mount.parent?.id!==canvas.scene?.id||
            !mount.actor||mount.actor.uuid===actor.uuid||!['NPC','Personagem'].includes(mount.actor.type)))
          throw Error('Marque uma montaria válida na cena para incluir no poder.');
        if(actor.effects.some(e=>!e.disabled&&!timerOf(e)?.expired&&timerOf(e)?.useKey==='lugar-de-honra-poder'))
          throw Error('O poder desta relíquia ainda está ativo.');
        const quota=dailyUses(actor,timer);
        await message.update({[status]:'running'});
        await actor.setFlag(MODULE_ID,'honorRelicUses',{day:quota.day,clock:timer.clock,spent:quota.spent+1});
        const config=bonusConfig(actor,bond);
        await applyMarker(actor,item,config,null,message.id,message.whisper);
        if(mount){
          const mounted=bonusConfig(mount.actor,bond);
          await applyMarker(mount.actor,item,{...mounted,effectName:'Lugar de Honra · montaria',
            bonuses:mounted.bonuses.filter(bonus=>['EF','EH'].includes(bonus.attribute))},mount.object,message.id,message.whisper);
        }
        await message.update({[status]:'done',content:`<p>${escape(actor.name)} invocou a honra do lugar. Bônus registrados. Usos restantes hoje: ${quota.maximum-quota.spent-1}.</p>`});
      }catch(error){
        const started=message.getFlag(MODULE_ID,'honorRelicRequest')?.status==='running';
        await message.update({[status]:started?'interrupted':'rejected',content:'<p>'+escape(error.message)+(started?' Confira o uso e as fichas antes de tentar novamente.':'')+'</p>'});
      }
    });
  });
}
