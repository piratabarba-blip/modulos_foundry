import {destinationTokens, MODULE_ID, prefixFor} from './core.mjs';
import {animationChoices, animationConfiguration, animationStatus, playAnimation} from './jb2a.mjs';

import {physicalProfile,optionsFor} from './attack-options.mjs';
import {playOutcome} from './attack-sequence.mjs';

const HIT_COLORS = new Set(['amarelo','laranja','vermelho','azul','roxo','cinza']);
const SWORD = 'jb2a.greatsword.melee.standard.white';
const ARROW = 'jb2a.arrow.physical.white.01';
const ARCANE = 'jb2a.magic_missile.purple';
const FLASH = 'jb2a.impact.001.blue';
const normalize = name => String(name ?? '').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
const magicThemes = [
  [/\braio eletrico\b/, 'jb2a.lightning_bolt.narrow.blue', FLASH],
  [/\bbola de fogo\b/, 'jb2a.fire_bolt.orange', 'jb2a.fireball.explosion.orange'],
  [/\b(fogo|pirom\w*|chamas?|flamejant\w*|infernal|lava|magma)\b/, 'jb2a.fire_bolt.orange', 'jb2a.explosion.01.orange'],
  [/\b(gelo|frio|geada|gelad\w*|glacial|congel\w*)\b/, ARCANE, 'jb2a.ice_spikes.radial.burst.white'],
  [/\b(raios?|trovao|relampago|eletric\w*|eletro\w*)\b/, ARCANE, 'jb2a.lightning_bolt.narrow.blue'],
  [/\b(agua|hidro\w*|ondas?|mare)\b/, ARCANE, 'jb2a.water_splash.circle.01.blue'],
  [/\b(sombras?|trevas?|escuridao|necro\w*)\b/, ARCANE, 'jb2a.darkness.black']
];

export function attackProfile(item) {
  if(item.type!=='Combate'||item.flags?.tagmarSync?.healTarget||item.flags?.tagmarSync?.healingMode)return null;
  const weapon=item.getFlag(MODULE_ID,'conjuredWeapon');
  const attack=item.actor?.effects.get(weapon?.effectId)?.getFlag(MODULE_ID,'spellTimer')?.conjuredWeapon?.attacks[weapon?.index];
  if(attack?.material){
    const impact=attack.element==='cold'?'jb2a.ice_spikes.radial.burst.white':'jb2a.water_splash.circle.01.blue';
    return {projectile:attack.projectile===true,action:attack.projectile?ARROW:SWORD,impact};
  }
  if(attack?.profile==='quarterstaff')return {projectile:false,action:'jb2a.greatclub.standard.white',impact:FLASH};
  if(attack?.visual==='divineArrow')return {projectile:true,action:ARROW,impact:FLASH};
  if(attack&&!attack.projectile)return {projectile:false,action:SWORD,impact:attack.element==='fire'?'jb2a.explosion.01.orange':FLASH};
  const name=normalize(item.name);
  if(['','MAG'].includes(item.system.tipo)){
    const theme=magicThemes.find(([pattern])=>pattern.test(name));
    const spell=item.actor?.items?.find(row=>row.type==='Magia'&&normalize(row.name)===name);
    const match=spell&&animationConfiguration(spell);
    const linkedImpact=match?.enabled&&match.mode==='targets'&&match.timeMode!=='calendar' ? match.file:null;
    return {projectile:true,action:theme?.[1]??ARCANE,impact:theme?.[2]??linkedImpact??FLASH};
  }
  return physicalProfile(item);
}

function missPoint(source,target,scene){
  const dx=target.center.x-source.center.x,dy=target.center.y-source.center.y;
  const length=Math.hypot(dx,dy);
  const offset=Math.max(target.w??0,target.h??0,scene.grid?.size??100)*0.85;
  return {x:target.center.x-dy/length*offset,y:target.center.y+dx/length*offset};
}

export function defaultAttackVisual(item) {
  const fx=optionsFor(item);
  if(fx?.mode==='off')return null;
  if(fx?.mode==='custom')return {...fx,projectile:fx.motion==='projectile'};
  return item.getFlag(MODULE_ID,'attackVisualEnabled')===false ? null : attackProfile(item);
}

export async function playAttackVisual(item,{color,target,source,previewDefault=false,previewFx},{game,canvas,sequencer,SequenceClass,user=game.user}) {
  if(item.type!=='Combate'||item.flags?.tagmarSync?.healTarget||item.flags?.tagmarSync?.healingMode)return;
  if(!canvas?.ready||!canvas.scene||animationStatus(game,sequencer,SequenceClass)
    ||game.settings.get(MODULE_ID,'jb2aEnabled')===false||game.settings.get('core','photosensitiveMode'))return;
  if(!source){
    try{[source]=destinationTokens(item,'self',canvas,user);}catch{return;}
  }
  const hit=HIT_COLORS.has(color)&&target&&target.id!==source.id;
  const fx=optionsFor(item);
  if(!previewFx&&!previewDefault&&fx?.mode==='off')return;
  const saved=!previewFx&&!previewDefault&&fx?.mode!=='custom'&&item.getFlag(MODULE_ID,'jb2aFx');
  const selected=previewFx??(saved?null:previewDefault?attackProfile(item):defaultAttackVisual(item));
  if(selected?.motion)return playOutcome(item,selected,{source,target,color,hit,SequenceClass,sequencer,missPoint,scene:canvas.scene});
  if(saved){
    const animation=animationConfiguration(item);
    if(!animation.enabled||!animation.automatic)return;
    if(animation.mode==='self'||hit){
      if(animation.mode==='area')return;
      return playAnimation(item,animation,{game,canvas,sequencer,SequenceClass,user:{isGM:user.isGM,targets:new Set(target?[target]:[])},sourceToken:source});
    }
    // Projéteis personalizados também podem errar sem tocar no alvo.
    if(animation.mode!=='projectile')return;
  }
  const custom=saved&&animationConfiguration(item);
  const profile=custom?{projectile:true,action:custom.file,impact:null}:selected;
  if(!profile)return;
  const paths=new Set(animationChoices(sequencer));
  const sequence=new SequenceClass();
  let count=0;
  const name=prefixFor(item)+'attack';
  const separated=target&&target.center&&source.center&&Math.hypot(target.center.x-source.center.x,target.center.y-source.center.y)>0;
  if(paths.has(profile.action)&&(!profile.projectile||separated)){
    const effect=sequence.effect().file(profile.action).name(name+':action').atLocation(source);
    if(profile.projectile){
      effect.stretchTo(hit?target:missPoint(source,target,canvas.scene)).scale(custom?.scale??1);
      if(custom?.tintEnabled)effect.tint(custom.tint);
      if(custom&&custom.opacity<100)effect.opacity(custom.opacity/100);
    }else{
      effect.scaleToObject(1);
      if(separated)effect.rotateTowards(target);
    }
    if(!custom)effect.duration(profile.projectile?950:1050);
    if(hit&&paths.has(profile.impact))effect.waitUntilFinished(-100);
    count++;
  }
  if(hit&&paths.has(profile.impact)){
    sequence.effect().file(profile.impact).name(name+':impact').atLocation(target).scaleToObject(1).duration(1400);
    count++;
  }
  if(count)await sequence.play();
}



