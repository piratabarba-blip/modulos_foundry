import {MODULE_ID} from './core.mjs';
import {animationStatus,animationChoices} from './jb2a.mjs';
import {animationCatalog,resolveAnimation} from './animation-labels.mjs';
import {bindAnimationPicker} from './animation-picker.mjs';
import {isAttack,optionsFor,motions,actions,physical,elements} from './attack-options.mjs';
import {attackProfile} from './combat-visuals.mjs';
import {damageTypes} from './elemental-protection.mjs';

export function addAttackButtons(sheet,html,open){
  const actor=sheet.actor;
  if(!actor?.isOwner||sheet.isEditable===false)return;
  for(const row of (html[0]??html).querySelectorAll('tr.item[data-item-id]')){
    const item=actor.items.get(row.dataset.itemId);
    if(!item?.isOwner||!isAttack(item))continue;
    const controls=row.querySelector('.item-controls');
    if(!controls||controls.querySelector('[data-attack-fx]'))continue;
    const btn=document.createElement('button');
    btn.type='button';btn.textContent='FX';btn.dataset.attackFx='';
    btn.title='Editar FX de '+item.name;btn.setAttribute('aria-label',btn.title);
    btn.style.cssText='display:inline-flex;align-items:center;width:auto;height:auto;min-height:0;padding:0 3px;margin-right:3px;font:inherit;font-weight:bold;line-height:1.2';
    btn.addEventListener('click',ev=>{ev.preventDefault();ev.stopPropagation();open(item)});
    controls.style.whiteSpace='nowrap';
    controls.prepend(btn);
  }
}

const slots={action:'Movimento do ataque',impact:'Impacto no acerto',critical:'Impacto no crítico',miss:'Efeito no erro'};
const css=`
.tg-attack {display:grid;gap:12px;min-width:0;max-height:calc(100dvh - 160px);overflow:auto;padding:2px 6px 4px 2px}
.tg-attack [hidden]{display:none!important}
.tg-attack fieldset,.tg-attack .visuals{display:grid;gap:10px;min-width:0;margin:0;padding:10px 12px;border:1px solid #866f62;border-radius:6px}
.tg-attack .visuals{background:#8776ba1f;border-color:#8776ba70}
.tg-attack legend,.tg-attack label{font-weight:bold}
.tg-attack label,.tg-attack [data-animation-picker]{display:grid;gap:4px;min-width:0}
.tg-attack :is(input,select){min-width:0;width:100%;text-overflow:ellipsis}
.tg-attack .duo{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:10px;align-items:end}
.tg-attack .small{grid-template-columns:minmax(0,1fr) 88px}
.tg-attack .tagmar-animation-list{max-height:155px;background:#121018;color:#eee}
.tg-attack .tagmar-animation-search button{height:var(--input-height,32px);width:30px}
.tg-attack small{line-height:1.35;opacity:.87}
.tg-attack button{margin:0;min-height:0}
.tg-attack .preview{padding-top:10px;border-top:1px solid #8776ba60}
`;
function field(name,title,options){
  return '<label>'+title+'<select name="'+name+'">'+Object.entries(options).map(([key,label])=>'<option value="'+key+'">'+label+'</option>').join('')+'</select></label>';
}
function picker(name,label){
  return '<div data-slot="'+name+'"><div data-animation-picker><label>'+label+
    '<span class="tagmar-animation-search"><input name="jbFile" type="search" autocomplete="off" role="combobox" aria-autocomplete="list" placeholder="Sem efeito">'+
    '<button type="button" data-animation-toggle aria-label="Listar animações de '+label+'">▾</button></span></label>'+
    '<div class="tagmar-animation-list" role="listbox" hidden></div><small data-animation-count hidden></small></div></div>';
}

export async function editAttack(item,advanced,preview){
  const previous=optionsFor(item);
  const profile=attackProfile(item)??{};
  const legacy=item.getFlag(MODULE_ID,'jb2aFx');
  const defaults={...profile,motion:profile.motion??(profile.projectile?'projectile':'cut'),critical:profile.critical??profile.impact,scale:1};
  const initial={...defaults,...previous};
  const paths=animationChoices(globalThis.Sequencer);
  const catalog=animationCatalog(paths);
  const unavailable=animationStatus(game,globalThis.Sequencer,globalThis.Sequence)||
    (!game.settings.get(MODULE_ID,'jb2aEnabled')||game.settings.get('core','photosensitiveMode')?'As animações estão desativadas nas configurações.':'');
  const types=Object.fromEntries(elements.map(key=>[key,damageTypes[key]]));
  const content='<div class="tg-attack">'+
    '<fieldset><legend>Dano e proteções</legend><div class="duo">'+
    field('element','Tipo de dano',{auto:'Conforme o ataque',...types})+field('physical','Dano físico',physical)+'</div>'+
    '<small>O tipo define quais proteções se aplicam. Um encantamento elemental ativo tem prioridade.</small></fieldset>'+
    '<div class="visuals">'+field('mode','Efeito visual',{auto:legacy?'Usar o FX anterior':'Padrão do ataque',custom:'Personalizar',off:'Sem animação'})+
    (unavailable?'<small>'+unavailable+'</small>':'')+
    '<small data-legacy hidden>O visual anterior está preservado. Para alterá-lo, abra o editor avançado ou escolha Personalizar.</small>'+
    '<div data-settings style="display:grid;gap:10px"><div class="duo small">'+field('motion','Movimento',motions)+
    '<label>Escala<input type="number" min="0.1" max="5" step="0.1" name="scale" required></label></div>'+
    Object.entries(slots).map(([key,label])=>picker(key,label)).join('')+
    '<small>Apague o campo para deixar o efeito vazio. O crítico substitui o impacto normal. O erro aparece ao lado do alvo.</small>'+
    '<div class="duo preview">'+field('color','Prévia',{amarelo:'Acerto',cinza:'Crítico',branco:'Erro'})+
    '<button type="button" data-test>▶ Testar visual</button></div><small>Marque um alvo. A prévia não rola dados, não gasta munição e não aplica dano.</small></div></div></div>';
  let read;
  const answer=await foundry.applications.api.DialogV2.wait({
    window:{title:item.name+' · FX do ataque',resizable:true},position:{width:460},content,rejectClose:false,
    render:(_event,app)=>{
      const root=app.element.querySelector('.tg-attack'),get=n=>root.querySelector('[name="'+n+'"]');
      if(root.dataset.bound)return;
      root.dataset.bound='1';
      const style=document.createElement('style');style.textContent=css;root.append(style);
      const mode=get('mode'),motion=get('motion'),scale=get('scale'),fields={};
      const fill=(key,path)=>{fields[key].value=catalog.find(v=>v.path===path)?.value??path??'';fields[key].setCustomValidity('')};
      for(const key of Object.keys(slots)){
        const slot=root.querySelector('[data-slot="'+key+'"]');
        const input=fields[key]=slot.querySelector('input');
        bindAnimationPicker(slot,catalog);
        input.addEventListener('input',()=>{mode.value='custom';input.setCustomValidity('')});
        input.addEventListener('blur',()=>{if(!input.value.trim())input.value=''});
      }
      root.addEventListener('click',e=>{
        for(const input of Object.values(fields))if(!input.closest('[data-slot]').contains(e.target))
          input.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}));
      });
      const load=fx=>{
        for(const key of Object.keys(slots))fill(key,fx[key]);
        scale.value=fx.scale??1;motion.value=fx.motion;
      };
      get('element').value=previous?.element??'auto';
      get('physical').value=previous?.physical??'auto';
      mode.value=previous?.mode??(!legacy&&item.getFlag(MODULE_ID,'attackVisualEnabled')===false?'off':'auto');
      function refresh(){
        const old=mode.value==='auto'&&!!legacy;
        root.querySelector('[data-legacy]').hidden=!old;
        const section=root.querySelector('[data-settings]');
        section.hidden=mode.value==='off'||old;
        for(const input of section.querySelectorAll('input,select'))input.disabled=section.hidden;
        if(mode.value==='auto')load(defaults);
      }
      load(initial);refresh();
      mode.onchange=()=>{
        refresh();
        requestAnimationFrame(()=>{
          if(!root.isConnected)return;
          const box=app.element.getBoundingClientRect();
          if(box.bottom>innerHeight-8)
            app.setPosition({top:Math.max(0,innerHeight-box.height-8),height:'auto'});
        });
      };
      motion.onchange=()=>{mode.value='custom';fill('action',actions[motion.value])};
      scale.oninput=()=>{mode.value='custom'};
      read=()=>{
        const value={mode:mode.value,element:get('element').value,physical:get('physical').value,motion:motion.value,scale:Number(scale.value)};
        for(const [key,input] of Object.entries(fields)){
          const path=resolveAnimation(input.value,catalog);
          if(!input.disabled&&input.value.trim()&&(!path||(!paths.includes(path)&&path!==initial[key]&&path!==defaults[key]&&!Object.values(actions).includes(path)))){
            input.setCustomValidity('Selecione uma animação da lista ou limpe este campo.');
            input.reportValidity();return null;
          }
          value[key]=path;
        }
        return value;
      };
      const test=root.querySelector('[data-test]');
      test.disabled=!!unavailable;
      test.onclick=async()=>{
        if(!scale.reportValidity())return;
        const v=read();if(!v)return;
        test.disabled=true;
        try{if(!await preview(v,get('color').value))ui.notifications.warn('Confira a origem do ataque e os efeitos selecionados para esta prévia.')}
        catch(error){ui.notifications.warn(error.message)}
        finally{test.disabled=false}
      };
      root.closest('form').addEventListener('submit',e=>{
        if(e.submitter?.dataset.action==='save'&&!read()){e.preventDefault();e.stopImmediatePropagation()}
      },true);
    },
    buttons:[{action:'save',default:true,label:'Salvar',callback:()=>read()},
      {action:'advanced',label:'Editor avançado',callback:()=> 'advanced'},
      {action:'cancel',label:'Cancelar',callback:()=>false}]
  });
  if(answer==='advanced')return advanced();
  if(!answer||typeof answer!=='object'||!item.isOwner)return;
  const changes={};
  if(answer.mode==='auto'&&!legacy&&item.getFlag(MODULE_ID,'attackVisualEnabled')===false)
    changes['flags.'+MODULE_ID+'.-=attackVisualEnabled']=null;
  if(answer.mode==='auto'&&answer.element==='auto'&&answer.physical==='auto'){
    if(previous)changes['flags.'+MODULE_ID+'.-=attackFx']=null;
  }else changes['flags.'+MODULE_ID+'.attackFx']=answer;
  if(Object.keys(changes).length)await item.update(changes);
}
