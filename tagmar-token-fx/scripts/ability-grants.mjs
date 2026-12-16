import {fxEnabled} from './fx-enabled.mjs';
import {MODULE_ID} from './core.mjs';

const kinds={both:'Habilidades e técnicas',Habilidade:'Habilidades',Tecnica_Combate:'Técnicas de combate'};
const modes={original:'Usar o efeito original',fixed:'Fixar no editor',list:'Escolher de uma lista ao evocar',free:'Escolher livremente ao evocar'};
const units={rounds:'Rodadas',minutes:'Minutos',hours:'Horas',days:'Dias'};
const names=['aprimoramento animal','compartilhar carne','dádivas da guerra','evocar habilidade'];
const lab=()=>fxEnabled();
const saved=item=>item.getFlag(MODULE_ID,'abilityGrants')??[];
const escape=s=>foundry.utils.escapeHTML(String(s));
const opts=(choices,v)=>Object.entries(choices).map(([k,l])=>'<option value="'+k+'" '+(k===v?'selected':'')+'>'+l+'</option>').join('');
export const grantItem=item=>lab()&&item.type==='Magia'&&(names.includes(item.name.toLowerCase().replace(/\s*\(cr\)$/i,''))||saved(item).length>0);
const eligible=x=>x.type==='Habilidade'||x.type==='Tecnica_Combate';
async function catalogue(){
  const docs=game.items.filter(eligible).filter(i=>i.visible).map(i=>({uuid:i.uuid,type:i.type,name:i.name,source:'Mundo'}));
  for(const pack of game.packs.filter(p=>p.documentName==='Item'&&p.visible)){
    for(const i of await pack.getIndex())if(eligible(i))docs.push({uuid:pack.getUuid(i._id),name:i.name,type:i.type,source:pack.title});
  }
  return docs;
}
function picker(items,initial){
  const root=document.createElement('div'),search=document.createElement('input'),list=document.createElement('select'),chosen=document.createElement('div');
  search.type='search';search.placeholder='Buscar por nome';list.setAttribute('aria-label','Resultados da busca');
  const add=document.createElement('button');add.type='button';add.textContent='Adicionar habilidade ou técnica';
  const selected=new Set(initial);let filter='both';
  function render(){
    const matches=items.filter(i=>(filter==='both'||i.type===filter)&&!selected.has(i.uuid)&&i.name.toLocaleLowerCase().includes(search.value.toLocaleLowerCase()));
    list.replaceChildren(...matches.slice(0,100).map(i=>new Option(i.name+' · '+i.source,i.uuid)));
    add.disabled=!matches.length;chosen.replaceChildren();
    for(const uuid of selected){
      const btn=document.createElement('button');btn.type='button';btn.textContent=(items.find(i=>i.uuid===uuid)?.name??uuid)+' ×';
      btn.onclick=()=>{selected.delete(uuid);render()};chosen.append(btn);
    }
  }
  search.oninput=render;add.onclick=()=>{if(list.value)selected.add(list.value);render()};
  root.append(search,list,add,chosen);render();
  return {root,ids:()=>[...selected],filter(v){
    filter=v;
    for(const uuid of selected){
      const item=items.find(i=>i.uuid===uuid);
      if(item&&v!=='both'&&item.type!==v)selected.delete(uuid);
    }
    render();
  }};
}
export function grantsDefinition(item,base){
  if(!lab()||item.type!=='Magia'||!saved(item).length)return base;
  const def=structuredClone(base??{targetMode:'self',resolution:'none',levels:{}});
  for(const g of saved(item)){
    const level=def.levels[g.level]??={};
    const mode=g.variant?((level.variants??={})[g.variant]??={variantLabel:g.label||g.variant}):level;
    Object.assign(mode,{abilityGrant:{...g,animals:g.animals??Boolean(mode.animalTraining??level.animalTraining??def.animalTraining)},duration:g.duration,unit:g.unit,recordSubject:null,recordTrigger:null,condition:null,instant:false,
      spiritTraining:null,ancestralTraining:null,animalTraining:null,warBlessing:null});
    if(Object.hasOwn(g,'confirmation'))mode.confirm=g.confirmation;
    if(Object.hasOwn(g,'note'))mode.extraNote=g.note;
  }
  return def;
}
export function grantPanel(item,base){
  const rows=[];
  for(const [level,tier] of Object.entries(base?.levels??{}))for(const [variant,mode] of Object.entries(tier.variants??{'':tier})){
    if(mode.warBlessing?.kind==='intervention')continue;
    rows.push({level,variant,label:mode.variantLabel,animals:Boolean(mode.animalTraining??tier.animalTraining??base.animalTraining),
      confirmation:mode.confirm??tier.confirm??base.confirm??'',note:mode.extraNote??tier.extraNote??'',
      duration:mode.duration??tier.duration??base.duration??1,unit:mode.unit??tier.unit??base.unit??'rounds'});
  }
  for(const g of saved(item))if(!rows.some(r=>r.level===g.level&&r.variant===g.variant))rows.push(g);
  const custom=!base||!Object.keys(base.levels??{}).length;
  const html='<fieldset data-grants><legend>Conceder habilidade ou técnica</legend><div data-grant-rows></div>'+(custom?'<label>Novo nível <input data-new-grant type="number" min="1" max="100" value="1"></label><button type="button" data-add-grant>Adicionar nível</button>':'')+'</fieldset>';
  const controls=[];let ready;
  return {family:'enchantment',html,bind(root){
    const panel=root.querySelector('[data-grants]');if(!panel)return;
    let library;const getLibrary=()=>library??=catalogue();
    function draw(row){
      const g={mode:'original',kind:'both',limit:1,rank:Number(row.level),ids:[],...row,...saved(item).find(x=>x.level===row.level&&x.variant===row.variant)};
      const box=document.createElement('details');
      box.innerHTML='<summary>Nível '+escape(row.level)+(row.label?' · '+escape(row.label):'')+'</summary><label>Escolha <select data-mode>'+opts(modes,g.mode)+'</select></label><div data-fields><label>Catálogo <select data-kind>'+opts(kinds,g.kind)+'</select></label><div data-pick></div><label data-limit>Máximo de escolhas <input type="number" min="1" step="1" value="'+Number(g.limit)+'"></label><label>Nível concedido <input data-rank type="number" min="1" value="'+Number(g.rank)+'"></label><label>Duração <input data-duration type="number" min="1" value="'+Number(g.duration)+'"></label><select aria-label="Unidade da duração">'+opts(units,g.unit)+'</select></div>';
      panel.querySelector('[data-grant-rows]').append(box);
      const q=s=>box.querySelector(s),mode=q('[data-mode]'),kind=q('[data-kind]');let pick,loading;
      const recipient=document.createElement('select');
      recipient.add(new Option('Evocador','self'));
      recipient.add(new Option('Companheiros animais vinculados','animals'));
      recipient.value=g.animals?'animals':'self';
      const confirmation=document.createElement('textarea'),note=document.createElement('textarea');
      confirmation.value=g.confirmation??'';note.value=g.note??'';
      for(const [title,field] of [['Quem recebe',recipient],['Confirmação ao evocar (opcional)',confirmation],['Observação do efeito (opcional)',note]]){
        const label=document.createElement('label');label.append(title,field);q('[data-fields]').append(label);
      }
      function refresh(){
        q('[data-fields]').hidden=mode.value==='original';
        q('[data-limit]').hidden=mode.value==='fixed';
        q('[data-pick]').hidden=mode.value==='free';
        if(['fixed','list'].includes(mode.value)&&!loading)loading=getLibrary().then(items=>{pick=picker(items,g.ids);q('[data-pick]').append(pick.root);pick.filter(kind.value)}).catch(e=>{loading=null;ui.notifications.error(e.message)});
        pick?.filter(kind.value);
      }
      mode.onchange=kind.onchange=refresh;refresh();
      controls.push(()=>{
        if(mode.value==='original')return null;
        const ids=mode.value==='free'?[]:pick?.ids()??g.ids,limit=mode.value==='fixed'?ids.length:Number(q('[data-limit] input').value);
        const rank=Number(q('[data-rank]').value),duration=Number(q('[data-duration]').value);
        if(![limit,rank,duration].every(n=>Number.isSafeInteger(n)&&n>0)||mode.value==='list'&&limit>ids.length)throw Error('Confira escolhas, nível e duração no nível '+row.level+'.');
        return {level:row.level,variant:row.variant,label:row.label??'',mode:mode.value,kind:kind.value,ids,limit,rank,duration,unit:q('[aria-label="Unidade da duração"]').value,
          animals:recipient.value==='animals',confirmation:confirmation.value.trim(),note:note.value.trim()};
      });
    }
    rows.forEach(draw);ready=true;
    if(custom)panel.querySelector('[data-add-grant]').onclick=()=>{const input=panel.querySelector('[data-new-grant]'),level=input.value;if(!input.checkValidity()||!level||rows.some(r=>r.level===level))return;const row={level,variant:'',duration:1,unit:'rounds'};rows.push(row);draw(row)};
  },collect(){if(!ready)return {};return {['flags.'+MODULE_ID+'.abilityGrants']:controls.map(read=>read()).filter(Boolean)}}};
}
export async function techniqueGrant(spec,force,c){
  const items=(await catalogue()).filter(i=>i.type==='Tecnica_Combate');
  const ids=spec.names.map(name=>{
    const matches=items.filter(i=>i.name.replace(/\s*\(CR\)$/i,'').trim().toLowerCase()===name.toLowerCase());
    if(!matches.length)throw Error('Técnica ausente no catálogo: '+name);
    return matches[0].uuid;
  });
  return {kind:'Tecnica_Combate',mode:'fixed',ids,limit:ids.length,total:spec.mode==='fixed'?spec.value:force,duration:c.duration,unit:c.unit};
}
export async function chooseGrants(g){
  if(g.mode==='fixed')return g.ids;
  const items=(await catalogue()).filter(i=>(g.kind==='both'||g.kind===i.type)&&(g.mode==='free'||g.ids.includes(i.uuid)));
  const pick=picker(items,[]);
  return foundry.applications.api.DialogV2.prompt({window:{title:'Escolher habilidades ou técnicas'},content:'<p>Escolha até '+g.limit+'.</p><div data-choice></div>',render:(_,d)=>d.element.querySelector('[data-choice]').append(pick.root),ok:{label:'Evocar',callback:()=>{const ids=pick.ids();if(!ids.length||ids.length>g.limit)throw Error('Confira a quantidade escolhida.');return ids}},rejectClose:false});
}
export async function grantAbilities({g,ids,actor,item,message,c,token,applyMarker,sender}){
  if(!Array.isArray(ids)||!ids.length||ids.length>g.limit||new Set(ids).size!==ids.length||g.mode==='fixed'&&ids.length!==g.ids.length)throw Error('Quantidade de escolhas inválida.');
  const templates=[];
  for(const uuid of ids){
    if(typeof uuid!=='string'||g.mode!=='free'&&!g.ids.includes(uuid))throw Error('Escolha fora da lista.');
    const doc=await fromUuid(uuid);
    if(!doc||doc.documentName!=='Item'||doc.parent||!eligible(doc)||g.kind!=='both'&&doc.type!==g.kind||!doc.testUserPermission(sender,'LIMITED'))throw Error('Habilidade ou técnica indisponível.');
    if(templates.some(t=>t.type===doc.type&&t.name===doc.name))throw Error('Capacidade duplicada.');
    templates.push(doc);
  }
  const created=[],benefits=[];
  try{
    for(const doc of templates){
      let own=actor.items.find(i=>i.type===doc.type&&i.name===doc.name&&(g.total===undefined||Number(i.system.nivel)>0)&&!i.getFlag(MODULE_ID,'spiritBorrowed'));
      if(!own){
        const raw=doc.toObject();delete raw._id;delete raw.folder;
        raw.system.nivel=0;
        if(g.total!==undefined)Object.assign(raw.system,{nivel:g.total,fa:g.total,ajuste:{atributo:'',valor:0},bonus:0});
        raw.flags={...raw.flags,[MODULE_ID]:{spiritBorrowed:message.id}};
        [own]=await actor.createEmbeddedDocuments('Item',[raw]);created.push(own.id);
      }
      benefits.push(g.total!==undefined?{itemId:own.id,total:g.total}:{itemId:own.id,rank:g.rank,keepBest:true});
    }
    const combatLimitRounds=g.unit==='rounds'?g.duration:undefined;
    if(!await applyMarker(actor,item,{...c,effectName:item.name+' · '+templates.map(t=>t.name).join(', '),effectCondition:null,markerKey:message.id,duration:g.duration,unit:g.unit,combatLimitRounds,spiritTrainingState:{created,benefits,cast:message.id}},token,message.id,message.whisper))throw Error('Não foi possível registrar a duração.');
  }catch(e){if(created.length)await actor.deleteEmbeddedDocuments('Item',created);throw e}
}
