import {spellResistance} from './spell-resistance.mjs';
const escape=value=>foundry.utils.escapeHTML(String(value));

export function extraTargetFields(rule,targets){
  if(!rule.mental?.ask||rule.mental.ask==='consent')return '';
  const {ask}=rule.mental;
  const rows=targets.map(token=>{
    const id=escape(token.id),name=escape(token.name);
    if(ask==='interest')return '<label>Por quem '+name+' se apaixona <input type="text" maxlength="100" data-mental-target="'+id+'"></label>';
    return '<label><input type="checkbox" data-mental-target="'+id+'"> '+name+
      (ask==='consent'?' aceita ouvir a mensagem':' tem um trauma absurdo')+'</label>';
  });
  return rows.join('');
}

export function readExtraTargets(row){
  return Object.fromEntries([...row.querySelectorAll('[data-mental-target]')].flatMap(field=>{
    const value=field.type==='checkbox'?field.checked:field.value.trim();
    return value?[[field.dataset.mentalTarget,value]]:[];
  }));
}

export function validateMentalTargets(kind,tokens,request={}){
  if(!kind)return {};
  const entries=Object.entries(request??{});
  if(entries.some(([id,value])=>!tokens.some(token=>token.id===id)||
    (kind==='interest'?typeof value!=='string'||!value.trim()||value.length>100:value!==true)))
    throw Error('Confira as opções dos alvos marcados.');
  if(kind==='interest'&&entries.length!==tokens.length)throw Error('Informe por quem cada alvo se apaixona.');
  return Object.fromEntries(entries);
}

export async function deliverMusic(tokens,consent,force,message,words,offerRM=true){
  let accepted=0;
  for(const token of tokens){
    if(offerRM){
      const resisted=await spellResistance(token.actor,force,'Magía',{whisper:message.whisper,card:message,token});
      if(typeof resisted?.success!=='boolean')throw Error('A RM não retornou um resultado.');
      if(resisted.success)continue;
    }
    const whisper=game.users.filter(user=>user.isGM||token.actor.testUserPermission(user,'OWNER')).map(user=>user.id);
    if(!whisper.length)continue;
    await ChatMessage.create({user:game.user.id,speaker:{alias:'Melodia'},whisper,
      content:'<p><strong>Mensagem para '+escape(token.name)+'</strong></p><p>'+escape(words)+'</p>'});
    accepted++;
  }
  return '<p>'+accepted+' de '+tokens.length+' destinatário(s) receberam a mensagem.</p>';
}

export function energyLoss(actor,requested){
  const path=actor.type==='NPC'?'eh_npc':'eh';
  const value=actor.system[path]?.value;
  if(!Number.isFinite(value))throw Error('Confira a EH de '+actor.name+'.');
  return {[ 'system.'+path+'.value' ]:Math.max(0,value-requested)};
}

export function mentalMarker(c,token,targets,answers){
  if(c.mental?.kind!=='love')return c;
  const chosen=(c.mental.mode?c.mental.mode==='pair':c.reviewedLevel===15)?targets.find(other=>other.id!==token.id)?.name:answers[token.id];
  return chosen?{...c,effectNote:c.effectNote+' Pessoa escolhida: '+chosen+'.'}:c;
}
