const fold=value=>String(value??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[\s–—-]+/gu,' ').trim();

// Fichas genéricas de criaturas-t3er, do Enviado Menor ao Tipo V.
export const envoyModels=['cf88fe01469351e8','c24e62c595e43478','ee1ef8e4aa5827f8','3a7331b3f76c3928','d0790d6e412bf018','ee04bdd35d992000'];
export const envoyTypes=['Menor','Tipo I','Tipo II','Tipo III','Tipo IV','Tipo V'];
export function envoyTokenName(form,fallback){
  const info=form.flags?.world?.enviadosTagmar;
  const type=envoyTypes[info?.categoria];
  return info?.divindade&&type?info.divindade+' · '+type:fallback;
}
export function envoyCategoryFor(rule){
  const selected=rule?.summonFx?.envoy;
  if(selected!=null)return /^[0-5]$/.test(selected)?Number(selected):undefined;
  if(rule?.apelo)return ({1:0,3:1,4:0,5:2,6:1,7:3,9:2})[rule.reviewedLevel];
}
export function sheetDeity(actor){
  const d=actor?.system?.deus;
  return String(d?.value??d??'').trim();
}
function canonical(value){
  const key=fold(value);
  if(key==='crisagom')return 'crizagom';
  if(key==='selimon')return 'selimom';
  return key;
}
async function envoyIndex(){
  const pack=game.packs.get(game.system.id+'.personagens-xxx')??game.packs.get('tagmar-token-fx.enviados');
  if(!pack)return [];
  const index=await pack.getIndex({fields:['flags.world.enviadosTagmar']});
  return index.filter(row=>row.type==='NPC'&&row.flags?.world?.enviadosTagmar?.divindade)
    .map(row=>({...row.flags.world.enviadosTagmar,uuid:pack.getUuid(row._id),name:row.name}));
}
export async function envoyDeities(){
  return [...new Set((await envoyIndex()).map(e=>e.divindade))].sort((a,b)=>a.localeCompare(b,'pt-BR'));
}
export async function envoyRecord(actor,record){
  if(canonical(record?.subject||sheetDeity(actor))!=='maira')return record;
  const names=(await envoyDeities()).filter(name=>canonical(name).startsWith('maira '));
  if(!names.length)return record;
  const esc=foundry.utils.escapeHTML;
  const aspect=await foundry.applications.api.DialogV2.wait({window:{title:'Enviados de Maira'},
    content:'<label>Aspecto de Maira<select name="aspect">'+names.map(name=>'<option>'+esc(name)+'</option>').join('')+'</select></label>',
    buttons:[{action:'use',label:'Usar aspecto',default:true,callback:(_e,b)=>b.form.elements.aspect.value},
      {action:'cancel',label:'Cancelar',callback:()=>false}],rejectClose:false});
  return names.includes(aspect)?{subject:aspect}:false;
}
export async function apeloEnvoys(actor,category,divinity){
  const deity=canonical(divinity||sheetDeity(actor));
  if(!deity)return [];
  return (await envoyIndex()).filter(e=>canonical(e.divindade)===deity&&Number(e.categoria)===category)
    .map(e=>({formUuid:e.uuid,formName:e.name,quantity:1,blueprint:e.uuid}));
}

export async function chooseEnvoy(actor,category,divinity){
  const name=divinity||sheetDeity(actor);
  const entries=await apeloEnvoys(actor,category,name);
  if(!entries.length){
    ui.notifications.info('Apelo usará o Enviado padrão deste nível. '+(name?'Nenhuma ficha correspondente à divindade.':'Divindade ausente na ficha.'));
    return undefined;
  }
  if(entries.length===1)return entries[0];
  const esc=foundry.utils.escapeHTML;
  const uuid=await foundry.applications.api.DialogV2.wait({window:{title:'Apelo · '+name},
    content:'<label>Enviado<select name="envoy">'+entries.map(e=>'<option value="'+esc(e.formUuid)+'">'+esc(e.formName)+'</option>').join('')+'</select></label>',
    buttons:[{action:'use',label:'Posicionar no mapa',default:true,callback:(_e,b)=>b.form.elements.envoy.value},{action:'cancel',label:'Cancelar',callback:()=>false}],rejectClose:false});
  return entries.find(entry=>entry.formUuid===uuid)??null;
}

