import {fxEnabled} from './fx-enabled.mjs';
import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';
import {spellFingerprint} from './catalogue-spell-text.mjs';

import {curseRule} from './curse-editor.mjs';
import {catalogueSpellData} from './catalogue-spell-data.mjs';

const regenerator='revenantRegeneration';
const profiles=new Map([
  ['<necroarcano efeitos especiais>',{fingerprint:'466:9ee5c49d849f917c',vision:2}],
  ['<vingador negro efeitos especiais>',{fingerprint:'603:9a22c6e6b08ebdbc',vision:4}]
]);
const configs=new WeakMap();
function passive(item,profile){
  if(profile.vision!==4||!fxEnabled())return;
  const edits=item.getFlag(MODULE_ID,'curseEdits');
  if(!edits)return;
  const cached=configs.get(item);
  if(cached?.edits===edits)return cached.value;
  const base=catalogueSpellData['<vingador negro efeitos especiais>'][profile.fingerprint];
  const value=curseRule(item,base)?.levels?.[1]?.variants?.vision?.revenant;
  configs.set(item,{edits,value});
  return value;
}
function profileFor(actor){
  const lab=fxEnabled();
  if(!actor?.items||actor.type!=='NPC'&&!lab)return 0;
  for(const item of actor.items){
    if(item.type!=='Magia')continue;
    const profile=profiles.get(item.name.trim().normalize('NFC').toLowerCase());
    const sight=profile?.vision===2&&lab&&item.getFlag(MODULE_ID,'dimensionSettings')?.[1]?.necroSight;
    if(profile&&(actor.type==='NPC'||sight)&&item.getFlag(MODULE_ID,'customSpellRule')!==true&&
      spellFingerprint(item.system.efeito?.trim()||item.system.descricao)===profile.fingerprint)return {vision:profile.vision,fx:sight?{vision:sight}:passive(item,profile)};
  }
  return 0;
}
const regenerates=actor=>profileFor(actor).vision===4;
export const isRevenant=actor=>{
  const {vision,fx}=profileFor(actor);
  return vision===4&&fx?.ordinary!==false;
};
export function rejectsRevenantHealing(actor,item){
  const {vision,fx}=profileFor(actor);
  if(vision!==4)return false;
  const name=item.name.trim().normalize('NFC');
  return fx?.physical!==false&&/^curas? f[ií]sicas?(?:$|[\s(])/iu.test(name)||
    fx?.spiritual!==false&&/^curas? espirituais(?:$|[\s(])/iu.test(name);
}

function recoveryChanges(actor,clock,now){
  const stored=actor.getFlag(MODULE_ID,regenerator);
  const times=stored?.clock===clock?{...stored}:{clock};
  const changes={};
  const {fx}=profileFor(actor);
  for(const [field,interval,amount] of [['eh_npc',fx?.ehSeconds??60,fx?.eh??1],['ef_npc',fx?.efSeconds??600,fx?.ef??1]]){
    if(!amount||interval<1){delete times[field];continue;}
    const {value,max}=actor.system[field]??{};
    if(!Number.isFinite(value)||!Number.isFinite(max))continue;
    if(value>=max){if(times[field]!==undefined)times[field]=null;continue;}
    const before=times[field];
    if(!Number.isFinite(before)||before>now){times[field]=now;continue;}
    const points=Math.floor((now-before)/interval);
    if(points<1)continue;
    const newValue=Math.min(max,value+points*amount);
    changes['system.'+field+'.value']=newValue;
    times[field]=newValue>=max?null:before+points*interval;
  }
  if(JSON.stringify(stored)!==JSON.stringify(times))changes['flags.'+MODULE_ID+'.'+regenerator]=times;
  return changes;
}

export function registerRevenants(enqueue,activeGM){
  const proto=CONFIG.Token.objectClass?.prototype,original=proto?._getVisionSourceData;
  if(typeof original==='function'&&!original.tagmarUndeadVision){
    function getVision(...args){
      const mode=original.apply(this,args),{vision,fx}=profileFor(this.document.actor);
      const level=({normal:0,low:2,dark:4})[fx?.vision]??vision;
      if(!level||!['basic','darkvision'].includes(mode.visionMode))return mode;
      return {...mode,visionMode:level===4?'darkvision':'tagmarLowLight'};
    }
    getVision.tagmarUndeadVision=true;
    proto._getVisionSourceData=getVision;
  }
  const refresh=item=>{
    if(item.type!=='Magia'||!profiles.has(item.name.trim().normalize('NFC').toLocaleLowerCase('pt-BR'))||!canvas.ready)return;
    for(const token of canvas.tokens.placeables)
      if(token.actor?.uuid===item.actor?.uuid&&token.document.sight.enabled)token.initializeVisionSource();
  };
  for(const name of ['createItem','updateItem','deleteItem'])Hooks.on(name,refresh);
  const advance=actor=>{
    if(!activeGM())return;
    void enqueue(async()=>{
      const calendar=calendarNow(game),clock=calendar===null?'world':'tagmar',now=calendar??game.time.worldTime;
      const actors=actor?[actor]:[
        ...game.actors,...game.scenes.contents.flatMap(scene=>scene.tokens.filter(token=>!token.actorLink).map(token=>token.actor))
      ];
      for(const target of actors.filter(regenerates)){
        if(target.statuses?.has('dead')||target.system.ef_npc?.value<=-15)continue;
        const changes=recoveryChanges(target,clock,now);
        if(Object.keys(changes).length)await target.update(changes,{tagmarRevenantRecovery:true});
      }
    });
  };
  Hooks.on('updateActor',(actor,changes,options)=>{
    if(!options.tagmarRevenantRecovery&&regenerates(actor)&&Object.keys(changes.system??{}).some(key=>['ef_npc','eh_npc'].includes(key)))advance(actor);
  });
  Hooks.on('updateWorldTime',()=>advance());
  Hooks.on('updateSetting',setting=>{if(setting.key?.startsWith('tagmar-calendario.'))advance();});
  Hooks.on('canvasReady',()=>advance());
  advance();
}

