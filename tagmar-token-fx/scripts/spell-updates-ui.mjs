import {MODULE_ID,SYSTEM_IDS} from './core.mjs';
import {textOf} from './catalogue-spell-text.mjs';
import {loadCatalogue,scan,preview,runBatch,lastBatch,undoPreview} from './spell-updates.mjs';

const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const norm=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
const opt=(key,label,current,disabled=false)=>`<option value="${esc(key)}" ${key===current?'selected':''} ${disabled?'disabled':''}>${esc(label)}</option>`;
const button=(key,text,cls='')=>`<button type="button" data-op="${key}" class="${cls}">${text}</button>`;
const describe=a=>a===null?'Sem regra do sistema':a.length?'Níveis '+a.join(', '):'Nenhum nível liberado';
const labels={keep:'Manter como está',auto:'Só automação',full:'Magia completa'};
const Dialog=()=>foundry.applications.api.DialogV2;
function title(row){
  if(row.blocked)return 'Cópia temporária ou de teste';
  if(!row.options.length)return 'Sem correspondência';
  if(row.source<0)return 'Escolha a versão';
  if(!row.auto&&!row.full)return row.current!==null?'Sem alteração':'Sem regra compatível';
  if(row.stamp!==row.options[row.source].stamp)return 'Texto diferente';
  if(row.customized)return 'FX personalizado';
  return row.auto?'Regra disponível':'Dados ou visual diferentes';
}
function plan(row){
  row.auto=preview(row,'auto');row.full=preview(row,'full');
  row.reason=title(row);
  row.suggest=row.auto?'auto':row.full?'full':'keep';
  row.mode='keep';return row;
}
function summary(entry){
  const paths=entry.paths;
  const parts=[];
  if(paths.some(k=>k.startsWith('system.')))parts.push('texto e dados da magia');
  if(paths.some(k=>k.startsWith('flags.tagmarSync.')))parts.push('referência');
  const visual=/\.(visualFx|jb2aFx|visualDraft)$/;
  if(paths.some(k=>visual.test(k)))parts.push('visual');
  if(paths.some(k=>k.startsWith('flags.'+MODULE_ID+'.')&&!visual.test(k)))parts.push('automação');
  return parts.join(', ');
}
function plain(raw){return esc(textOf(raw.system.efeito||raw.system.descricao).join('\n'))}
function details(row){
  const source=row.options[row.source],next=row[row.mode==='keep'?row.suggest:row.mode];
  const old=row.raw.flags?.[MODULE_ID]??{};
  return `<p>${esc(describe(row.current))} ${next?' → '+esc(describe(next.available)):''}</p>
    ${old.cast?.enabled?'<p>Configuração de uso anterior ativa. A atualização substitui essa configuração.</p>':''}
    ${next?'<p>Altera '+esc(summary(next))+'.</p>':''}
    ${row.options.length>1?`<label>Versão do compêndio<select data-field="source">${opt(-1,'Escolha uma versão',row.source)}${row.options.map((o,i)=>opt(i,o.label+' · '+(i+1),row.source)).join('')}</select></label>`:source?esc(source.label):''}
    <div class="su-compare"><div><strong>Na ficha</strong><p>${plain(row.raw)}</p></div>${source?`<div><strong>No compêndio</strong><p>${plain(source.raw)}</p></div>`:''}</div>`;
}
function line(row,id){
  return `<div class="su-line" data-row="${id}">
    <input type="checkbox" data-field="select" aria-label="Selecionar ${esc(row.name)} de ${esc(row.actorName)}" ${row.mode!=='keep'?'checked':''} ${row.suggest==='keep'?'disabled':''}>
    <details ${row.open?'open':''}><summary><b>${esc(row.name)}</b> · Nv. ${esc(row.raw.system.nivel)}<small>${esc(row.actorName)}${row.duplicate?' · Cópia '+esc(row.id.slice(-5)):''}</small></summary>
    <div data-detail>${row.open?details(row):''}</div></details>
    <span class="${row.customized||row.reason==='Texto diferente'?'su-alert':''}">${esc(row.reason)}</span>
    <select data-field="mode" aria-label="Ação para ${esc(row.name)}" ${row.suggest==='keep'?'disabled':''}>${Object.entries(labels).map(([k,v])=>opt(k,v,row.mode,k!=='keep'&&!row[k])).join('')}</select>
    </div>`;
}
export async function mount(root,actorId='players'){
  if(!game.user.isGM)throw Error('Somente o mestre pode atualizar magias.');
  root.classList.add('su-root');
  root.textContent='Conferindo as magias das fichas e dos compêndios…';
  const catalogue=await loadCatalogue();
  const actors=game.actors.contents.filter(a=>a.isOwner&&!a.isToken&&['Personagem','NPC'].includes(a.type)&&!a.getFlag(MODULE_ID,'summon')&&a.items.some(i=>i.type==='Magia')).sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'));
  if(!actors.some(a=>a.id===actorId))actorId='players';
  root.innerHTML=`<header><b>Prévia das magias</b><small>Nível, custo e favoritos são preservados.</small></header>
    <div class="su-filters"><label>Fichas<select data-scope>${opt('players','Todos os personagens',actorId)}${opt('all','Personagens e NPCs',actorId)}${actors.map(a=>opt(a.id,a.name+(a.type==='NPC'?' · NPC':''),actorId)).join('')}</select></label>
    <label>Buscar<input data-search type="search" placeholder="Magia ou personagem"></label>
    <label>Exibir<select data-filter><option value="all">Todas as magias</option><option value="learned">Nível 1 ou maior</option><option value="review">Sem regra do sistema</option><option value="custom">FX personalizados</option><option value="marked">Selecionadas</option></select></label></div>
    <p>Clique no nome para comparar. <b>Só automação</b> preserva texto e visual. <b>Magia completa</b> também traz os dados e o visual do compêndio. Ambas substituem os ajustes de automação.</p>
    <div class="su-bar">${button('all','Selecionar todas')}${button('mark','Marcar automações compatíveis')}${button('clear','Limpar seleção')}<small data-stats></small></div>
    <div class="su-bar su-bulk"><b>Nas marcadas</b>${button('auto','Atualizar somente automações')}${button('full','Atualizar magias completas')}</div>
    <div data-list></div><div data-result role="status"></div>
    <footer>${button('undo','Desfazer último lote')}${button('apply','Revisar seleção','su-main')}</footer>
    <small data-log></small>`;
  const el=s=>root.querySelector(s),list=el('[data-list]');
  let rows=[],visible=[],batch,busy=false;
  const selected=()=>rows.filter(r=>r.mode!=='keep');
  const report=(text,errors=[])=>{el('[data-result]').textContent=[text,...errors].join('\n')};
  async function history(){
    try{
      batch=await lastBatch();
      el('[data-log]').textContent=(batch?'Último lote em '+new Date(batch.time).toLocaleString('pt-BR')+'. ':'')+'Histórico dos 5 últimos lotes neste navegador, para este mestre e mundo.';
    }catch{batch=null;el('[data-log]').textContent='Histórico indisponível. Habilite o armazenamento local para poder aplicar alterações.'}
    el('[data-op=undo]').disabled=!batch;
  }
  function stats(){
    const n=selected().length,m=visible.filter(r=>r.mode!=='keep').length;
    el('[data-stats]').textContent=visible.length+' de '+rows.length+' · '+n+' marcadas'+(n>m?' ('+(n-m)+' fora do filtro)':'');
    el('[data-op=all]').disabled=!visible.some(r=>r.suggest!=='keep'&&r.mode==='keep');
    for(const op of ['apply','clear','auto','full'])el('[data-op='+op+']').disabled=!n;
  }
  function draw(){
    const q=norm(el('[data-search]').value.trim()),filter=el('[data-filter]').value;
    visible=rows.filter(r=>norm(r.name+' '+r.actorName).includes(q)&&({all:true,review:r.current===null,learned:Number(r.raw.system.nivel)>0,custom:r.customized,marked:r.mode!=='keep'})[filter]);
    list.innerHTML=visible.map((r,i)=>line(r,i)).join('')||'<p>Nenhuma magia neste filtro.</p>';
    stats();
  }
  function reload(){rows=scan(catalogue,el('[data-scope]').value).map(plan);draw()}
  list.addEventListener('toggle',e=>{
    const node=e.target.closest('[data-row]');if(!node)return;
    const row=visible[Number(node.dataset.row)];if(!row)return;
    row.open=e.target.open;
    if(row.open)node.querySelector('[data-detail]').innerHTML=details(row);
  },true);
  list.addEventListener('change',e=>{
    const target=e.target,node=target.closest('[data-row]');if(!node)return;
    const index=Number(node.dataset.row),row=visible[index];row.open=node.querySelector('details').open;
    report('');
    if(target.dataset.field==='source'){row.source=Number(target.value);plan(row)}
    else row.mode=target.dataset.field==='select'?(target.checked?row.suggest:'keep'):target.value;
    if(el('[data-filter]').value==='marked'&&row.mode==='keep')draw();
    else {node.outerHTML=line(row,index);stats()}
  });
  el('[data-search]').oninput=el('[data-filter]').onchange=()=>{report('');draw()};
  el('[data-scope]').onchange=()=>{if(selected().length)report('A seleção foi limpa ao trocar as fichas.');reload()};
  el('[data-op=all]').onclick=()=>{
    const eligible=visible.filter(r=>r.suggest!=='keep');
    for(const row of eligible)if(row.mode==='keep')row.mode=row.suggest;
    const skipped=visible.length-eligible.length;
    report('Seleção do filtro · '+eligible.length+' marcadas, incluindo '+eligible.filter(r=>r.mode==='full').length+' para atualização completa.'+
      (skipped?' '+skipped+' sem atualização disponível ou com versão por escolher.':''));
    draw();
  };
  for(const mode of ['auto','full']){
    el('[data-op='+mode+']').onclick=()=>{
      const marked=selected();
      let skipped=0;
      for(const row of marked){
        if(row[mode])row.mode=mode;
        else {row.mode='keep';skipped++}
      }
      report(labels[mode]+' · '+(marked.length-skipped)+' na prévia.'+
        (skipped?' '+skipped+' desmarcadas por falta de atualização nesse modo.':'')+
        ' Revise a seleção antes de aplicar.');
      draw();
    };
  }
  el('[data-op=mark]').onclick=()=>{
    let n=0;
    for(const row of visible)if(row.auto&&!row.duplicate&&row.mode==='keep'&&row.raw.system.nivel>0&&row.current===null){row.mode='auto';n++}
    report(n+' adicionadas à seleção. A marcação automática exige nível 1 ou maior, texto compatível, ausência de regra reconhecida e uma única cópia na ficha.');draw();
  };
  el('[data-op=clear]').onclick=()=>{for(const r of rows)r.mode='keep';draw();report('')};
  async function act(undo){
    if(busy)return;
    busy=true;root.inert=true;
    try{
      const entries=undo?undoPreview(batch):selected().map(r=>r[r.mode]);
      const skip=entries.filter(e=>e.status==='conflict').length;
      const desc=entries.map(e=>`<li><b>${esc(e.actorName)} · ${esc(e.name)}</b> (Nv. ${esc(e.level)}) · ${e.status==='conflict'?'Alterada depois do lote, será preservada':e.status==='restored'?'Já restaurada':esc(labels[e.mode]+' · '+summary(e))}</li>`).join('');
      const title=undo?'Desfazer último lote':'Aplicar atualização';
      const complete=entries.filter(e=>e.mode==='full').length;
      const hidden=undo?0:entries.length-visible.filter(r=>r.mode!=='keep').length;
      const ok=await Dialog().confirm({window:{title},content:`<p>${entries.length} magia(s) no lote. ${skip?skip+' com conflito.':''} Níveis, custos e favoritos serão preservados.</p>
        <p>Só automação · ${entries.length-complete} &nbsp; Magia completa · ${complete}</p>
        ${hidden?'<p><b>A seleção inclui '+hidden+' fora do filtro atual.</b></p>':''}
        <ol style="max-height:45vh;overflow:auto">${desc}</ol>
        <p>${undo?'Restaurar as configurações anteriores?':'Substituir os campos indicados nas fichas selecionadas? O histórico fica neste navegador.'}</p>`,
        yes:{label:undo?'Desfazer':'Aplicar'},no:{label:'Cancelar'},defaultYes:false,rejectClose:false});
      if(!ok)return;
      report(undo?'Restaurando as magias…':'Atualizando as magias…');
      const result=await runBatch(rows,undo?batch.id:null);
      report((undo?'Restauradas':'Atualizadas')+': '+result.count+'.'+(result.errors.length?' Pendências: '+result.errors.length+'.':''),result.errors);
      await history();reload();
    }catch(e){report(e.message);await history()}
    finally{root.inert=false;busy=false}
  }
  el('[data-op=apply]').onclick=()=>act(false);el('[data-op=undo]').onclick=()=>act(true);
  await history();reload();
}

export function registerUpdates(){
  if(!SYSTEM_IDS.has(game.system.id))return;
  class SpellUpdates extends foundry.applications.api.ApplicationV2{
    static DEFAULT_OPTIONS={id:'tagmar-spell-updates',tag:'section',classes:['tagmar-spell-updates'],position:{width:860,height:700},
      window:{title:'Tagmar FX · Atualizar magias',icon:'fa-solid fa-wand-magic-sparkles',resizable:true}};
    async _renderHTML(){const host=document.createElement('section');await mount(host,this.actorId);return host}
    _replaceHTML(host,content){content.replaceChildren(host)}
    _onRender(context,options){
      super._onRender(context,options);
      if(!options.isFirstRender)return;
      const calendar=document.querySelector('#tagmar-calendar')?.getBoundingClientRect();
      if(!calendar?.width)return;
      const windowRect=this.element.getBoundingClientRect(),left=Math.ceil(calendar.right)+10;
      if(calendar.left<innerWidth/2&&windowRect.left<left&&left+windowRect.width<=innerWidth)
        this.setPosition({left});
    }
  }
  game.settings.registerMenu(MODULE_ID,'spellUpdates',{name:'Atualização de magias',label:'Atualizar magias',icon:'fa-solid fa-wand-magic-sparkles',
    hint:'Compare as fichas com os compêndios e revise ou desfaça um lote.',type:SpellUpdates,restricted:true});
}
