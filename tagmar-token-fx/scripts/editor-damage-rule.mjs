const id='tagmar-token-fx';


export function isEditorSpell(item){
  return item.type==='Magia' && item.getFlag(id,'editorDamageTest')===true;
}

export function damageSteps(data){
  const legacy={cast:'none',hit:'attack',failedResistance:'rm'};
  const immediate=Object.hasOwn(legacy,data.timing);
  return {timing:immediate?'cast':data.timing??'',
    resolution:data.resolution??(immediate?legacy[data.timing]:'')};
}

export function editorDamageDefinition(item){
  const data=item.getFlag(id,'damageDraft')??{};
  const details=data.details??{};
  const levels={};
  const empty={levels};
  if(item.getFlag(id,'spellFamily')!=='damage')return empty;
  const shapes={area:'circle',aroundCaster:'circle',single:'targets',multiple:'targets',projectiles:'targets',
    direction:details.shape==='cone'?'cone':'ray'};
  const modes={area:'placed-area',aroundCaster:'source-area',direction:'oriented-area',single:'targets',multiple:'targets',projectiles:'targets'};
  const volley=data.use==='projectiles'?{count:details.projectiles,bonus:details.extraDamage||0}:null;
  if(volley&&(!Number.isSafeInteger(volley.count)||volley.count<1||!Number.isSafeInteger(volley.bonus)||volley.bonus<0))return empty;
  const {timing,resolution}=damageSteps(data);
  if(!Object.hasOwn(shapes,data.use)||timing!=='cast'||!['none','attack','rm'].includes(resolution))return empty;
  if(data.use==='direction'&&!(details.length>0&&details.width>0&&details.shape))return empty;
  for(const [level,row] of Object.entries(data.levels??{})){
    if(!row||!Number.isInteger(+level)||+level<1||+level>100||!Number.isInteger(row.damage)||row.damage<0)continue;
    if(shapes[data.use]==='circle'&&!(row.radius>0))continue;
    levels[level]={damage:row.damage,distance:data.use==='direction'?details.length:row.radius};
  }
  const spareCaster=data.excludeCaster??Boolean(data.excludeAllies);
  return {levels,instant:true,shape:shapes[data.use],targetMode:modes[data.use],
    resolution,
    spellAttack:resolution==='attack',damageElement:data.element??'fire',
    range:data.limitRange?(data.range??50):undefined,
    includeCaster:!spareCaster,allowMarkedCaster:!spareCaster,
    targetFilter:data.excludeAllies?(spareCaster?'excludeAllies':'excludeCompanions'):'all',
    editorVolley:volley,minTargets:1,maxTargets:volley?volley.count:data.use==='single'?1:data.use==='multiple'?details.targetLimit||undefined:undefined,
    unlimitedTargets:data.use==='multiple'&&!details.targetLimit,
    width:details.width||undefined,angle:data.use==='direction'?2*Math.atan(details.width/(2*details.length))*180/Math.PI:undefined};
}

export function divideVolley(count,ids,extra=[]){
  if(!ids.length||ids.length>count||!Array.isArray(extra)||new Set(ids).size!==ids.length||
      extra.length!==count%ids.length||new Set(extra).size!==extra.length||extra.some(id=>!ids.includes(id)))
    throw Error('Confira os alvos marcados e a distribuição dos projéteis.');
  const share=Math.floor(count/ids.length);
  return new Map(ids.map(id=>[id,share+Number(extra.includes(id))]));
}

export async function chooseVolley(count,ids,scene){
  const remaining=count%ids.length;
  if(!remaining)return [];
  const escape=foundry.utils.escapeHTML;
  const choices=ids.map(id=>`<label><input type="checkbox" name="extra" value="${escape(id)}"> ${escape(scene.tokens.get(id).name)}</label>`).join('');
  return foundry.applications.api.DialogV2.wait({
    window:{title:'Distribuir projéteis'},
    content:`<p>Escolha ${remaining===1?'um alvo':remaining+' alvos'} para receber um projétil adicional.</p>${choices}`,
    buttons:[{action:'confirm',label:'Confirmar',default:true,callback:(_event,button)=>{
      const extra=[...button.form.querySelectorAll('[name="extra"]:checked')].map(field=>field.value);
      divideVolley(count,ids,extra);
      return extra;
    }},{action:'cancel',label:'Cancelar',callback:()=>null}],rejectClose:false
  });
}
