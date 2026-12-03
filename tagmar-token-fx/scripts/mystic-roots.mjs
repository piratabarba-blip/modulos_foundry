export function rootChoiceFields(rule){
  if(!rule.mysticRoots)return '';
  return '<label><input type="checkbox" data-root-ef> O ataque pode alcançar a EF do alvo pela situação de combate</label>'+
    '<label><input type="checkbox" data-root-large> O alvo é grande demais para ser imobilizado</label>';
}

const energy=(token,key)=>Number(token.actor.system[key+(token.actor.type==='NPC'?'_npc':'')]?.value);
const dragon=token=>token.actor.flags?.tagmarSync?.categoryCode==='DR';

export async function resolveMysticRoots({item,target,source,config,request,requestId,whisper,attackResult,apply}){
  const {count,ef}=config.mysticRoots;
  const column=Number(item.system.nivel);
  if(!Number.isInteger(column)||column<1)throw Error('Confira o nível aprendido em Raízes Místicas.');
  let token=target;
  const results=[];
  let redirected=false;
  for(let i=0;i<count;i++){
    const roll=await new Roll('1d20').evaluate();
    const result=attackResult(game.tagmar.tabela_resol,column,roll.total,0);
    if(i===0&&!redirected&&result.color==='verde'){
      await roll.toMessage({speaker:ChatMessage.getSpeaker({actor:item.actor}),whisper,
        flavor:'Raízes Místicas · falha inicial: todas as raízes atacam o evocador'});
      token=source;
      redirected=true;
      i=-1;
      continue;
    }
    const targetEF=token===target&&request.rootTargetEF===true||energy(token,'eh')<=0;
    const large=dragon(token)||token===target&&request.rootTargetLarge===true;
    const attached=!result.critical&&result.percent>=100;
    const immobilized=attached&&targetEF&&!large;
    const verdict=immobilized?'imobiliza':attached?'prende':result.color==='cinza'?'crítico, a mesa confirma se alcança a EF':'a raiz retorna ao solo';
    await roll.toMessage({speaker:ChatMessage.getSpeaker({actor:item.actor}),whisper,
      flavor:`Raízes Místicas · raiz ${i+1} · coluna ${column} · ${verdict}`});
    if(attached)await apply(token,{
      reviewedLevel:config.reviewedLevel,effectName:`Raízes Místicas · raiz ${i+1} (${immobilized?'imobiliza':'prende'})`,
      markerKey:`raiz-${requestId}-${i}`,duration:config.duration,unit:'rounds',conditionStatus:'restrain',
      blocksMovement:true,blocksWeaponAttacks:immobilized,blocksPhysicalSkills:immobilized,mysticRootEF:ef,
      effectNote:`Raiz com EF ${ef} e Defesa L2. Para se soltar, a mesa conduz um teste de Força ${immobilized?'difícil':'médio'} ou a destruição da raiz (${immobilized?'confira a ação permitida':'−3 no ataque por raiz que prende'}). Encerre esta raiz após a soltura.`
    });
    results.push({root:i+1,attached,verdict});
  }
  return {token,redirected,results};
}
