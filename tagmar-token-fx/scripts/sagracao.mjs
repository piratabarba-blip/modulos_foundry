import {fxEnabled} from './fx-enabled.mjs';
import {MODULE_ID as id} from './core.mjs';
import {calendarNow} from './timers.mjs';
import {spellResistance} from './spell-resistance.mjs';
const state=e=>e.getFlag(id,'spellTimer');
const valid=e=>{
  const t=state(e);
  if(!t?.sanctify||e.disabled||t.expired||e.isSuppressed)return false;
  const now=t.clock==='world'?game.time.worldTime:calendarNow(game);
  return !Number.isFinite(t.endsAt)||Number.isFinite(now)&&t.endsAt>now;
};
const norm=s=>s.trim().normalize('NFC').toLowerCase();
const key='flags.'+id+'.castRequest.status';
const escape=s=>foundry.utils.escapeHTML(String(s));
export function sacredColumn(item){
  if(item.type!=='Combate'||!item.actor)return 0;
  const values=item.actor.effects.filter(e=>valid(e)&&state(e).sanctify.weapon===item.id);
  return Math.max(0,...values.map(e=>state(e).sanctify.sacredColumn));
}
export async function sanctify({item,c,rule,record,message,source,karma,pay,applyMarker}){
  const actor=item.actor,fx={...rule.sanctify,cast:message.id,force:karma?.force};
  const water=fx.kind.startsWith('agua'),soil=fx.kind==='solo';
  if(!karma)throw Error('Confira o Karma da Sagração.');
  if(fx.kind==='arma'){
    const name=norm(record.subject.split('|')[0]);
    const options=actor.items.filter(i=>i.type==='Combate'&&norm(i.name)===name);
    if(options.length===1)fx.weapon=options[0].id;
  }
  if(fx.kind==='protecao'&&fxEnabled()){
    // Cada item conserva seu prazo. A ficha escolhe os maiores benefícios ativos.
    fx.bestOnly=true;
    c.protectionPool=fx.sacredArmor?{kind:'typed-armor',filter:'all',max:fx.sacredArmor}:null;
    c.bonuses=fx.sacredDefense?[{attribute:'DEF',value:fx.sacredDefense}]:[];
  }else if(fx.kind==='protecao'){
    const best=actor.effects.filter(e=>valid(e)&&state(e).sanctify.kind==='protecao').sort((a,b)=>state(b).sanctify.sacredArmor-state(a).sanctify.sacredArmor)[0];
    const other=actor.effects.filter(e=>valid(e)&&state(e).sanctify.kind==='protecao');
    const extra=Math.max(0,fx.sacredArmor-(best?state(best).sanctify.sacredArmor:0));
    const defense=Math.max(0,fx.sacredDefense-Math.max(0,...other.map(e=>state(e).sanctify.sacredDefense)));
    c.protectionPool=extra?{kind:'typed-armor',filter:'all',max:extra}:null;
    c.bonuses=defense?[{attribute:'DEF',value:defense}]:[];
  }
  await message.update({[key]:'running'});
  await applyMarker(actor,item,{...c,sanctify:fx,markerKey:message.id,effectNote:rule.note},
    source.object,message.id,message.whisper,{castKarma:karma.spent});
  const mark=actor.effects.find(e=>state(e)?.sanctify?.cast===message.id);
  if(!mark)throw Error('O registro não foi criado.');
  try{await pay(actor,karma)}catch(err){await mark.delete();throw err}
  const button=(type,label)=>'<button type="button" data-sagrado="'+type+'">'+label+'</button>';
  const controls=water?button('ef','Água · EF')+button('eh','Água · EH'):soil?button('entrar','Testar entrada do alvo marcado'):'';
  await message.update({[key]:'done',content:'<p>'+escape(c.effectName)+' · '+escape(rule.note)+'</p>'+
    (fx.kind==='arma'&&!fx.weapon?'<p>Sem vínculo com a ficha. Aplique o bônus em mesa.</p>':'')+controls});
}
export async function useSacred({item,request,sender,message,applyMarker}){
  const actor=item?.actor,scene=game.scenes.get(request.sceneId),target=scene?.tokens.get(request.target);
  const mark=actor?.effects.find(e=>valid(e)&&state(e).sanctify.cast===request.original&&e.origin===item.uuid);
  if(!mark||!sender||!actor.testUserPermission(sender,'OWNER')||!target?.actor||!['Personagem','NPC'].includes(target.actor.type)||
    !target.object||canvas.scene?.id!==scene.id||target.hidden&&!sender.isGM)throw Error('Confira o alvo marcado e a duração da Sagração.');
  const t=state(mark),fx=t.sanctify,a=target.actor,mode=request.mode;
  await message.update({[key]:'running'});
  let result;
  if(mode==='entrar'&&fx.kind==='solo'){
    const save=fx.soilRM&&await spellResistance(a,fx.force,'Magía',{whisper:message.whisper,card:message});
    if(fx.soilRM&&typeof save?.success!=='boolean')throw Error('Confira a resistência.');
    if(!save?.success)await applyMarker(a,item,{effectName:'Sagração · fuga',duration:fx.fleeDays,unit:'days',markerKey:'sagrado-fuga',
      effectNote:'A mesa conduz a fuga.',reviewedLevel:t.level},target.object,message.id,message.whisper);
    result=save?.success?'Passou na RM. Entrada livre.':'Fuga por '+fx.fleeDays+' dia(s).';
  }else if(['ef','eh'].includes(mode)&&fx.kind.startsWith('agua')&&t.remainingUses>0){
    const field=mode+(a.type==='NPC'?'_npc':''),before=Number(a.system[field]?.value),amount=mode==='ef'?fx.waterEF:fx.waterEH;
    if(!Number.isFinite(before))throw Error('Confira a energia do alvo.');
    const remaining=t.remainingUses-1;
    await mark.update({['flags.'+id+'.spellTimer.remainingUses']:remaining});
    try{
      await a.update({['system.'+field+'.value']:mode==='eh'?Math.max(0,before-amount):before-amount});
    }catch(err){await mark.update({['flags.'+id+'.spellTimer.remainingUses']:t.remainingUses});throw err}
    if(!remaining)await mark.delete();
    if(fx.waterRM&&!a.effects.some(e=>!e.disabled&&!state(e)?.expired&&state(e)?.markerKey==='agua-sagrada-rm')){
      await applyMarker(a,item,{effectName:'Água benta · RM',markerKey:'agua-sagrada-rm',effectCondition:'Até a mesa encerrar',
        resourceMode:'bonuses',bonuses:[{attribute:'RMAG',value:-fx.waterRM}],reviewedLevel:t.level},target.object,message.id,message.whisper);
    }
    result='Dano '+amount+' em '+mode.toUpperCase()+'. Restam '+remaining+' frasco(s).';
  }else throw Error('Confira os usos e a modalidade.');
  await message.update({[key]:'done',content:'<p>'+escape(target.name)+' · '+escape(result)+'</p>'});
}
export function bindSacred(){
  Hooks.on('renderChatMessageHTML',(m,html)=>{
    for(const b of html.querySelectorAll('[data-sagrado]'))b.addEventListener('click',async()=>{
      const req=m.getFlag(id,'castRequest'),item=req&&await fromUuid(req.itemUuid);
      if(!item?.isOwner||game.user.targets.size!==1)return ui.notifications.warn('Marque um alvo para a Sagração.');
      await ChatMessage.create({content:'<p>Aplicando Sagração.</p>',whisper:m.whisper,flags:{[id]:{castRequest:{
        kind:'sacred-apply',original:m.id,mode:b.dataset.sagrado,target:[...game.user.targets][0].id,sceneId:canvas.scene.id,itemUuid:item.uuid,status:'pending'}}}});
    });
  });
}
