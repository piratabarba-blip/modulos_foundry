import {spellResistance} from './spell-resistance.mjs';
import {fieldDamage} from './persistent-fields.mjs';

const colors={vermelho:'Vermelho',laranja:'Laranja',amarelo:'Amarelo',verde:'Verde',azul:'Azul',anil:'Anil',violeta:'Violeta'};

export function fairyRayFields(count,targets,escape){
  if(!count)return '';
  const colorOptions=Object.entries(colors).map(([key,label])=>`<option value="${key}">${label}</option>`).join('');
  const targetOptions=targets.map(token=>`<option value="${escape(token.id)}">${escape(token.name)}</option>`).join('');
  return `<fieldset><legend>Raios de luz</legend>${Array.from({length:count},(_,index)=>{
    const i=index+1;
    return `<div data-fairy-ray><label>Alvo do raio ${i}<select data-ray-target><option value="">Escolha</option>${targetOptions}</select></label><label>Cor do raio ${i}<select data-ray-color><option value="">Escolha</option>${colorOptions}</select></label></div>`;
  }).join('')}<p data-ray-error role="status"></p></fieldset>`;
}

export function readFairyRays(row){
  return Array.from(row.querySelectorAll('[data-fairy-ray]'),field=>({
    target:field.querySelector('[data-ray-target]').value,color:field.querySelector('[data-ray-color]').value
  }));
}

export function groupFairyRays(count,entries,targets,limit=3){
  if(!Array.isArray(entries)||entries.length!==count)throw Error(`Distribua os ${count} raios.`);
  const groups=new Map();
  for(const entry of entries){
    const actorId=targets.get(entry?.target);
    if(!actorId||!Object.hasOwn(colors,entry?.color))throw Error('Escolha um alvo marcado e uma cor para cada raio.');
    const selected=groups.get(actorId)??{target:entry.target,colors:[]};
    if(selected.target!==entry.target)throw Error('Use somente um token por ficha.');
    if(selected.colors.includes(entry.color)||selected.colors.length>=limit)throw Error('Cada alvo pode receber até '+limit+' raios, com cores diferentes.');
    selected.colors.push(entry.color);
    groups.set(actorId,selected);
  }
  return new Map(Array.from(groups.values(),entry=>[entry.target,entry.colors]));
}

async function pushRay(token,source,meters){
  const scene=token.document.parent;
  const dx=token.center.x-source.center.x,dy=token.center.y-source.center.y;
  const length=Math.hypot(dx,dy);
  if(!length)return `A mesa define a direção do empurrão de ${meters} m`;
  const distance=meters*scene.grid.size/scene.grid.distance;
  const origin=token.document.getMovementOrigin(token.document._source);
  const x=dx*distance/length,y=dy*distance/length;
  const destination={x:origin.x+x,y:origin.y+y,elevation:origin.elevation};
  const bounds=scene.dimensions.sceneRect;
  const left=Math.round(token.document.x+x),top=Math.round(token.document.y+y);
  if(token.checkCollision(destination,{origin,type:'move',mode:'any'})||left<bounds.x||top<bounds.y||left+token.w>bounds.right||top+token.h>bounds.bottom)
    return `A mesa ajusta o destino do empurrão de ${meters} m por causa do mapa`;
  if(!await token.document.update({x:left,y:top},{animate:false,fairyRayPush:true}))return `A mesa ajusta o empurrão de ${meters} m`;
  return `Empurrado ${meters} m`;
}

export async function resolveFairyRays({item,token,source,level,force,selected,whisper,apply,settings={}}){
  const {actor}=token;
  const resistance=await spellResistance(actor,force,'Magía',{whisper});
  if(typeof resistance?.success!=='boolean')throw Error('O sistema não retornou o resultado da RM.');
  const notes=[resistance.success?'Passou na RM':'Falhou na RM'];
  let damage=0;
  const ordered=selected.includes('anil')?['anil',...selected.filter(color=>color!=='anil')]:selected;
  for(const color of ordered){
    if(color==='vermelho'){
      const base=settings.redDamage??level;
      damage=await fieldDamage(actor,resistance.success?Math.ceil(base*(settings.resistedDamage??50)/100):base,'toxic');
      continue;
    }
    if(resistance.success)continue;
    const marker={reviewedLevel:level,effectName:`${item.name} · ${colors[color]}`,unit:'rounds',duration:settings.colorTurns??10,
      markerKey:`fairy-${color}`};
    const half=settings.yellowPenalty??Math.ceil(level/2),third=(color==='verde'?settings.greenPenalty:settings.bluePenalty)??Math.ceil(level/3);
    if(color==='laranja')Object.assign(marker,{duration:settings.orangeTurns??Math.ceil(level/2),effectNote:'Fuja apavorado na maior velocidade possível.'});
    if(color==='amarelo')Object.assign(marker,{initiativeModifier:-half,effectNote:`−${half} na iniciativa. Se já foi rolada, a mesa ajusta a ordem.`});
    if(color==='verde')Object.assign(marker,{resourceMode:'bonuses',bonuses:[{attribute:'DEF',value:-third}],effectNote:`−${third} na Defesa.`});
    if(color==='azul')Object.assign(marker,{skillModifier:-third,combatModifier:-third,moraleBonus:-third,
      resistanceModifier:-third,effectNote:`−${third} em todos os testes. A mesa aplica o ajuste aos testes avulsos de atributo.`});
    if(color==='violeta')Object.assign(marker,{duration:settings.violetTurns??Math.ceil(level/4),conditionStatus:'stun',blocksMovement:true,
      blocksWeaponAttacks:true,blocksSpells:true,effectNote:'Atordoado. Sem atacar ou se deslocar, mas ainda pode se defender com EH.'});
    if(color==='anil'){
      const meters=settings.indigoMeters??level/2;
      notes.push(await pushRay(token,source,meters));
      if(meters<=(settings.fallThreshold??1.5))continue;
      Object.assign(marker,{effectCondition:'Até se levantar',conditionStatus:'prone',effectNote:'Caiu pelo empurrão. Encerre o marcador quando o alvo se levantar.'});
    }
    if(await apply(marker))notes.push(`${colors[color]} registrado em Efeitos`);
  }
  return {damage,description:notes.join(' · '),applied:damage>0||!resistance.success};
}
