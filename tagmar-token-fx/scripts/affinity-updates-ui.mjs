import {MODULE_ID,SYSTEM_IDS} from './core.mjs';
import {damageTypes} from './elemental-protection.mjs';
import {describeAffinity} from './damage-affinities.mjs';
import {catalogue,scan,preview,entry,lastUpdate,undoPreview,run} from './affinity-updates.mjs';

const esc=value=>foundry.utils.escapeHTML(String(value??''));
const norm=v=>v.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
const labels={keep:'Manter',merge:'Completar',replace:'Substituir'};
const btn=(op,name,cls='')=>'<button type="button" class="'+cls+'" data-op="'+op+'">'+name+'</button>';
const opt=(key,name,current)=>'<option value="'+esc(key)+'" '+(key===current?'selected':'')+'>'+esc(name)+'</option>';
const summary=data=>[...(Array.isArray(data.damageAffinities)?data.damageAffinities.map(r=>describeAffinity(r,damageTypes)):[]),
  data.affinityNotes?'Observações · '+data.affinityNotes:''].filter(Boolean).join('\n')||'Sem ajustes';
const comparison=(a,b,caption)=>'<div class="su-compare"><div><strong>Na ficha</strong><p>'+esc(summary(a))+'</p></div>'+
  '<div><strong>'+caption+'</strong><p>'+esc(summary(b))+'</p></div></div>';
const filterLabels={all:'Todas as fichas',safe:'Prontas para atualizar',custom:'Com ajustes locais',review:'Conferir pelo nome',
  current:'Em dia',empty:'Sem proteção no compêndio',unmatched:'Sem origem definida',marked:'Selecionadas',other:'Preservadas ou bloqueadas'};

async function mount(root){
  if(!game.user.isGM)throw Error('Somente o mestre pode atualizar proteções.');
  root.className='su-root';
  root.innerHTML='<header><b>Prévia das proteções</b><small>PNJs deste mundo · sem alterar itens, atributos ou cenas</small></header>'+
    '<div class="su-filters"><label>Buscar<input type="search" data-search placeholder="Nome, pasta ou dano"></label>'+
    '<label>Exibir<select data-filter></select></label><label>Pasta<select data-folder></select></label></div>'+
    '<p>Clique no nome para comparar. <b>Completar</b> mantém os ajustes atuais e acrescenta os que faltam. <b>Substituir</b> troca as proteções e observações pelas do compêndio.</p>'+
    '<div class="su-bar">'+btn('safe','Marcar seguras')+btn('all','Completar visíveis')+btn('replace','Substituir visíveis')+btn('clear','Limpar seleção')+'<small data-stats></small></div>'+
    '<small data-notice class="su-alert"></small><div data-list></div><div role="status" data-result></div>'+
    '<footer>'+btn('undo','Desfazer último lote')+btn('reload','Recarregar')+btn('apply','Revisar seleção','su-main')+'</footer>'+
    '<small data-log></small>';
  const el=q=>root.querySelector(q),op=name=>el('[data-op='+name+']');
  const list=el('[data-list]'),search=el('[data-search]'),filter=el('[data-filter]'),folder=el('[data-folder]');
  let rows=[],visible=[],choices=[],batch=null,busy=false,historyOK=false;
  const marked=()=>rows.filter(r=>r.mode!=='keep');
  function report(message){el('[data-result]').textContent=message}
  function refresh(r){
    r.plan=preview(r);
    r.search=norm([r.name,r.folder,r.source?.name,summary(r.before),summary(r.source?.data??{})].join(' '));
  }
  function details(r){
    const next=r.mode==='keep'?r.source?.data:r.plan[r.mode];
    const result=next?comparison(r.before,next,r.mode==='keep'?'No compêndio':'Após '+labels[r.mode].toLowerCase()):'<p>'+esc(summary(r.before))+'</p>';
    const pick=r.trusted?'':'<label>Escolher origem para esta prévia<select data-source>'+opt('','Selecione uma criatura')+
      choices.map(s=>opt(s.uuid,s.name+' · '+s.label,r.source?.uuid)).join('')+'</select></label>';
    return '<p>'+esc(r.reason)+' · '+esc(r.source?r.source.name+' · '+r.source.label:'Confira a origem antes de marcar.')+'</p>'+
      pick+result+(r.mode==='keep'&&r.plan.merge&&r.plan.replace?'<small>Ao completar, o valor da ficha prevalece para tipos repetidos.</small>':'');
  }
  function draw(){
    const query=norm(search.value.trim()),selection=filter.value||'all',counts={};
    const candidates=rows.filter(r=>(!folder.value||r.folder===folder.value)&&r.search.includes(query));
    for(const r of candidates){
      const key=Object.hasOwn(filterLabels,r.plan.status)?r.plan.status:'other';
      counts[key]=(counts[key]??0)+1;
      if(r.mode!=='keep')counts.marked=(counts.marked??0)+1;
    }
    counts.all=candidates.length;
    filter.innerHTML=Object.entries(filterLabels).map(([k,v])=>opt(k,v+' ('+(counts[k]??0)+')',selection)).join('');
    visible=candidates.filter(r=>selection==='all'||selection===r.plan.status||selection==='marked'&&r.mode!=='keep'||
      selection==='other'&&!Object.hasOwn(filterLabels,r.plan.status));
    const saved=list.scrollTop;
    list.innerHTML=visible.map((r,i)=>{
      const plan=r.plan,disabled=!plan.merge&&!plan.replace,checked=r.mode!=='keep';
      const modes=Object.keys(labels).filter(k=>k==='keep'||plan[k]);
      return '<div class="su-line" data-row="'+i+'"><input type="checkbox" aria-label="Selecionar '+esc(r.name)+'" '+
        (checked?'checked ':'')+(disabled?'disabled':'')+'><details '+(r.open?'open':'')+'><summary><b>'+esc(r.name)+'</b>'+
        '<small>'+esc((r.folder||'Sem pasta')+' · '+r.id.slice(-6))+'</small></summary><div data-detail>'+(r.open?details(r):'')+'</div></details>'+
        '<span class="'+(['custom','review','unmatched'].includes(plan.status)?'su-alert':'')+'">'+esc(plan.label)+'</span>'+
        '<select data-mode aria-label="Ação para '+esc(r.name)+'" '+(disabled?'disabled':'')+'>'+modes.map(k=>opt(k,labels[k],r.mode)).join('')+'</select></div>';
    }).join('')||'<p>Nenhuma ficha neste filtro.</p>';
    list.scrollTop=saved;
    const n=marked().length;
    el('[data-stats]').textContent=visible.length+' de '+rows.length+' · '+n+' selecionadas';
    op('apply').disabled=!n||!historyOK;
    op('undo').disabled=!batch;
    op('safe').disabled=!visible.some(r=>r.plan.status==='safe'&&r.mode==='keep');
    op('all').disabled=!visible.some(r=>r.plan.merge&&r.mode!=='merge');
    op('replace').disabled=!visible.some(r=>r.plan.replace&&r.mode!=='replace');
    op('clear').disabled=!n;
  }
  list.addEventListener('toggle',ev=>{
    if(ev.target.tagName!=='DETAILS'||!list.contains(ev.target))return;
    const r=visible[ev.target.closest('[data-row]').dataset.row];
    r.open=ev.target.open;
    if(r.open)ev.target.querySelector('[data-detail]').innerHTML=details(r);
  },true);
  list.onchange=ev=>{
    const target=ev.target,r=visible[target.closest('[data-row]').dataset.row];
    if(target.matches('[data-source]')){
      r.source=choices.find(s=>s.uuid===target.value);
      r.reason=r.source?'Escolha manual':'Sem correspondência';
      r.mode='keep';refresh(r);
    }else if(target.matches('[data-mode]'))r.mode=target.value;
    else if(target.matches('input'))r.mode=target.checked?(r.plan.merge?'merge':'replace'):'keep';
    draw();
  };
  search.oninput=filter.onchange=folder.onchange=()=>{list.scrollTop=0;draw()};
  for(const name of ['safe','all'])op(name).onclick=()=>{
    for(const r of visible)if(r.plan.merge&&(name==='all'||r.plan.status==='safe'))r.mode='merge';
    draw();
  };
  op('replace').onclick=()=>{
    for(const r of visible)if(r.plan.replace)r.mode='replace';
    draw();
  };
  op('clear').onclick=()=>{for(const r of rows)r.mode='keep';draw()};
  async function reload(){
    try{
      batch=await lastUpdate();historyOK=true;
      el('[data-log]').textContent=(batch?'Último lote em '+new Date(batch.time).toLocaleString('pt-BR')+'. ':'')+
        'Histórico dos 5 últimos lotes neste navegador, separado por mestre e mundo.';
    }catch{historyOK=false;batch=null;el('[data-log]').textContent='Histórico indisponível. Habilite o armazenamento do navegador para aplicar.'}
    try{
      const data=await catalogue(),current=folder.value;
      rows=scan(data);rows.forEach(refresh);
      choices=data.sources.filter(s=>s.available).sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'));
      const folders=[...new Set(rows.map(r=>r.folder).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'pt-BR'));
      folder.innerHTML=opt('','Todas as pastas')+folders.map(f=>opt(f,f,current)).join('');
      el('[data-notice]').textContent=!choices.length?'Nenhuma proteção encontrada. Verifique as versões dos compêndios.':
        data.missing.length?'Compêndio ausente · '+data.missing.join(', '):'Marcar seguras exige vínculo confirmado e ficha sem ajustes. Confira os tokens com alterações próprias separadamente.';
    }catch(err){rows=[];el('[data-notice]').textContent=err.message}
    draw();
  }
  async function act(undo){
    if(busy)return;
    busy=true;root.inert=true;
    try{
      const selected=marked(),entries=undo?undoPreview(batch):selected.map(entry);
      const hidden=undo?0:selected.filter(r=>!visible.includes(r)).length;
      const replaced=undo?0:entries.filter(e=>e.mode==='replace').length;
      const description=entries.map(e=>{
        const skip=e.status==='conflict'?'Mudou depois do lote, será preservada':e.status==='restored'?'Já restaurada':'';
        return '<li><details><summary><b>'+esc(e.name)+'</b> · '+esc(skip||(undo?'Restaurar':labels[e.mode]))+'</summary>'+
          (skip?'':'<p>Origem · '+esc(e.source.name)+'</p><p style="white-space:pre-line">'+esc(summary(undo?e.before:e.after))+'</p>')+'</details></li>';
      }).join('');
      const ok=await foundry.applications.api.DialogV2.confirm({
        window:{title:undo?'Desfazer atualização de proteções':'Aplicar proteções'},
        content:'<p>'+entries.length+' ficha(s) no lote.'+(hidden?' '+hidden+' fora do filtro atual.':'')+'</p>'+
          (replaced?'<p><b>'+replaced+' ficha(s) terão as proteções e observações substituídas.</b></p>':'')+
          '<ol style="max-height:46vh;overflow:auto">'+description+'</ol><p>'+(undo?'Restaurar as fichas compatíveis e encerrar este lote? Alterações posteriores serão preservadas.':'Aplicar apenas nas fichas indicadas?')+'</p>',
        yes:{label:undo?'Desfazer':'Aplicar'},no:{label:'Cancelar'},defaultYes:false,rejectClose:false});
      if(!ok)return;
      const res=await run(selected,undo?batch.id:null,(done,total)=>report(done+' de '+total+' fichas conferidas…'));
      report([(undo?'Restauradas · ':'Atualizadas · ')+res.count,...res.errors].join('\n'));
      await reload();
    }catch(err){report(err.message);await reload()}
    finally{busy=false;root.inert=false}
  }
  op('apply').onclick=()=>act(false);op('undo').onclick=()=>act(true);
  op('reload').onclick=async()=>{root.inert=true;try{report('');await reload()}finally{root.inert=false}};
  await reload();
}

export function registerAffinityUpdates(){
  if(!SYSTEM_IDS.has(game.system.id))return;
  class AffinityUpdates extends foundry.applications.api.ApplicationV2{
    static DEFAULT_OPTIONS={id:'tagmar-affinity-updates',tag:'section',classes:['tagmar-spell-updates'],position:{width:900,height:690},
      window:{title:'Tagmar FX · Atualizar proteções',icon:'fa-solid fa-shield-halved',resizable:true}};
    async _renderHTML(){const root=document.createElement('section');await mount(root);return root}
    _replaceHTML(root,content){content.replaceChildren(root)}
    _onRender(context,options){
      super._onRender(context,options);
      if(!options.isFirstRender)return;
      requestAnimationFrame(()=>{
        if(!this.element?.isConnected)return;
        const cal=document.querySelector('#tagmar-calendar')?.getBoundingClientRect();
        if(cal?.left>=innerWidth/2||(!cal?.width&&!game.modules.get('tagmar-calendario')?.active))return;
        const left=Math.max(425,Math.ceil(cal?.right||0)+12),available=innerWidth-left-12;
        if(available>=640&&this.element.getBoundingClientRect().left<left)
          this.setPosition({left,width:Math.min(900,available)});
      });
    }
  }
  game.settings.registerMenu(MODULE_ID,'affinityUpdates',{name:'Proteções das criaturas',label:'Atualizar proteções',
    icon:'fa-solid fa-shield-halved',hint:'Compare os PNJs do mundo com os compêndios, escolha as fichas e desfaça o último lote.',type:AffinityUpdates,restricted:true});
}
