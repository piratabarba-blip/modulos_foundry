import {spellRuleName} from './catalogue-spell-text.mjs';
import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';
import {spellFingerprint} from './catalogue-spell-text.mjs';

const day=86400, round=15;
const powerName='<cronoespectro efeitos especiais>';
const spectrum='chronospecterHost', wound='chronospecterWound', exposure='chronospecterSun';
const clock=()=>calendarNow(game)??game.time.worldTime;
const norm=value=>String(value??'').normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();
const field=(actor,pool)=>'system.'+pool+(actor.type==='NPC'?'_npc':'');
const pool=(actor,pool)=>foundry.utils.getProperty(actor,field(actor,pool));
const deadStatus=()=>CONFIG.specialStatusEffects?.DEFEATED??'dead';
const dead=actor=>!actor||actor.statuses.has(deadStatus())||pool(actor,'ef')?.value<=-16;
const allActors=()=>new Map([...game.actors,...Array.from(game.scenes).flatMap(scene=>scene.tokens.map(token=>token.actor))]
  .filter(Boolean).map(actor=>[actor.uuid,actor]));
const intervals=new Map([['humano',5],['pequenino',5],['anao',25],['meio elfo',25],['elfo',50],['elfo florestal',50]]);
const tagged=(actor,key)=>actor?.getFlag(MODULE_ID,key);

export function isChronospecter(actor){
  return Boolean(actor?.type==='NPC'&&actor.items.some(item=>item.type==='Magia'&&norm(spellRuleName(item.name))===powerName&&
    spellFingerprint(item.system.efeito?.trim()||item.system.descricao)==='1606:ed0d9f57494a93d5'));
}

async function deductEF(actor,amount){
  const ef=pool(actor,'ef').value-amount;
  await actor.update({[field(actor,'ef')+'.value']:ef});
  if(ef<=-16&&!actor.statuses.has(deadStatus()))await actor.toggleStatusEffect(deadStatus(),{active:true});
  return ef;
}

async function report(message,description){
  await message.update({['flags.'+MODULE_ID+'.castRequest.status']:'done',content:'<p>'+description+'</p>'});
}

async function expel(host,state){
  const source=await fromUuid(state.source);
  const current=pool(host,'eh').value, saved=state.eh;
  await host.update({[field(host,'eh')+'.max']:saved.max,[field(host,'eh')+'.value']:saved.value});
  await host.unsetFlag(MODULE_ID,spectrum);
  const debt=tagged(host,wound);
  if(debt)await host.setFlag(MODULE_ID,wound,{...debt,lastRest:clock()});
  const marker=host.effects.get(state.marker);
  if(marker)await marker.delete();
  if(source){
    const reserve=pool(source,'eh');
    await source.update({[field(source,'eh')+'.value']:Math.min(reserve.max,Math.max(0,current)),
      ['flags.'+MODULE_ID+'.chronospecterOutsideUntil']:clock()+(clock()-state.start),
      ['flags.'+MODULE_ID+'.-=chronospecterTarget']:null});
  }
}

function raceInterval(actor,input){
  const name=actor.items.find(entry=>entry.type==='Raca')?.name??actor.getFlag(MODULE_ID,'bodyClassification')?.species??input;
  return intervals.get(norm(name).replace(/[-–]+/g,' '))??(norm(input)==='outra racional'?0:undefined);
}

export async function chronospecterPower({item,c,source,target,record,message,applyMarker}){
  const actor=item.actor,mode=c.chronospecter,host=target?.actor,now=clock();
  if(mode==='fly'){
    if(tagged(actor,'chronospecterTarget'))throw Error('O espectro está no corpo de um hospedeiro.');
    if((tagged(actor,'chronospecterNextFlight')??0)>now)throw Error('Aguarde o fim do voo e as oito rodadas de repouso.');
    await applyMarker(actor,item,{...c,effectCondition:null,duration:3,unit:'rounds',markerKey:message.id,
      effectName:'Cronoespectro · Voo',effectNote:'Após pousar, aguarde oito rodadas para voltar a voar.'},source.object,message.id,message.whisper);
    await actor.setFlag(MODULE_ID,'chronospecterNextFlight',now+11*round);
    return report(message,'Voo registrado por três rodadas.');
  }
  if(mode==='sun'||mode==='shade'){
    const hosted=tagged(actor,'chronospecterTarget');
    const recipient=hosted?await fromUuid(hosted):actor;
    if(!recipient)throw Error('O hospedeiro ficou indisponível.');
    if(mode==='sun'){
      if(!tagged(recipient,exposure))await recipient.setFlag(MODULE_ID,exposure,{next:now+(hosted?3600:round),interval:hosted?3600:round});
    }else await recipient.unsetFlag(MODULE_ID,exposure);
    return report(message,mode==='sun'?'Exposição à luz solar registrada.':'Exposição à luz solar encerrada.');
  }
  if(!host||host.uuid===actor.uuid)throw Error('Marque um hospedeiro.');
  if(mode==='release'){
    const link=tagged(host,spectrum);
    if(link?.source!==actor.uuid)throw Error('O alvo não está possuído por este Cronoespectro.');
    await host.unsetFlag(MODULE_ID,exposure);
    await expel(host,link);
    return report(message,'Possessão encerrada. O hospedeiro pode recuperar a EF perdida com descanso completo ou Regeneração 4.');
  }
  if(mode==='rest'){
    const debt=tagged(host,wound);
    if(!debt||tagged(host,spectrum)||dead(host))throw Error('Marque um hospedeiro vivo e liberto com EF a recuperar.');
    if(now-debt.lastRest<day)throw Error('Aguarde um dia de descanso completo.');
    await healWound(host,debt,1,now);
    return report(message,'Um ponto de EF perdido pela possessão foi recuperado.');
  }
  if(dead(actor)||dead(host)||tagged(actor,'chronospecterTarget')||tagged(host,spectrum))
    throw Error('O Cronoespectro ou o hospedeiro não está disponível.');
  const interval=raceInterval(host,record?.subject);
  if(interval===undefined)throw Error('Informe a raça do hospedeiro ou escolha outra racional.');
  const rm=await host._rollResistencia(15,'Magía',{whisper:message.whisper});
  if(typeof rm?.success!=='boolean')throw Error('Confira a RM do hospedeiro.');
  if(rm.success)return report(message,'O hospedeiro passou na RM e evitou a possessão.');
  const original=pool(host,'eh'), replacement=pool(actor,'eh');
  const markerKey=message.id;
  await applyMarker(host,item,{...c,markerKey,effectCondition:'Até expulsão ou morte do hospedeiro',
    effectName:'Cronoespectro · Possessão',effectNote:'Usa a EH do espectro. A aparência envelhece um ano por dia.'},
    target.object,message.id,message.whisper);
  const marker=host.effects.find(effect=>effect.getFlag(MODULE_ID,'spellTimer')?.markerKey===markerKey);
  if(!marker)throw Error('Não foi possível registrar a possessão.');
  await host.update({[field(host,'eh')+'.max']:replacement.max,[field(host,'eh')+'.value']:replacement.value,
    ['flags.'+MODULE_ID+'.'+spectrum]:{source:actor.uuid,start:now,interval,days:0,marker:marker.id,eh:{max:original.max,value:original.value}}});
  await actor.update({['flags.'+MODULE_ID+'.chronospecterTarget']:host.uuid,
    ['flags.'+MODULE_ID+'.-=chronospecterOutsideUntil']:null,['flags.'+MODULE_ID+'.-='+exposure]:null});
  return report(message,'Possessão registrada no hospedeiro após falha na RM. A mestragem conduz as ações e a aparência.');
}

async function healWound(actor,debt,amount,time){
  const ef=pool(actor,'ef');
  const gain=Math.min(amount,debt.points,Math.max(0,ef.max-ef.value));
  const left=debt.points-gain;
  if(gain)await actor.update({[field(actor,'ef')+'.value']:ef.value+gain});
  if(left)await actor.setFlag(MODULE_ID,wound,{points:left,lastRest:time});
  else await actor.unsetFlag(MODULE_ID,wound);
}

export function chronospecterBlocksHealing(actor,item){
  return Boolean(tagged(actor,wound)&&/^curas? fisicas?$/.test(norm(spellRuleName(item.name))));
}

export async function handleChronospecterRemedy(actor,item,level){
  const name=norm(spellRuleName(item.name)), link=tagged(actor,spectrum);
  if(link&&(name==='esconjuracao'||name==='curas espirituais'&&level>=8)){
    await actor.unsetFlag(MODULE_ID,exposure);
    await expel(actor,link);
    return true;
  }
  const debt=tagged(actor,wound);
  if(!link&&debt&&name==='regeneracao'&&level>=4){
    await healWound(actor,debt,debt.points,clock());
    return true;
  }
  return false;
}

export function registerChronospecter(enqueue,isGM){
  Hooks.on('updateWorldTime',()=>{
    if(!isGM())return;
    void enqueue(async()=>{
      const now=clock();
      for(const actor of allActors().values()){
        const link=tagged(actor,spectrum),sun=tagged(actor,exposure),deadline=tagged(actor,'chronospecterOutsideUntil');
        if(link){
          const source=await fromUuid(link.source);
          if(dead(actor)||dead(source)||!actor.effects.has(link.marker)){
            if(sun)await actor.unsetFlag(MODULE_ID,exposure);
            await expel(actor,link);
            continue;
          }
          const elapsed=Math.max(0,Math.floor((now-link.start)/day));
          if(elapsed>link.days){
            const due=link.interval?Math.floor(elapsed/link.interval)-Math.floor(link.days/link.interval):0;
            if(due>0){
              await deductEF(actor,due);
              const prior=tagged(actor,wound);
              await actor.setFlag(MODULE_ID,wound,{points:(prior?.points??0)+due,lastRest:now});
            }
            await actor.setFlag(MODULE_ID,spectrum,{...link,days:elapsed});
            await actor.effects.get(link.marker)?.setFlag(MODULE_ID,'spellTimer.note',
              'Aparência: +'+elapsed+' ano(s). A EH em uso pertence ao Cronoespectro.');
          }
        }
        if(sun&&now>=sun.next&&!dead(actor)){
          const points=1+Math.floor((now-sun.next)/sun.interval);
          await deductEF(actor,points);
          await actor.setFlag(MODULE_ID,exposure,{...sun,next:sun.next+points*sun.interval});
        }
        if(Number.isFinite(deadline)&&now>deadline&&!dead(actor)){
          await actor.toggleStatusEffect(deadStatus(),{active:true});
          await actor.unsetFlag(MODULE_ID,'chronospecterOutsideUntil');
        }
      }
    });
  });
}
