import {spellResistance} from './spell-resistance.mjs';
import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';
import {leaveScene} from './banishment.mjs';

const forms=['c68b501bbe6d50d3','ab01439318134b2f','4a4f568fe7d4f954','509952d925d66bfc'];
const ranks={menor:0,i:1,ii:2,iii:3};
const escape=value=>foundry.utils.escapeHTML(String(value));
const active=(actor,now)=>actor.effects.map(effect=>effect.disabled?null:effect.getFlag(MODULE_ID,'spellTimer'))
  .filter(timer=>timer?.controlKind?.startsWith('demon-')&&!timer.expired&&
    (!Number.isFinite(timer.endsAt)||timer.endsAt>(timer.clock==='world'?game.time.worldTime:now)));

export function demonRank(actor){
  const form=actor.getFlag(MODULE_ID,'summon')?.formUuid;
  const rank=forms.indexOf(form?.split('.').at(-1));
  if(rank!==-1)return rank;
  const sync=actor.flags?.tagmarSync;
  if(sync?.categoryCode&&sync.categoryCode!=='DE')return null;
  const key=String(sync?.syncKey??actor.name).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
  const label=key.match(/^(?:de:)?demonio (?:tipo )?(menor|iii|ii|i)(?:$|[\s(:-])/);
  return label?ranks[label[1]]:null;
}

export function prepareDemonControl(scene,ids,source,rule,exempt){
  const tokens=ids.map(id=>scene.tokens.get(id)?.object);
  const typed=tokens.map(token=>({token,rank:token?.actor?demonRank(token.actor):null}));
  if(typed.some(row=>row.rank===null)||new Set(tokens.map(token=>token.actor.uuid)).size!==tokens.length)
    throw Error('Marque demônios válidos de fichas distintas.');
  if(rule.rank!==undefined&&typed[0]?.rank!==rule.rank)throw Error('Marque o tipo de demônio indicado neste efeito.');
  if(rule.pair==='different'&&typed[0].rank===typed[1].rank)throw Error('Marque dois demônios de tipos diferentes.');
  if(rule.pair==='same'&&(typed[0].rank!==typed[1].rank||!ids.includes(exempt)))
    throw Error('Marque dois demônios do mesmo tipo e escolha qual fica sem RM.');
  const automatic=rule.pair==='different'?typed.slice().sort((a,b)=>a.rank-b.rank)[0].token.id:exempt;
  const now=calendarNow(game)??game.time.worldTime;
  if(tokens.some(token=>active(token.actor,now).length))throw Error('Um dos demônios já está sob Domínio Demoníaco.');
  const kind=rule.mode==='service'?'demon-service':'demon-servitude';
  if(rule.limit){
    const actors=new Map(game.actors.map(actor=>[actor.uuid,actor]));
    for(const map of game.scenes)for(const token of map.tokens)if(token.actor)actors.set(token.actor.uuid,token.actor);
    const total=[...actors.values()].filter(actor=>active(actor,now)
      .some(timer=>timer.controller===source.actor.uuid&&timer.controlKind===kind)).length;
    if(total+tokens.length>rule.limit)throw Error('Limite de '+rule.limit+' demônios nesta modalidade.');
  }
  return {kind,rows:tokens.map(token=>({token,resist:!rule.paid&&token.id!==automatic}))};
}

export async function applyDemonControl(plan,item,c,fa,message,orders,applyMarker){
  const rows=[];
  const label=plan.kind==='demon-service'?'Serviço':'Servidão';
  for(const {token,resist} of plan.rows){
    const result=resist?await spellResistance(token.actor,fa,'Magía',{whisper:message.whisper,card:message,token:token}):{success:false};
    if(typeof result?.success!=='boolean')throw Error('O teste de RM do demônio não retornou resultado.');
    if(!result.success)await applyMarker(token.actor,item,{
      ...c,controlKind:plan.kind,effectName:item.name+' · '+label,
      effectNote:c.effectNote+' Ordem registrada: '+orders,markerKey:'demon-control-'+message.id
    },token,message.id,message.whisper);
    const status=result.success?'Passou na RM.':(result.waived?'Aceitou o efeito (sem RM). ':resist?'Falhou na RM. ':'')+label+' registrada em Efeitos.';
    const action=!result.success&&plan.kind==='demon-service'
      ?' <button type="button" data-complete-demon-service="'+escape(token.document.uuid)+'">Concluir serviço</button>':'';
    rows.push('<p><strong>'+escape(token.name)+'</strong> · '+status+action+'</p>');
  }
  return rows.join('');
}

export function registerDemonService(){
  Hooks.on('renderChatMessageHTML',(message,html)=>{
    const root=html instanceof HTMLElement?html:html?.[0];
    for(const button of root?.querySelectorAll('[data-complete-demon-service]')??[]){
      if(!game.user.isGM){button.remove();continue;}
      button.addEventListener('click',async()=>{
        button.disabled=true;
        try{
          const token=await fromUuid(button.dataset.completeDemonService);
          const effect=token?.actor?.effects.find(entry=>{
            const timer=entry.getFlag(MODULE_ID,'spellTimer');
            return timer?.controlKind==='demon-service'&&timer.markerKey==='demon-control-'+message.id;
          });
          if(!effect||token.getFlag(MODULE_ID,'planeDeparture'))throw Error('Este serviço já terminou ou o demônio já deixou a cena.');
          await leaveScene(token,message);
          await effect.delete();
          await message.update({content:message.content.replace(
            '<button type="button" data-complete-demon-service="'+escape(token.uuid)+'">Concluir serviço</button>',
            '<button type="button" data-restore-departure="'+escape(token.uuid)+'">Recolocar token</button>'
          )});
        }catch(error){ui.notifications.error(error.message);button.disabled=false;}
      });
    }
  });
}
