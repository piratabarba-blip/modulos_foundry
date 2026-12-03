const worldId='o-decimo-trono';
const moduleId='tagmar-token-fx';
const key='magoRecuperadoDezembro';
const id='MagoTeste50Magia';
Hooks.once('init',()=>{if(game.world.id===worldId)game.settings.register(moduleId,key,{scope:'world',config:false,type:Boolean,default:false})});
export async function restoreTestMage(data){
  if(data._id!==id || data.type!=='Personagem' || data.system.estagio!==52 || data.items.length!==765)throw Error('Cópia de recuperação incompleta.');
  const existing=game.actors.get(id);
  if(existing){
    if(existing.name!==data.name||existing.system.estagio!==52||existing.items.size!==765)throw Error('O identificador original já está ocupado. Confira a ficha existente.');
    return existing;
  }
  const folder=game.folders.get(data.folder)??game.folders.find(f=>f.type==='Actor'&&f.name.toUpperCase()==='MAGOS');
  const actor=await Actor.create({...data,folder:folder?.id??null},{keepId:true,keepEmbeddedIds:true,renderSheet:false});
  if(actor?.id!==id||actor.items.size!==765||!data.items.every(i=>actor.items.has(i._id)))throw Error('Confira a ficha restaurada antes de continuar.');
  return actor;
}
Hooks.once('ready',async()=>{
  if(game.world.id!==worldId||game.system.id!=='tagmar_rpg'||!game.user.isActiveGM||game.settings.get(moduleId,key))return;
  try{
    const url=foundry.utils.getRoute('worlds/'+worldId+'/mago-recuperado-52.json');
    const response=await fetch(url,{cache:'no-store'});
    if(!response.ok)throw Error('Arquivo de recuperação indisponível.');
    const actor=await restoreTestMage(await response.json());
    await game.settings.set(moduleId,key,true);
    ui.notifications.info(actor.name+' recuperado no estágio 52.');
  }catch(error){console.error('Recuperação do Mago de Testes',error);ui.notifications.error(error.message);}
});
