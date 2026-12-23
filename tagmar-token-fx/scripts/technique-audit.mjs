import {MODULE_ID as ns,SYSTEM_IDS} from './core.mjs';
import {techniqueKind} from './ranged-techniques.mjs';
import {techniqueEntries} from './technique-identity.mjs';

const esc=value=>foundry.utils.escapeHTML(String(value??''));
const norm=s=>String(s??'').normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();
const compare=new Intl.Collator('pt-BR',{numeric:true,sensitivity:'base'}).compare;
const types={Personagem:'Personagem',NPC:'PNJ'};
const statuses={missing:'Sem vínculo',manual:'Vínculo manual',known:'Reconhecida',saved:'FX salvo'};
const accents=['Estilhaçar','Atirar em Movimento','Disparo Rápido','Flechadas Múltiplas','Carga Aérea','Carga de Quadrúpede','Combate Aquático',
  'Combate Aéreo','Combate Não Letal','Concentração','Força Interior','Fúria','Golpe Giratório','Heroísmo',
  'Luta às Cegas','Ocupar Espaço','Prender','Recuo estratégico','Remover Debilitações','Resistência Extrema',
  'Resistência à Dor','Segundo Fôlego','Ataques Múltiplos','Guardar Posição','Leitura da Batalha'];
const labels=new Map(accents.map(name=>[norm(name),name]));
const title=name=>labels.get(name)??name.replace(/(^| )(?!a |as |o |do |da |de |com )([a-z])/g,(_,s,c)=>s+c.toUpperCase());
export function catalogue(){
  const out=new Map();
  for(const [name,id] of techniqueEntries())if(!out.has(id))out.set(id,title(name));
  return new Map([...out].sort((a,b)=>compare(a[1],b[1])));
}
function gm(){
  if(!game.user.isGM||!SYSTEM_IDS.has(game.system.id))throw Error('Apenas o mestre pode auditar as técnicas.');
}
const eligible=a=>a&&!a.pack&&!a.isToken&&a.isOwner&&Object.hasOwn(types,a.type)&&!a.flags?.[ns]?.summon;
function describe(actor,item){
  const flags=item.flags?.[ns],fx=flags?.rangedTechnique,kind=techniqueKind(item);
  const state=!kind?'missing':fx?.kind===kind?'saved':flags?.techniqueLink===kind?'manual':'known';
  return {actorId:actor.id,actor:actor.name,type:actor.type,id:item.id,name:item.name,level:item.system.nivel,
    state,kind,disabled:fx?.enabled===false,local:!!fx?.levels?.length,
    stamp:JSON.stringify([actor.name,item.name,item.system.nivel,item.flags?.tagmarSync?.sourceName,flags?.techniqueLink,fx])};
}
export function scan(){
  gm();
  const rows=[];
  for(const a of game.actors.contents){
    if(!eligible(a))continue;
    for(const i of a.items)if(i.type==='Tecnica_Combate')rows.push(describe(a,i));
  }
  return rows.sort((a,b)=>compare(a.actor,b.actor)||compare(a.name,b.name));
}
export async function link(row,kind){
  gm();
  const a=game.actors.get(row.actorId),item=a?.items.get(row.id);
  if(!eligible(a)||!item?.isOwner||item.type!=='Tecnica_Combate')throw Error('Ficha ou técnica indisponível. Atualize a lista.');
  const current=describe(a,item);
  if(current.stamp!==row.stamp||current.state!==row.state)throw Error('A técnica mudou. Confira a lista atualizada.');
  if(kind===null&&current.state==='manual')return item.unsetFlag(ns,'techniqueLink');
  if(current.state!=='missing'||!catalogue().has(kind))throw Error('Confira a técnica e a automação escolhida.');
  return item.setFlag(ns,'techniqueLink',kind);
}

async function ask(row,options){
  const remove=row.state==='manual';
  const context='<p><strong>'+esc(row.actor)+'</strong> · '+esc(row.name)+' · Nível '+esc(row.level)+'</p>';
  const detail=remove?'<p>Remover o vínculo com <strong>'+esc(options.get(row.kind))+'</strong> desta ficha?</p>':
    '<input type="search" aria-label="Buscar automação" placeholder="Buscar automação pelo nome" autocomplete="off">'+
    '<label>Automação<select name="kind" required></select></label>';
  return foundry.applications.api.DialogV2.wait({
    window:{title:remove?'Desfazer vínculo':'Vincular técnica'},position:{width:450},rejectClose:false,
    content:'<div class="su-root" data-link-technique>'+context+detail+
      '<small>O nome, o nível e a descrição da ficha serão mantidos.</small>'+
      (row.local?'<small>A técnica já tem ajustes locais. Confira as faixas no FX.</small>':'')+
      (row.disabled?'<small>A automação continuará desligada.</small>':'')+'</div>',
    buttons:[{action:'apply',label:remove?'Desfazer vínculo':'Vincular',callback:(_e,_b,app)=>remove?true:app.element.querySelector('[data-link-technique] select').value},
      {action:'cancel',label:'Cancelar',default:true,callback:()=>false}],
    render:(_event,app)=>{
      if(remove)return;
      const root=app.element.querySelector('[data-link-technique]'),q=root.querySelector('input'),select=root.querySelector('select');
      const submit=app.element.querySelector('button[data-action=apply]');
      const filter=()=>{
        const terms=norm(q.value).split(/\s+/);
        const matches=[...options].filter(([,name])=>terms.every(t=>norm(name).includes(t)));
        select.replaceChildren(new Option(matches.length?'Escolha a técnica':'Nenhuma automação encontrada',''));
        for(const [key,label] of matches)select.add(new Option(label,key));
        if(matches.length===1)select.selectedIndex=1;
        submit.disabled=!select.value;
      };
      q.oninput=filter;
      select.onchange=()=>submit.disabled=!select.value;
      filter();q.focus();
    }
  });
}

function mount(root){
  const options=catalogue();
  root.className='su-root';
  root.innerHTML=`<header><b>Técnicas de combate</b><button type="button" data-refresh><i class="fa-solid fa-arrows-rotate"></i> Atualizar lista</button></header>
    <p>Vincule uma técnica da ficha à automação que ela deve usar. A alteração vale só para o item escolhido.</p>
    <div class="su-filters">
      <label>Pesquisar<input type="search" placeholder="Ficha ou técnica" autocomplete="off"></label>
      <label>Fichas<select name="scope"><option value="">Personagens e PNJs</option><option value="Personagem">Personagens</option><option value="NPC">PNJs</option></select></label>
      <label>Situação<select name="state"><option value="missing">Sem vínculo</option><option value="manual">Vínculos manuais</option><option value="recognized">Reconhecidas</option><option value="off">Automação desligada</option><option value="all">Todas</option></select></label>
    </div>
    <div class="su-bar"><strong data-total></strong><small data-stats></small></div>
    <div data-list></div>
    <footer><small data-result role="status"></small></footer>`;
  const q=s=>root.querySelector(s),search=q('input'),scope=q('[name=scope]'),state=q('[name=state]'),list=q('[data-list]'),result=q('[data-result]');
  let rows=[],busy=false;
  function draw(){
    const words=norm(search.value).split(/\s+/);
    const visible=rows.filter(r=>(!scope.value||scope.value===r.type)&&words.every(t=>r.search.includes(t)));
    const missing=visible.filter(r=>!r.kind).length;
    const view=visible.filter(r=>state.value==='all'||state.value===r.state||state.value==='recognized'&&r.kind||state.value==='off'&&r.disabled);
    q('[data-total]').textContent=visible.length+(visible.length===1?' técnica':' técnicas')+' · '+missing+' sem vínculo';
    q('[data-stats]').textContent=view.length+' na lista · '+options.size+' automações disponíveis';
    list.innerHTML=view.map(r=>{
      const action=r.state==='missing'?'Vincular':r.state==='manual'?'Desfazer':'';
      return `<div class="su-line" style="grid-template-columns:minmax(0,1fr) minmax(0,1fr) minmax(0,1fr) auto;overflow-wrap:anywhere">
        <div><b>${esc(r.actor)}</b><br><small>${types[r.type]}</small></div>
        <div>${esc(r.name)}<br><small>Nível ${esc(r.level)}</small></div>
        <div>${esc(options.get(r.kind)??'Sem vínculo')}<br><small>${r.disabled?'Automação desligada':r.kind?statuses[r.state]:'Aguardando escolha'}</small></div>
        ${action?'<button type="button" data-row="'+r.index+'" class="'+(r.kind?'':'su-main')+'">'+action+'</button>':''}
      </div>`;
    }).join('')||'<p style="padding:24px;text-align:center">'+(!rows.length?'Nenhuma técnica de combate nas fichas do mundo.':state.value==='missing'&&visible.length?'Todas as técnicas deste filtro foram reconhecidas.':'Nenhuma técnica encontrada com estes filtros.')+'</p>';
  }
  function refresh(){
    rows=scan().map((r,index)=>({...r,index,search:norm([r.actor,r.name,options.get(r.kind)].join(' '))}));
    draw();
  }
  search.oninput=scope.onchange=state.onchange=()=>{list.scrollTop=0;draw()};
  q('[data-refresh]').onclick=()=>{refresh();result.textContent='Lista atualizada.'};
  list.onclick=async e=>{
    const button=e.target.closest('[data-row]');
    if(!button||busy)return;
    const row=rows[Number(button.dataset.row)];
    busy=true;
    try{
      const answer=await ask(row,options);
      if(!answer||!root.isConnected)return;
      const remove=row.state==='manual';
      await link(row,remove?null:answer);
      result.textContent=row.actor+' · '+row.name+(remove?' · Vínculo removido.':' → '+options.get(answer)+' · Para desfazer, veja Vínculos manuais.');
      refresh();
    }catch(err){
      result.textContent=err.message;
      if(game.user.isGM)refresh();
    }finally{busy=false}
  };
  refresh();
}

export function registerTechniqueAudit(){
  if(!SYSTEM_IDS.has(game.system.id))return;
  class TechniqueAudit extends foundry.applications.api.ApplicationV2{
    static DEFAULT_OPTIONS={id:'tagmar-technique-audit',tag:'section',classes:['tagmar-spell-updates'],position:{width:820,height:600},
      window:{title:'Tagmar FX · Auditar técnicas',icon:'fa-solid fa-clipboard-check',resizable:true}};
    async _renderHTML(){const root=document.createElement('section');mount(root);return root}
    _replaceHTML(root,content){content.replaceChildren(root)}
  }
  game.settings.registerMenu(ns,'techniqueAudit',{name:'Técnicas de combate',label:'Auditar técnicas',
    icon:'fa-solid fa-clipboard-check',hint:'Confira os personagens e PNJs do mundo e vincule técnicas não reconhecidas ao FX.',type:TechniqueAudit,restricted:true});
}
