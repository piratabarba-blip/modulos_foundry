import {preparationSeconds,preparationLabel} from './ritual-time.mjs';
import {applyMarker} from './casts.mjs';
import {MODULE_ID} from './core.mjs';
import {catalogueTimerData} from './catalogue-timer-data.mjs';
import {spellFingerprint,spellRuleName,reducedCostEntry} from './catalogue-spell-text.mjs';

export function catalogueTimerOptions(item) {
  if(item?.type!=='Magia'||!item.actor||!item.isOwner||item.getFlag(MODULE_ID,'cast')?.enabled===true)return [];
  const key=spellRuleName(item.name);
  if(!Object.hasOwn(catalogueTimerData,key))return [];
  const fingerprint=spellFingerprint(item.system.efeito?.trim()||item.system.descricao);
  const timings=catalogueTimerData[key][fingerprint]??reducedCostEntry(item.name,catalogueTimerData[key]);
  const learned=Number(item.system.nivel);
  if(!timings||!Number.isInteger(learned)||learned<1)return [];
  return Object.entries(timings).filter(([level])=>Number(level)<=learned)
    .map(([level,[seconds,note]])=>({level:Number(level),seconds,note,delay:preparationSeconds(item,Number(level),{note})}));
}

function durationLabel(seconds) {
  for(const [unit,singular,plural] of [
    [86400,'dia','dias'],[3600,'hora','horas'],[60,'minuto','minutos'],[15,'rodada','rodadas'],[1,'segundo','segundos']
  ]){
    if(seconds%unit===0){const quantity=seconds/unit;return quantity+' '+(quantity===1?singular:plural);}
  }
}

function targetsFor(item,destination){
  if(destination==='self')return [item.actor];
  if(!canvas.ready)throw Error('Abra a cena dos alvos.');
  const marked=[...game.user.targets];
  if(!marked.length)throw Error('Marque os alvos que receberam o efeito.');
  const actors=new Map();
  for(const token of marked){
    const actor=token.actor;
    if(!actor?.isOwner||token.document.parent?.id!==canvas.scene.id)
      throw Error('É preciso ter permissão sobre todas as fichas marcadas. O mestre pode registrar o prazo nesses alvos.');
    actors.set(actor.uuid,actor);
  }
  return [...actors.values()];
}

export async function recordCatalogueTimer(item) {
  const options=catalogueTimerOptions(item);
  if(!options.length)return;
  const escape=foundry.utils.escapeHTML;
  const title='Registrar prazo · '+item.name;
  const choice=await foundry.applications.api.DialogV2.wait({
    window:{title},
    content:'<p>Acompanhe a evocação e a duração na aba Efeitos. O registro não desconta Karma.</p>'+
      '<label>Nível do efeito<select name="timerLevel">'+options.map(({level,seconds})=>
        '<option value="'+level+'">'+(level?'Nível '+level:'Prazo do livro')+' · '+durationLabel(seconds)+'</option>').join('')+'</select></label>'+
      '<label>Ficha<select name="timerDestination"><option value="">Escolha quem recebeu o efeito</option><option value="self">Evocador</option><option value="marked">Tokens marcados</option></select></label>'+
      '<p class="hint" data-timer-note>'+escape(options[0].note)+'</p>',
    buttons:[{action:'record',label:'Registrar prazo',default:true,callback:(_event,button)=>{
      const fields=button.form.elements;
      return {level:Number(fields.timerLevel.value),destination:fields.timerDestination.value};
    }},{action:'cancel',label:'Cancelar',callback:()=>null}],
    render:(_event,app)=>{
      const root=app.element,level=root.querySelector('[name="timerLevel"]'),destination=root.querySelector('[name="timerDestination"]');
      const button=root.querySelector('[data-action="record"]'),note=root.querySelector('[data-timer-note]');
      const refresh=()=>{
        const selected=options.find(option=>option.level===Number(level.value));
        note.textContent=(selected.delay?'Evocação: '+preparationLabel(selected.delay)+'. ':'')+selected.note;
        button.disabled=!destination.value;
      };
      level.addEventListener('change',refresh);destination.addEventListener('change',refresh);refresh();
    },rejectClose:false
  });
  if(!choice||!['self','marked'].includes(choice.destination))return;
  const selected=catalogueTimerOptions(item).find(option=>option.level===choice.level);
  if(!selected)throw Error('O nível ou o prazo mudou desde que o seletor foi aberto.');
  const actors=targetsFor(item,choice.destination);
  const name=item.name+(selected.level?' '+selected.level:'');
  const note=[selected.note,'Prazo de referência. Encerre antes se a condição da magia deixar de valer.'].join(' ');
  const active={
    effectName:name,effectNote:note,markerKey:'catalogue-manual',reviewedLevel:selected.level||1,
    duration:selected.seconds,unit:'seconds'
  };
  const config=selected.delay?{effectName:'Em preparação · '+name,markerKey:'preparo-catalogo',reviewedLevel:selected.level||1,duration:selected.delay,unit:'seconds',catalogueAfter:active,effectNote:'Ao terminar, começa o prazo da magia.'}:active;
  for(const actor of actors)await applyMarker(actor,item,config,null,null,[],{indicatorOnly:true});
  ui.notifications.info('Prazo registrado na aba Efeitos.');
}

