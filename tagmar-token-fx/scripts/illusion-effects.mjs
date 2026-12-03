import {MODULE_ID} from './core.mjs';
import {placeArea} from './area-preview.mjs';
import {calendarNow} from './timers.mjs';
import {center} from './resistance-areas.mjs';

const path='flags.'+MODULE_ID+'.spellTimer';
const timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const now=state=>state.clock==='world'?game.time.worldTime:calendarNow(game);
const active=effect=>{
  const state=timer(effect);
  return state?.illusion&&state.scenePoint&&!state.expired&&!effect.disabled&&
    (!Number.isFinite(state.endsAt)||!Number.isFinite(now(state))||now(state)<state.endsAt);
};
const escape=text=>foundry.utils.escapeHTML(String(text));
const names={image:'Imagem',illusion:'Ilusões',mind:'Pseudoconsciência',matter:'Pseudomatéria'};

export function illusionChoices(actor,tiers){
  return Object.fromEntries(Object.entries(names).map(([key,name])=>{
    const known=actor.items.filter(i=>i.type==='Magia'&&i.name.normalize('NFC').toLowerCase()===name.toLowerCase()&&tiers(i)?.length)
      .sort((a,b)=>Number(b.system.nivel)-Number(a.system.nivel))[0];
    return [key,{name,item:known,levels:known?tiers(known):[]}];
  }));
}

export function composeIllusion(actor,limit,selected,getTiers,getRule,secondsFor){
  if(!selected||Array.isArray(selected)||typeof selected!=='object')throw Error('Escolha os componentes da ilusão.');
  const options=illusionChoices(actor,getTiers);
  const parts=Object.entries(selected).map(([key,level])=>{
    const option=Object.hasOwn(options,key)?options[key]:null;
    if(!option?.levels.includes(level))throw Error('Escolha apenas efeitos que o evocador conhece.');
    return [key,{...getRule(option.item,level),level}];
  });
  const data=Object.fromEntries(parts);
  if(!data.image&&!data.illusion)throw Error('Escolha Imagem ou Ilusões como base.');
  if(data.mind&&!data.illusion)throw Error('Pseudoconsciência requer Ilusões.');
  if(parts.reduce((total,[,rule])=>total+rule.level,0)>limit)throw Error('A soma dos níveis ultrapassa '+limit+'.');
  const visual=[data.image,data.illusion].filter(Boolean);
  const duration=Math.max(...visual.map(secondsFor));
  const range=Math.min(...visual.map(rule=>rule.scenePointRange));
  return {
    duration,range,note:parts.map(([key,rule])=>names[key]+' '+rule.level).join(' + '),
    illusion:{moving:!!data.illusion,range:data.illusion?.illusion?.range??null,
      mind:data.mind?.illusionAddon?.mind,matter:materialState(data.matter?.illusionAddon?.matter,!!data.illusion)}
  };
}
const materialState=(matter,moving)=>matter?{...matter,maxEF:matter.ef,eh:moving?matter.eh:0,maxEH:moving?matter.eh:0,
  attack:moving?matter.attack:0,damage:moving?matter.damage:0,defense:moving?matter.defense:1}:null;

export function availableIllusions(item,addon){
  return item.actor.effects.filter(e=>{
    if(!active(e))return false;
    const state=timer(e);
    return state.castWorldTime===game.time.worldTime&&state.scenePoint.sceneId===canvas.scene?.id&&
      (addon!=='mind'||state.illusion.moving)&&!state.illusion[addon];
  });
}

export function prepareIllusionAddon(item,c,scene,id){
  const which=c.illusionAddon.mind?'mind':'matter';
  const effect=availableIllusions(item,which).find(e=>e.id===id&&timer(e).scenePoint.sceneId===scene.id);
  if(!effect)throw Error('Escolha uma ilusão sua da mesma evocação e nesta cena.');
  const state=timer(effect);
  const value=which==='mind'?c.illusionAddon.mind:materialState(c.illusionAddon.matter,state.illusion.moving);
  return {effect,which,value};
}

export async function applyIllusionAddon({effect,which,value}){
  await effect.update({[path+'.illusion.'+which]:value});
  return effect.name;
}

export function illusionControls(effect,state){
  const data=state.illusion;
  if(!data)return '';
  const matter=data.matter,mind=data.mind;
  const details=[
    mind?'Reações independentes até '+mind.range+' m':'',
    matter?'EF '+matter.ef+'/'+matter.maxEF+' · EH '+matter.eh+'/'+matter.maxEH+
      ' · Defesa máx. '+matter.defense+(matter.attack?' · Coluna '+matter.attack+' · Dano máx. '+matter.damage:''):''
  ].filter(Boolean);
  return details.length?'<small style="display:block">'+escape(details.join(' · '))+'</small>':'';
}

export function illusionActions(effect,state){
  if(!state.illusion||!active(effect))return '';
  const id=escape(effect.id);
  const move=state.illusion.moving&&effect.isOwner&&state.scenePoint.sceneId===canvas.scene?.id?
    '<button type="button" data-illusion-move="'+id+'">Mover ilusão</button>':'';
  if(!game.user.isGM)return move;
  if(!state.illusion.matter)return move+'<button type="button" data-illusion-touch="'+id+'">Dissipar por toque</button>';
  return move+'<div data-illusion-damage="'+id+'"><input aria-label="Dano à ilusão" type="number" min="1" step="1" placeholder="Pontos">'+
    (state.illusion.matter.maxEH?'<button type="button" data-illusion-resource="eh">Dano na EH</button>':'')+
    '<button type="button" data-illusion-resource="ef">Dano na EF</button></div>';
}

async function moveIllusion(effect){
  if(!effect?.isOwner||!active(effect))return;
  const state=timer(effect);
  if(!state.illusion.moving||state.scenePoint.sceneId!==canvas.scene?.id)return;
  const target=await placeArea({shape:'point',pointSize:2},{canvas,PIXI,document,Hooks,notify:text=>ui.notifications.info(text)});
  if(!target||!active(effect)||target.sceneId!==state.scenePoint.sceneId||target.sceneId!==canvas.scene?.id)return;
  const token=canvas.scene.tokens.get(state.illusion.sourceTokenId),origin=token&&center(token);
  const scale=canvas.scene.grid.size/canvas.scene.grid.distance;
  if(!origin||!Number.isFinite(scale)||scale<=0)throw Error('Confira o token do evocador e a escala da cena.');
  if(!canvas.dimensions.sceneRect.contains(target.origin.x,target.origin.y))throw Error('Escolha um ponto dentro da cena.');
  const range=Math.hypot(origin.x-target.origin.x,origin.y-target.origin.y)/scale;
  if(range>state.illusion.range)throw Error('Mantenha a ilusão a até '+state.illusion.range+' m do evocador.');
  if(range>(state.illusion.mind?.range??0)&&!await foundry.applications.api.DialogV2.confirm({window:{title:'Mover ilusão'},
    content:'<p>Confirme que o evocador mantém a concentração.</p>'}))return;
  if(active(effect))await effect.update({[path+'.scenePoint']:{sceneId:target.sceneId,x:target.origin.x,y:target.origin.y}});
}

export function bindIllusionActions(panel,actor){
  for(const button of panel.querySelectorAll('[data-illusion-move]'))
    button.addEventListener('click',async event=>{
      event.preventDefault();button.disabled=true;
      try{await moveIllusion(actor.effects.get(button.dataset.illusionMove));}
      catch(error){ui.notifications.error(error.message);}
      finally{button.disabled=false;}
    });
  for(const button of panel.querySelectorAll('[data-illusion-touch],[data-illusion-resource]'))
    button.addEventListener('click',async event=>{
      event.preventDefault();
      if(!game.user.isGM)return;
      const group=button.closest('[data-illusion-damage]');
      const effect=actor.effects.get(button.dataset.illusionTouch??group?.dataset.illusionDamage);
      if(!effect||!active(effect))return;
      const state=timer(effect);
      if(button.dataset.illusionTouch&&!state.illusion.matter){await effect.update({disabled:true,[path+'.expired']:true});return;}
      const resource=button.dataset.illusionResource,points=group?.querySelector('input')?.valueAsNumber;
      if(!state.illusion.matter||!['ef','eh'].includes(resource)||!Number.isSafeInteger(points)||points<1)return;
      const value=Math.max(0,state.illusion.matter[resource]-points);
      const end=resource==='ef'&&!value;
      await effect.update({[path+'.illusion.matter.'+resource]:value,...(end?{disabled:true,[path+'.expired']:true}:{})});
    });
}

export function registerIllusionRanges(enqueue,primaryGM){
  Hooks.on('updateToken',(token,changes)=>{
    if(primaryGM()?.id!==game.user.id||!['x','y'].some(key=>Object.hasOwn(changes,key)))return;
    enqueue(async()=>{
      const scale=token.parent.grid.size/token.parent.grid.distance,origin=center(token);
      if(!origin||!Number.isFinite(scale)||scale<=0)return;
      for(const effect of token.actor?.effects??[]){
        if(!active(effect))continue;
        const state=timer(effect),point=state.scenePoint;
        if(state.illusion.sourceTokenId!==token.id||point.sceneId!==token.parent.id||!state.illusion.range)continue;
        if(Math.hypot(origin.x-point.x,origin.y-point.y)>state.illusion.range*scale)
          await effect.update({disabled:true,[path+'.expired']:true,[path+'.endedByDistance']:true});
      }
    });
  });
}
