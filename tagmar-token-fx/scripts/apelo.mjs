const fold=value=>String(value??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[\s–—-]+/gu,' ').trim();

export async function apeloEnvoys(actor,category,divinity=actor.system.deus){
  const deity=fold(divinity);
  if(!deity)return [];
  const pack=game.packs.get(game.system.id+'.personagens-xxx')??game.packs.get('tagmar-token-fx.enviados');
  if(!pack)return [];
  const index=await pack.getIndex({fields:['flags.world.enviadosTagmar']});
  return index.filter(row=>{
    const data=row.flags?.world?.enviadosTagmar;
    return row.type==='NPC' && data && fold(data.divindade)===deity && Number(data.categoria)===category;
  }).map(row=>({formUuid:pack.getUuid(row._id),formName:row.name,quantity:1,blueprint:pack.getUuid(row._id)}));
}

export async function chooseEnvoy(actor,category){
  const entries=await apeloEnvoys(actor,category);
  if(!entries.length){
    ui.notifications.info('Apelo usará o Enviado padrão deste nível. '+(actor.system.deus?'Nenhuma ficha correspondente a '+actor.system.deus+'.':'Divindade ausente na ficha.'));
    return undefined;
  }
  if(entries.length===1)return entries[0];
  const esc=foundry.utils.escapeHTML;
  const uuid=await foundry.applications.api.DialogV2.wait({window:{title:'Apelo · '+actor.system.deus},
    content:'<label>Enviado<select name="envoy">'+entries.map(e=>'<option value="'+esc(e.formUuid)+'">'+esc(e.formName)+'</option>').join('')+'</select></label>',
    buttons:[{action:'use',label:'Posicionar no mapa',default:true,callback:(_e,b)=>b.form.elements.envoy.value},{action:'cancel',label:'Cancelar',callback:()=>false}],rejectClose:false});
  return entries.find(entry=>entry.formUuid===uuid)??null;
}

