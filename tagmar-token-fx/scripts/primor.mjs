import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';

const colors=['verde','branco','amarelo','laranja','vermelho','azul','roxo','cinza'];
const norm=v=>String(v??'').normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();
const timer=e=>e?.getFlag(MODULE_ID,'spellTimer');
const busy=new WeakSet();
function eligible(item,e){
  const t=timer(e),s=t?.primeRoll;
  if(!s||e.disabled||e.isSuppressed||t.expired||t.endedByRM||!(t.remainingUses>0))return false;
  const now=t.clock==='world'?game.time.worldTime:calendarNow(game);
  if(Number.isFinite(t.endsAt)&&Number.isFinite(now)&&now>=t.endsAt)return false;
  if(item.type==='Habilidade'){
    const groups=s.primeGroups.split(/[,;\n]/).map(norm).filter(Boolean);
    return s.primeSkills&&(!groups.length||groups.includes(norm(item.system.tipo)));
  }
  if(item.type==='Tecnica_Combate')return s.primeTech;
  if(item.type==='Combate'&&!item.flags?.tagmarSync?.healTarget&&!item.flags?.tagmarSync?.healingMode)
    return ['MAG',''].includes(item.system.tipo)?s.primeSpell:s.primeHit;
  return item.type==='Magia'&&s.primeSpell;
}
export async function choosePrimor(item){
  const e=item.actor?.effects.find(e=>eligible(item,e));
  if(!e)return;
  const t=timer(e),s=t.primeRoll;
  const yes=await foundry.applications.api.DialogV2.confirm({window:{title:'Primor · '+item.name},
    content:'<p>Usar Primor na primeira rolagem de '+foundry.utils.escapeHTML(item.name)+'?</p><p>Usos restantes · '+t.remainingUses+
      '. Ajuste de '+s.rollStep+' grau(s). '+foundry.utils.escapeHTML(s.note)+'</p>',defaultYes:false,rejectClose:false});
  return yes?e.id:undefined;
}
export async function resolvePrimor(item,id,color,whisper){
  if(!id||!colors.includes(color))return color;
  const e=item.actor.effects.get(id);
  if(!eligible(item,e)||busy.has(e))return color;
  busy.add(e);
  try{
    const t=timer(e),s=t.primeRoll;
    const speaker=ChatMessage.getSpeaker({actor:item.actor});
    let result=color;
    if(color==='verde'){
      let success=s.primeTest==='auto';
      if(colors.includes(s.primeTest)){
        const fa=Math.max(-7,Math.trunc(t.force??t.reviewedTier??t.level??0));
        const columns=Array.from({length:Math.max(1,Math.ceil(fa/20))},(_,i)=>Math.min(20,fa-i*20));
        for(const col of columns){
          const roll=await new Roll('1d20').evaluate();
          const grade=game.tagmar.tabela_resol.find(r=>r[0]===col)?.[roll.total];
          await roll.toMessage({speaker,whisper,flavor:'Primor · teste na FA '+fa+' · '+grade+' (mínimo '+s.primeTest+')'});
          if(colors.indexOf(grade)>=colors.indexOf(s.primeTest)){success=true;break}
        }
      }
      if(success)result=s.primeColor;
    }else if(color!=='cinza'){
      result=colors[Math.max(1,Math.min(s.primeGray?7:6,colors.indexOf(color)+s.rollStep))];
    }
    if(t.remainingUses===1)await e.delete();
    else await e.update({['flags.'+MODULE_ID+'.spellTimer.remainingUses']:t.remainingUses-1});
    await ChatMessage.create({speaker,whisper,content:'<p>Primor · '+foundry.utils.escapeHTML(item.name)+' · '+color+' → '+result+
      '. Usos restantes · '+(t.remainingUses-1)+'.</p>'});
    return result;
  }finally{busy.delete(e)}
}

