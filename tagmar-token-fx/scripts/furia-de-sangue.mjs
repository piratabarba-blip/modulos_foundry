import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';
import {battleInScene} from './battle-grants.mjs';

const flag='flags.'+MODULE_ID+'.spellTimer';
const timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const energy=(actor,key)=>'system.'+key+(actor.type==='NPC'?'_npc':'')+'.value';
const escape=value=>foundry.utils.escapeHTML(String(value));
const weapon=item=>item?.type==='Combate'&&item.system.tipo!==''&&item.system.tipo!=='MAG'&&
  !item.flags?.tagmarSync?.healTarget&&!item.flags?.tagmarSync?.healingMode;

export const bloodFuryTiers={
  1:{level:1,bonus:2,minimumEF:-5,load:'normal',first:'inimigos, neutros e aliados',knockdown:null},
  3:{level:3,bonus:3,minimumEF:-10,load:'média',first:'inimigos, depois neutros',knockdown:{blunt:1500,other:500}},
  5:{level:5,bonus:6,minimumEF:-15,load:'alta',first:'livre',knockdown:{blunt:3000,other:1000}}
};

function active(effect){
  const state=timer(effect);
  if(!state?.bloodFury||effect.disabled||effect.isSuppressed||state.expired)return false;
  const now=state.clock==='world'?game.time.worldTime:calendarNow(game);
  return now!==null&&now<state.endsAt;
}

export const bloodFuryEffect=actor=>actor?.effects?.find(active);
export const bloodFuryWeapon=item=>weapon(item)&&Boolean(bloodFuryEffect(item.actor));
export function bloodFuryEFMinimum(actor){
  const effect=bloodFuryEffect(actor);
  return effect?timer(effect).bloodFury.minimumEF:0;
}

function multiplierFor(fury,target,scene){
  const combat=scene&&battleInScene(scene);
  const doubled=combat?.id&&combat.id===fury.hitCombat&&fury.wounded.includes(target?.uuid);
  return doubled?(fury.multiplier??2):1;
}
export function bloodFuryAttackBonus(item,target,scene,damage=false){
  if(!bloodFuryWeapon(item))return 0;
  const fury=timer(bloodFuryEffect(item.actor)).bloodFury;
  return (damage?fury.damage??fury.bonus:fury.bonus)*multiplierFor(fury,target,scene);
}

export async function bloodFuryKnockdown(item,target,scene){
  const fury=timer(bloodFuryEffect(item.actor)).bloodFury;
  if(!fury.knockdown)return '';
  const multiplier=multiplierFor(fury,target,scene);
  const {other,blunt}=fury.knockdown;
  const weight=Number(target.system.peso);
  if(!Number.isFinite(weight)||weight<=0)
    return 'Confira na mesa o peso para a queda por crítico. Limites: '+other*multiplier+' kg com armas em geral ou '+blunt*multiplier+' kg com esmagamento ou mãos nuas.';
  if(weight<=other*multiplier){
    const prone=CONFIG.specialStatusEffects?.PRONE??'prone';
    if(CONFIG.statusEffects.some(status=>status.id===prone))await target.toggleStatusEffect(prone,{active:true});
    return 'Alvo derrubado pela Fúria de Sangue.';
  }
  if(weight<=blunt*multiplier)
    return 'Se o ataque foi com as mãos nuas ou arma de esmagamento, a Fúria de Sangue também derruba este alvo.';
  return '';
}

export async function recordBloodFuryAttack(item,token,scene,result,beforeEF,beforeEH,criticalCombat=undefined){
  if(!bloodFuryWeapon(item))return;
  const effect=bloodFuryEffect(item.actor),fury=timer(effect).bloodFury;
  const combat=battleInScene(scene);
  if(!combat||criticalCombat!==undefined&&criticalCombat!==combat.id)return;
  const target=token?.actor;
  const update=criticalCombat===undefined?{
    [flag+'.bloodFury.attackCombat']:combat.id,
    [flag+'.bloodFury.attackRound']:combat.round
  }:{};
  if(target&&!result.critical){
    const get=key=>foundry.utils.getProperty(target,energy(target,key));
    if(get('ef')<beforeEF||result.percent>=100&&get('eh')<beforeEH){
      const wounded=fury.hitCombat===combat.id?fury.wounded:[];
      update[flag+'.bloodFury.hitCombat']=combat.id;
      update[flag+'.bloodFury.wounded']=[...new Set([...wounded,target.uuid])];
    }
  }
  if(Object.keys(update).length)await effect.update(update);
}

export function prepareBloodFury(item,scene,cost=2){
  if(bloodFuryEffect(item.actor))throw Error('O evocador já está sob Fúria de Sangue.');
  const ef=foundry.utils.getProperty(item.actor,energy(item.actor,'ef'));
  if(!Number.isSafeInteger(cost)||cost<0||cost&&(!Number.isFinite(ef)||ef<cost))throw Error('O sacrifício da Fúria de Sangue exige '+cost+' EF disponíveis.');
  const combat=battleInScene(scene);
  return {changes:cost?{[energy(item.actor,'ef')]:ef-cost}:{},
    tracking:{hitCombat:combat?.id??null,wounded:[],attackCombat:null,attackRound:null,
      startCombat:combat?.id??null,startRound:combat?.round??null}};
}

export function bloodFuryDegrees(item){
  const e=item?.type==='Habilidade'&&bloodFuryEffect(item.actor);
  const profile=e&&timer(e).bloodFury;
  if(profile?.strength==null)return {shift:0,scent:0};
  const attribute=item.system.ajuste?.atributo;
  return {
    shift:attribute==='FOR'?-profile.strength:attribute==='CAR'?profile.charisma:0,
    scent:/^(seguir trilhas|usar (os )?sentidos)$/i.test(item.name)?profile.scent:0
  };
}

export function bloodFurySkillNote(item){
  if(item.type!=='Habilidade'||!bloodFuryEffect(item.actor))return '';
  const attribute=item.system.ajuste?.atributo;
  const fury=timer(bloodFuryEffect(item.actor)).bloodFury;
  if(fury.strength!=null&&item.id)return '';
  const force=fury.strength??1, charisma=fury.charisma??1;
  const scent=fury.scent&&/^(seguir trilhas|usar (os )?sentidos)$/i.test(item.name);
  const note=[attribute==='FOR'&&force?'reduza a dificuldade em '+force+' grau(s)':null,
    attribute==='CAR'&&charisma?'aumente a dificuldade em '+charisma+' grau(s). O autocontrole usa dificuldade Média':null,
    scent?'contra quem perdeu EF, reduza a dificuldade em '+fury.scent+' grau(s)':null].filter(Boolean).join('. ');
  return note?'<p><strong>Fúria de Sangue</strong> · '+escape(note)+'.</p>':'';
}

export function blockIntellect(actor,attribute){
  if(attribute!=='INT'||!bloodFuryEffect(actor)||timer(bloodFuryEffect(actor)).bloodFury.blockInt===false)return false;
  ui.notifications.warn('O teste de Intelecto falha automaticamente durante Fúria de Sangue.');
  return true;
}

export function furyControls(){
  return '<button type="button" data-furia-sangue="pursuit">Registrar perseguição nesta rodada</button>'+
    '<button type="button" data-furia-sangue="end">Encerrar a fúria</button>';
}

export function registerBloodFury(enqueue,primary){
  const isGM=()=>primary()?.id===game.user.id;
  function onEnd(effect){
    const actor=effect.parent;
    if(!isGM()||!(timer(effect)?.bloodFury||timer(effect)?.paint?.floor)||!actor?.system)return;
    void enqueue(async()=>{
      const status=CONFIG.specialStatusEffects?.DEFEATED??'dead';
      const value=foundry.utils.getProperty(actor,energy(actor,'ef'));
      if(value<(game.modules.get(MODULE_ID)?.api?.bloodFuryEFMinimum?.(actor)??0)&&!actor.statuses.has(status))await actor.toggleStatusEffect(status,{active:true,overlay:false});
    });
  }
  Hooks.on('deleteActiveEffect',onEnd);
  Hooks.on('updateActiveEffect',(effect,changes)=>{if(changes.disabled===true)onEnd(effect);});
  const proto=CONFIG.Actor.documentClass?.prototype;
  const roll=proto?._rollAtributo;
  if(roll&&!roll.bloodFury){
    async function adjusted(attribute,...args){
      if(blockIntellect(this,attribute))return;
      const note=bloodFurySkillNote({type:'Habilidade',actor:this,system:{ajuste:{atributo:attribute}}});
      if(note)await ChatMessage.create({speaker:ChatMessage.getSpeaker({actor:this}),content:note});
      return roll.call(this,attribute,...args);
    }
    adjusted.bloodFury=true;
    proto._rollAtributo=adjusted;
  }
  Hooks.on('updateCombat',(combat,changes)=>{
    if(!isGM()||!combat.started||!Object.hasOwn(changes,'round'))return;
    void enqueue(async()=>{
      const actors=new Map(combat.combatants.filter(entry=>entry.actor).map(entry=>[entry.actor.uuid,entry.actor]));
      for(const actor of actors.values()){
        const effect=bloodFuryEffect(actor);
        if(!effect)continue;
        const state=timer(effect).bloodFury;
        if(state.track===false)continue;
        if(state.startCombat!==combat.id){
          await effect.update({[flag+'.bloodFury.startCombat']:combat.id,[flag+'.bloodFury.startRound']:combat.round});
          continue;
        }
        if(combat.round<=state.startRound+1||state.attackCombat===combat.id&&state.attackRound>=combat.round-1)continue;
        await effect.delete();
        await ChatMessage.create({speaker:ChatMessage.getSpeaker({actor}),content:'<p>Fúria de Sangue terminou. A rodada passou sem ataque ou perseguição registrada.</p>'});
      }
    });
  });
  Hooks.on('renderChatMessageHTML',(message,html)=>{
    const root=html instanceof HTMLElement?html:html?.[0];
    for(const button of root?.querySelectorAll('[data-furia-sangue]')??[]){
      if(!isGM()){button.remove();continue;}
      button.addEventListener('click',()=>{
        void enqueue(async()=>{
          const request=message.getFlag(MODULE_ID,'castRequest');
          if(request?.status!=='done')return;
          const item=await fromUuid(request.itemUuid);
          const effect=bloodFuryEffect(item?.actor);
          if(!effect||timer(effect).markerKey!==message.id)return;
          if(button.dataset.furiaSangue==='end'){
            await effect.delete();
            return;
          }
          const scene=game.scenes.get(request.sceneId);
          const combat=scene&&battleInScene(scene);
          if(!combat){ui.notifications.warn('Inicie o combate para registrar a rodada de perseguição.');return;}
          await effect.update({[flag+'.bloodFury.attackCombat']:combat.id,[flag+'.bloodFury.attackRound']:combat.round});
        });
      });
    }
  });
}
