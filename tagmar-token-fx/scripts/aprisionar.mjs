import {spellResistance} from './spell-resistance.mjs';
import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';

const read=effect=>effect?.getFlag(MODULE_ID,'spellTimer');
const flags='flags.'+MODULE_ID;
const escape=value=>foundry.utils.escapeHTML(String(value));

function active(effect,state){
  if(!state||effect.disabled||effect.isSuppressed||state.expired)return false;
  const now=state.clock==='world'?game.time.worldTime:calendarNow(game);
  return !Number.isFinite(state.endsAt)||!Number.isFinite(now)||now<state.endsAt;
}

export function prisonShell(actor){
  return actor?.effects.find(effect=>{
    const state=read(effect);
    return state?.prisonShell&&active(effect,state);
  });
}

export function prisonFatigue(actor){
  return actor?.effects.some(effect=>{
    const state=read(effect);
    return state?.prisonFatigue&&active(effect,state);
  })??false;
}

export function exhaustedAttackDamage(actor,damage){
  return prisonFatigue(actor)?Math.floor(damage*0.75):damage;
}

export function availablePrison(item,target){
  if(!target?.actor||target.actor.uuid===item.actor.uuid||!['Personagem','NPC'].includes(target.actor.type))
    throw Error('Marque outra criatura para aprisionar.');
  if(prisonShell(target.actor))throw Error('Essa criatura já está aprisionada.');
  const actors=new Map([...game.actors,...Array.from(game.scenes).flatMap(scene=>scene.tokens.map(token=>token.actor))]
    .filter(Boolean).map(actor=>[actor.uuid,actor]));
  if([...actors.values()].some(actor=>read(prisonShell(actor))?.prisonShell?.caster===item.actor.uuid))
    throw Error('O evocador de Aprisionar já mantém uma vítima presa.');
}

export async function createPrison(item,config,target,force,message,applyMarker){
  const result=await spellResistance(target.actor,force,'Magía',{whisper:message.whisper,card:message,token:target});
  if(typeof result?.success!=='boolean')throw Error('O sistema precisa retornar o resultado da RM.');
  if(result.success)return null;
  const shell={...config.prisonShell,caster:item.actor.uuid,force,token:target.uuid,whisper:message.whisper,cast:message.id};
  await applyMarker(target.actor,item,{
    ...config,prisonShell:shell,markerKey:message.id,blocksMovement:true,
    blocksSpells:true,blocksWeaponAttacks:true,blocksTraining:true
  },target.object,message.id,message.whisper);
  const effect=prisonShell(target.actor);
  if(!effect)throw Error('A prisão não ficou registrada.');
  return effect;
}

export async function strikePrison(mark,token,damage,applyMarker,whisper){
  const shell=read(mark)?.prisonShell,actor=mark.parent;
  if(!shell||prisonShell(actor)?.id!==mark.id||!Number.isSafeInteger(damage)||damage<=0)
    throw Error('Informe um dano válido contra uma prisão ativa.');
  if(damage<=shell.ef)return {released:false,remainder:0,summary:'A prisão resistiu. Danos de ataques diferentes não se somam.'};
  const remainder=damage-shell.ef;
  if(!token?.actor||token.actor.uuid!==actor.uuid||typeof actor._aplicarDano!=='function')
    throw Error('A ficha do prisioneiro precisa estar nesta cena.');
  const result=await actor._rollResistencia(shell.force,'Física',{whisper});
  if(typeof result?.success!=='boolean')throw Error('O sistema precisa retornar o resultado da RF.');
  await mark.update({disabled:true,[flags+'.spellTimer.expired']:true});
  await actor._aplicarDano({valor:remainder,isCura:false,curaTipo:null,isCritico:false},token);
  if(!result.success&&(shell.stunRounds??3)>0){
    const source={uuid:read(mark).source,name:'Aprisionar',img:mark.img,actor};
    await applyMarker(actor,source,{
      reviewedLevel:read(mark).effectLevel,effectName:'Aprisionar · atordoamento',markerKey:shell.cast+'-stun',
      duration:shell.stunRounds??3,unit:'rounds',conditionStatus:'stun',blocksSpells:true,blocksWeaponAttacks:true,
      blocksTraining:true,blocksMovement:true
    },token,shell.cast,whisper);
  }
  return {released:true,remainder,summary:'Prisão rompida. Excedente de '+remainder+' de dano. '+(result.success?'Passou na RF.':'Falhou na RF. Rodadas de atordoamento: '+(shell.stunRounds??3)+'.')};
}

export function registerPrisons(enqueue,primary,applyMarker){
  const clean=(effect,deleted)=>{
    const state=read(effect),shell=state?.prisonShell,actor=effect.parent;
    if(primary()?.id!==game.user.id||!shell||shell.fatigueHours===0||(!deleted&&!effect.disabled&&!state.expired))return;
    void enqueue(async()=>{
      const key=shell.cast+'-fatigue';
      if(actor.effects.some(other=>read(other)?.markerKey===key)||!actor.items)return;
      const token=(await fromUuid(shell.token))?.object;
      const source={uuid:state.source,name:'Aprisionar',img:effect.img,actor};
      await applyMarker(actor,source,{
        reviewedLevel:state.effectLevel,effectName:'Aprisionar · cansaço',markerKey:key,
        duration:shell.fatigueHours??2,unit:'hours',skillModifier:-1,prisonFatigue:true,effectNote:'−1 em habilidades e −25% no dano dos ataques.'
      },token,shell.cast,shell.whisper);
    });
  };
  Hooks.on('updateActiveEffect',effect=>clean(effect,false));
  Hooks.on('deleteActiveEffect',effect=>clean(effect,true));
  Hooks.on('renderChatMessageHTML',(message,html)=>{
    const root=html instanceof HTMLElement?html:html?.[0],button=root?.querySelector('[data-strike-prison]');
    if(!button)return;
    if(primary()?.id!==game.user.id){button.remove();return;}
    button.addEventListener('click',async()=>{
      const mark=await fromUuid(button.dataset.strikePrison),shell=mark&&read(mark)?.prisonShell;
      if(!shell||shell.cast!==message.id||prisonShell(mark.parent)?.id!==mark.id){
        ui.notifications.warn('A prisão já foi encerrada.');return;
      }
      const amount=await foundry.applications.api.DialogV2.wait({
        window:{title:'Golpe contra a prisão · Defesa P'+shell.defense},
        content:'<label>Dano de um golpe<input name="damage" type="number" min="1" step="1" required></label>',
        buttons:[{action:'apply',label:'Aplicar dano',default:true,callback:(_event,control)=>control.form.elements.damage.valueAsNumber},
          {action:'cancel',label:'Cancelar',callback:()=>null}],rejectClose:false
      });
      if(amount!==null)void enqueue(async()=>{
        const token=(await fromUuid(shell.token))?.object;
        const result=await strikePrison(mark,token,amount,applyMarker,message.whisper);
        await ChatMessage.create({whisper:message.whisper,content:'<p>'+escape(result.summary)+'</p>'});
      });
    });
  });
}
