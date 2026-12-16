import {fxEnabled} from './fx-enabled.mjs';
import {MODULE_ID} from './core.mjs';
import {spellRuleName} from './catalogue-spell-text.mjs';

const names=['transporte dimensional','transporte das brumas','teletransporte'];
export const transitItem=item=>fxEnabled()&&item.type==='Magia'&&
  names.includes(spellRuleName(item.name))&&!item.getFlag(MODULE_ID,'blessingBase')&&!item.getFlag(MODULE_ID,'editorDamageTest');

const fields={
  prepare:['Tempo de evocação (s)',0,31536000],quick:['Permitir evocação imediata em brumas existentes'],
  limitDistance:['Limitar a distância até o destino'],distance:['Distância até o destino (m)',0.01,10000000,'any'],
  limitSource:['Limitar o alcance de partida'],sourceRange:['Alcance de partida (m)',0,10000000,'any'],
  radius:['Raio das brumas (m)',0.01,10000,'any'],targets:['Máximo de criaturas (0 para livre)',0,1000],
  rm:['Oferecer RM ou aceitação a cada criatura'],combine:['Somar o alcance de Transporte Dimensional'],
  fifth:['Combinar com nível 5'],seventh:['Combinar com nível 7'],
  height:['Altura de referência (m, 0 para livre)',0,10000,'any'],weight:['Peso de referência (kg, 0 para livre)',0,10000000,'any'],
  checkHeight:['Conferir a altura na ficha'],checkWeight:['Conferir o peso de objetos na ficha'],
  cargo:['Carga adicional de referência (kg)',0,10000000,'any'],rounds:['Duração do portal (rodadas)',1,10000],
  diameter:['Diâmetro do portal (m)',0.01,10000,'any'],note:['Orientação à mesa']
};

function settings(item,base){
  const saved=item.getFlag(MODULE_ID,'transitSettings');
  const rows={};
  for(const [n,entry] of Object.entries(base.levels)){
    const r=entry.transport??entry.variants?.criaturas?.transport;
    if(!r)return null;
    const mist=r.kind==='mist',group=r.kind==='group';
    const s={prepare:mist?30:0,...(mist?{quick:true}:{}),limitDistance:true,distance:r.distance};
    if(mist||group||r.kind==='object')Object.assign(s,{limitSource:true,sourceRange:mist?30:r.sourceRange??2});
    if(mist)Object.assign(s,{radius:20,height:r.maxHeight??0,checkHeight:false});
    if(mist||group)Object.assign(s,{targets:r.maxTargets,rm:true});
    if(mist||r.kind==='object')Object.assign(s,{weight:mist?entry.variants.objetos.transport.maxWeight:r.maxWeight,checkWeight:false});
    if(group)Object.assign(s,{combine:true,fifth:true,seventh:true});
    if(r.kind==='portal')Object.assign(s,{rounds:2,diameter:2});
    if(r.kind==='self')s.cargo=50;
    s.note=mist?'Marque os tokens a transportar. Para objetos portados, a mesa resolve o inventário e a resistência do portador.':
      r.kind==='object'?'Marque o token do objeto ou resolva o inventário na mesa.':'A mesa avalia o destino e o trajeto.';
    for(const [k,x] of Object.entries(s)){
      const v=saved?.[n]?.[k],spec=fields[k];
      if(typeof v!==typeof x)continue;
      if(typeof v==='number'&&(!Number.isFinite(v)||v<spec[1]||v>spec[2]||!spec[3]&&!Number.isInteger(v)))continue;
      s[k]=v;
    }
    rows[n]=s;
  }
  return rows;
}

export function transitDefinition(item,base){
  if(!base?.levels)return base;
  const rows=settings(item,base);
  if(!rows)return base;
  const levels={};
  for(const [n,s] of Object.entries(rows)){
    const original=base.levels[n],kind=original.transport?.kind??'mist';
    const note=[s.note,s.limitDistance?'Destino a até '+s.distance+' m.':'Destino livre na cena.'];
    if(s.limitSource)note.push('Alcance de partida de '+s.sourceRange+' m.');
    if(s.targets!==undefined)note.push((s.targets?'Até '+s.targets+' criatura(s).':'Quantidade livre.')+(s.rm?' Cada alvo escolhe se resiste.':' Sem RM.'));
    if(s.height)note.push('Altura de referência de '+s.height+' m.');
    if(s.weight)note.push('Objetos até '+s.weight+' kg no total.');
    if(s.cargo)note.push('Carga adicional de '+s.cargo+' kg.');
    const params={kind,distance:s.distance,limitDistance:s.limitDistance,limitSource:s.limitSource,sourceRange:s.sourceRange};
    const creatures={maxTargets:s.targets||null,unlimitedTargets:s.targets===0,rm:s.rm};
    const objects={maxWeight:s.weight,checkWeight:s.checkWeight&&s.weight>0};
    const level={curseTiming:true,preparationTime:s.prepare};
    if(kind==='mist'){
      note.push('Brumas de '+s.radius+' m de raio.');
      level.allowManualObject=true;
      const variants=level.variants={};
      for(const quick of s.quick&&s.prepare>0?[false,true]:[false]){
        const suffix=quick?'Agora':'',label=quick?' · brumas presentes':s.prepare?' · preparar '+s.prepare+' s':'';
        const timing={preparationTime:quick?0:s.prepare,instant:true};
        variants['criaturas'+suffix]={...timing,variantLabel:'Criaturas'+label,
          transport:{...params,...creatures,radius:s.radius,maxHeight:s.checkHeight?s.height:0}};
        variants['objetos'+suffix]={...timing,variantLabel:'Objetos soltos'+label,
          transport:{...params,...objects,radius:s.radius,objects:true}};
      }
    }else{
      level.transport=params;
      if(kind==='group')Object.assign(params,creatures,{combineLevels:s.combine?[...(s.fifth?[5]:[]),...(s.seventh?[7]:[])]:[]});
      if(kind==='object'){level.allowManualObject=true;Object.assign(params,objects)}
      if(kind==='portal'){
        Object.assign(params,{rounds:s.rounds,diameter:s.diameter});
        note.push('Portal de '+s.diameter+' m de diâmetro por '+s.rounds+' rodada(s).');
      }
    }
    level.note=note.filter(Boolean).join(' ');
    levels[n]=level;
  }
  return {instant:true,shape:'point',scenePoint:true,targetMode:'self',resolution:'none',dimensional:true,levels};
}

function control(k,x){
  const [label,min,max,step]=fields[k],attr='data-transit="'+k+'"';
  if(typeof x==='boolean')return '<label><input type="checkbox" '+attr+(x?' checked':'')+'> '+label+'</label>';
  const field=typeof x==='number'?'<input type="number" '+attr+' required min="'+min+'" max="'+max+'" step="'+(step??1)+'" value="'+x+'">':
    '<textarea '+attr+'>'+foundry.utils.escapeHTML(x)+'</textarea>';
  return '<label>'+label+field+'</label>';
}

export function transitPanel(item,base){
  if(!base?.levels)return null;
  const rows=settings(item,base);
  if(!rows)return null;
  const levels=Object.keys(rows),long=levels.length>10;
  const picker=long?'<label>Nível a editar<select data-transit-select>'+levels.map(n=>'<option value="'+n+'">Nível '+n+'</option>').join('')+'</select></label>':'';
  const kinds={object:'Objeto',self:'Evocador',portal:'Portal'};
  const section=n=>{
    const title=kinds[base.levels[n].transport?.kind];
    return '<details data-transit-level="'+n+'"'+(long?' open':'')+'><summary>Nível '+n+(title?' · '+title:'')+'</summary>'+
      Object.entries(rows[n]).map(([k,v])=>control(k,v)).join('')+'</details>';
  };
  const field=(box,k)=>box.querySelector('[data-transit="'+k+'"]');
  const listen=box=>{
    const sync=()=>{
      for(const [parent,children] of [['limitDistance',['distance']],['limitSource',['sourceRange']],['combine',['fifth','seventh']]]){
        const toggle=field(box,parent);
        if(toggle)for(const key of children)field(box,key).closest('label').hidden=!toggle.checked;
      }
      for(const [key,value] of [['quick','prepare'],['checkHeight','height'],['checkWeight','weight']]){
        const el=field(box,key);
        if(el)el.closest('label').hidden=!field(box,value).valueAsNumber;
      }
    };
    box.addEventListener('input',sync);box.addEventListener('change',sync);sync();
  };
  return {family:'movement',html:'<fieldset data-rules><legend>Movimento e transporte · Transporte</legend>'+picker+
    '<div data-transit-box>'+(long?section(levels[0]):levels.map(section).join(''))+'</div></fieldset>',
    bind(root){
      const body=root.querySelector('[data-transit-box]');
      for(const box of body.children)listen(box);
      root.querySelector('[data-transit-select]')?.addEventListener('change',e=>{
        const n=e.target.value;
        if(!Object.hasOwn(rows,n))return;
        if(!body.querySelector('[data-transit-level="'+n+'"]')){
          body.insertAdjacentHTML('beforeend',section(n));listen(body.lastElementChild);
        }
        for(const box of body.children){
          box.hidden=box.dataset.transitLevel!==n;
          box.style.display=box.hidden?'none':'';
        }
      });
    },
    collect(root){
      const data={};
      for(const box of root.querySelectorAll('[data-transit-level]')){
        const n=box.dataset.transitLevel,out={};
        for(const [k,x] of Object.entries(rows[n])){
          const el=field(box,k);
          if(!el.checkValidity())throw Error('Confira o campo “'+fields[k][0]+'” no nível '+n+'.');
          out[k]=typeof x==='number'?el.valueAsNumber:typeof x==='boolean'?el.checked:el.value;
        }
        data[n]=out;
      }
      return {['flags.'+MODULE_ID+'.transitSettings']:data};
    }
  };
}
