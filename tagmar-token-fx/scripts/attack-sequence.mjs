import {prefixFor} from './core.mjs';
import {animationChoices} from './jb2a.mjs';

// Um único impacto por resultado. Um erro jamais usa o centro do alvo.
export async function playOutcome(item,fx,{source,target,color,hit,SequenceClass,sequencer,missPoint,scene}){
  const list=new Set(animationChoices(sequencer));
  const seq=new SequenceClass(),scale=Math.min(5,Math.max(0.1,Number(fx.scale)||1));
  const projectile=fx.motion==='projectile';
  const onTarget=['claw','bite','target'].includes(fx.motion);
  const separated=target?.center&&source?.center&&Math.hypot(target.center.x-source.center.x,target.center.y-source.center.y)>0;
  const point=hit?target:separated?missPoint(source,target,scene):null;
  const impact=hit?(color==='cinza'?fx.critical:fx.impact):fx.miss;
  const name=prefixFor(item)+'attack:';
  let any=false;
  if(list.has(fx.action)&&(!projectile||separated)&&(!onTarget||point)){
    const e=seq.effect().file(fx.action).name(name+'action').atLocation(onTarget?point:source);
    if(projectile)e.stretchTo(point).scale(scale);
    else if(onTarget){
      if(hit)e.scaleToObject(scale);
      else e.size(Math.max(target.w,target.h)*scale);
    }else{
      e.scaleToObject(scale);
      if(separated)e.rotateTowards(point);
    }
    if(point&&list.has(impact))e.waitUntilFinished(-100);
    any=true;
  }
  if(point&&list.has(impact)){
    const e=seq.effect().file(impact).name(name+(hit?(color==='cinza'?'critical':'impact'):'miss')).atLocation(point);
    if(hit)e.scaleToObject(scale);
    else e.size(Math.max(target.w,target.h)*scale);
    any=true;
  }
  if(any)await seq.play();
  return any;
}
