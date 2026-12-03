import {MODULE_ID} from './core.mjs';

const tiers=new Map([
  [1,{condition:'Até o favor ser feito',note:'O alvo fica mais receptivo e pode atender a um pequeno favor razoável.'}],
  [2,{duration:1,unit:'hours',condition:'1 hora',note:'O alvo considera o evocador um bom amigo. O pedido deve respeitar sua índole e seus deveres e não pode prejudicá-lo muito.'}],
  [4,{duration:1,unit:'hours',condition:'1 hora',note:'O alvo pode aceitar um pedido que o prejudique, mas não que o mate.'}],
  [6,{duration:1,unit:'weeks',condition:'1 semana',note:'O alvo pode aceitar um pedido que o prejudique, mas não que o mate.'}],
  [8,{duration:1,unit:'weeks',condition:'1 semana',note:'O alvo pode deixar de cumprir seus deveres para ajudar o evocador.'}],
  [10,{duration:30,unit:'days',condition:'1 mês',note:'O alvo pode deixar de cumprir seus deveres para ajudar o evocador.'}]
]);

export function friendshipTiers(item,includeDisabled=false) {
  if(item.type!=='Magia'||String(item.name).trim().toLowerCase()!=='amizade')return null;
  if(!includeDisabled&&item.getFlag(MODULE_ID,'customSpellRule')===true)return null;
  return [...tiers.keys()].filter(level=>level<=Number(item.system.nivel));
}

export function friendshipRule(item,tier) {
  const options=friendshipTiers(item);
  if(options===null)return null;
  if(!options.length)return {unlearned:true};
  const level=tier??options.at(-1);
  if(!options.includes(level))throw Error('Este nível de Amizade não está disponível na ficha.');
  const entry=tiers.get(level);
  const known=Number(item.system.nivel);
  const aura=Number(item.actor?.system.atributos?.AUR)||0;
  const extra=Math.max(0,Number(item.system.total?.valorKarma)||0);
  const stage=Math.max(known,Number(item.actor?.system.estagio)||0);
  const fa=Math.min(stage,known+extra)+aura;
  return {enabled:true,useType:'resistance',shape:'targets',resolution:'rm',fa,range:20,friendshipLevel:level,
    effectName:'Amizade '+level,effectNote:entry.note,effectCondition:entry.duration?null:entry.condition,
    duration:entry.duration,unit:entry.unit};
}

export async function chooseFriendshipTier(item) {
  const options=friendshipTiers(item);
  if(!options.length)throw Error('Compre pelo menos o nível 1 de Amizade antes de evocar.');
  if(options.length===1)return options[0];
  const choices=options.map(level=>`<option value="${level}" ${level===options.at(-1)?'selected':''}>Nível ${level} · ${tiers.get(level).condition}</option>`).join('');
  return foundry.applications.api.DialogV2.wait({
    window:{title:'Efeito de Amizade'},
    content:'<label>Nível do efeito<select name="friendshipLevel">'+choices+'</select></label>',
    buttons:[
      {action:'cast',label:'Evocar',default:true,callback:(_event,button)=>Number(button.form.elements.friendshipLevel.value)},
      {action:'cancel',label:'Cancelar',callback:()=>null}
    ],
    rejectClose:false
  });
}

export function checkFriendshipTarget(c,source,target,scene,grid) {
  if(!c.friendshipLevel)return;
  if(!source||!target?.actor||target.id===source.id||!grid||target.document.parent?.id!==scene.id)
    throw Error('Marque um único alvo para Amizade.');
  const scale=grid.size/grid.distance;
  if(!Number.isFinite(scale)||scale<=0||!source.center||!target.center)throw Error('Confira a escala da cena para usar Amizade.');
  if(Math.hypot(source.center.x-target.center.x,source.center.y-target.center.y)>c.range*scale+0.001)
    throw Error('O alvo de Amizade deve estar a até 20 metros do evocador.');
}
