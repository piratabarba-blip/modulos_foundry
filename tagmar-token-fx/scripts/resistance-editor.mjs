import {fxEnabled} from './fx-enabled.mjs';
const moduleId='tagmar-token-fx';
export function resistancePilot(item) {
  return fxEnabled() &&
    item.type==='Magia' && /^resistência(?: \(cr\))?$/iu.test(item.name.trim());
}
const modes={self:'Evocador',targets:'Alvos escolhidos','self-and-targets':'Evocador e alvos escolhidos'};
function values(row) {
  const bonus=attribute=>row.bonuses.find(b=>b.attribute===attribute)?.value??0;
  return {rf:bonus('RFIS'),rm:bonus('RMAG'),hours:row.duration/3600,mode:row.targetMode,
    range:row.range??'',targets:row.maxTargets??''};
}
export function resistanceDefinition(base,edits) {
  if(!base||!edits)return base;
  const def=structuredClone(base);
  for(const [level,row] of Object.entries(def.levels)) {
    const change=edits[level];
    if(!change)continue;
    const v={...values(row),...change};
    row.bonuses=[{attribute:'RFIS',value:v.rf},{attribute:'RMAG',value:v.rm}].filter(b=>b.value!==0);
    row.duration=Math.round(v.hours*3600);
    row.targetMode=v.mode;
    row.range=v.range===''?undefined:v.range;
    row.maxTargets=v.mode==='self'?0:v.targets===''?undefined:v.targets;
    row.unlimitedTargets=v.mode!=='self' && v.targets==='';
    row.note='RF '+v.rf+' · RM '+v.rm+' · '+v.hours+' h.';
  }
  return def;
}
export function resistancePanel(base,edits) {
  if(!base?.levels||!Object.values(base.levels).every(r=>Array.isArray(r.bonuses)&&r.unit==='seconds'))return null;
  const levels=Object.entries(resistanceDefinition(base,edits).levels);
  const blocks=levels.map(([level,row])=>{
    const v=values(row);
    const number=(key,label,min,step,optional=false)=>'<label>'+label+'<input type="number" name="def'+level+key+'" min="'+min+'" step="'+step+'" '+(optional?'placeholder="Livre"':'required')+' value="'+v[key]+'"></label>';
    return '<details><summary>Nível '+level+'</summary>'+number('rf','Bônus de RF',0,1)+number('rm','Bônus de RM',0,1)+number('hours','Duração (horas)',0.001,'any')+
      '<label>Quem recebe<select name="def'+level+'mode">'+Object.entries(modes).map(([k,label])=>'<option value="'+k+'" '+(v.mode===k?'selected':'')+'>'+label+'</option>').join('')+'</select></label>'+
      number('range','Alcance (m)',0,'any',true)+number('targets','Máximo de alvos escolhidos',1,1,true).replace('value="0"','value=""')+'</details>';
  });
  return {family:'defense',html:'<fieldset><legend>Defesa · Resistência</legend>'+blocks.join('')+'</fieldset>',collect(form){
    const changes={};
    for(const [level,row] of levels){
      const fields=form.elements,initial=values(row);
      for(const key of Object.keys(initial)){
        const field=fields['def'+level+key];
        if(!field.checkValidity())throw Error('Confira o nível '+level+'.');
        const next=key==='mode'||field.value===''?field.value:field.valueAsNumber;
        if(next===''&&key==='targets'&&initial.targets===0&&fields['def'+level+'mode'].value==='self')continue;
        if(next!==initial[key])changes['flags.'+moduleId+'.resistanceEdits.'+level+'.'+key]=next;
      }
    }
    return changes;
  }};
}
