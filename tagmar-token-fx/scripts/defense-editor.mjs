import {fxEnabled} from './fx-enabled.mjs';
import {resistanceDefinition,resistancePilot} from './resistance-editor.mjs';

const id='tagmar-token-fx';
const normalize=s=>s.normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();
const titles=new Set('Armadura Elemental|Armadura Espectral|Armadura Natural|Escudo Espiritual|Geoproteção|Pele de Árvore|Proteção Vegetal|Resistência Elemental|Escudo de Karma|Escudo Térmico|Proteção Animal|Proteção Divina|Proteção Elemental|Proteção Infernal|Proteção Natural|Resistência|Instinto Defensivo|Armadura de Musgos|Escudo Místico|Escudo Protetor|Proteção Translúcida|Refletir|Armadura de Sangue|Bruma Protetora|Piroproteção|Círculo de Proteção|Resistência Climática|Proteção Mental|Proteção de Sangue|Amuleto Protetor|Domo Protetor|Proteção Celestial|Égide|Barreira Mística|Bioproteção'.split('|').map(normalize));
export const inDefenseLab=item=>fxEnabled()&&item.type==='Magia';
const absorptionTitles=new Set(['prevenção','aura elemental'].map(normalize));
export const defenseItem=item=>inDefenseLab(item)&&(titles.has(normalize(item.name.replace(/\s*\(CR\)$/i,'')))||absorptionTitles.has(normalize(item.name.replace(/\s*\(CR\)$/i,'')))||['defense','absorption'].includes(item.getFlag(id,'spellFamily')));
const kinds={bonus:'Melhorar um atributo',pool:'Absorver dano',reserve:'Reserva adicional de absorção',ward:'Proteger contra uma magia',reflect:'Refletir uma magia'};
const attributes={DEF:'Defesa',RFIS:'Resistência física',RMAG:'Resistência à magia',ABS:'Absorção máxima'};
const elements={fire:'Fogo',cold:'Gelo/frio',elements:'Elemental',infernalFire:'Fogo infernal',mineral:'Material mineral',plant:'Origem vegetal',indirect:'Ataque indireto',livingStrike:'Ataque natural',nature:'Magia da natureza',disaster:'Desastre natural',armor:'Armadura',bark:'Casca',all:'Todos'};
Object.assign(elements,{heat:'Calor',lightning:'Eletricidade',earth:'Terra',air:'Ar',water:'Água',ordinaryWeapon:'Arma comum',magicWeapon:'Arma mágica',acid:'Ácido',magic:'Energia mágica',impact:'Impacto',physicalArmor:'Armadura física',prevention:'Prevenção'});
const reserveElements=Object.fromEntries(Object.entries(elements).filter(([key])=>!['prevention','bark'].includes(key)));
const absorptionModes={reserve:'Gastar uma reserva de pontos',threshold:'Por golpe · rompe se o dano superar o limite',sustained:'Por golpe · continua após superar o limite'};
function poolMode(pool){
  if(pool?.editorMode)return pool.editorMode;
  if(pool?.kind==='single'&&pool.element)return pool.sustained?'sustained':'threshold';
  if(['typed-armor','elemental-armor'].includes(pool?.kind)||pool?.restore)return 'reserve';
  return 'original';
}
const wards={mental:'Mental',blood:'Paralisia, petrificação ou aprisionamento'};
const units={seconds:'Segundos',rounds:'Rodadas',minutes:'Minutos',hours:'Horas',days:'Dias',weeks:'Semanas'};
const modes={self:'Evocador',targets:'Alvos escolhidos','touch-choice':'Evocador ou alvos por toque','self-or-one':'Evocador ou um alvo','self-and-targets':'Evocador e alvos','source-area':'Área ao redor do evocador','placed-area':'Área marcada'};
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const options=(map,value)=>Object.entries(map).map(([key,label])=>'<option value="'+esc(key)+'" '+(key===value?'selected':'')+'>'+esc(label)+'</option>').join('');
const defaultLevel=()=>({targetMode:'self',resolution:'none',duration:1,unit:'rounds'});
function original(item,base){
  return (resistancePilot(item)?resistanceDefinition(base,item.getFlag(id,'resistanceEdits')):base)??{...defaultLevel(),levels:{1:defaultLevel()}};
}
function setRule(def,path,patch){
  const [level,variant]=path.split('/');
  if(!/^[1-9]\d?$|^100$/.test(level))return;
  const entry=def.levels[level]??=defaultLevel();
  const row=variant?entry.variants?.[variant]:entry;
  if(!row)return;
  const effects=patch.effects;
  Object.assign(row,patch.settings);
  if(patch.settings?.range===null)row.range=undefined;
  if(patch.settings?.maxTargets===null){row.maxTargets=undefined;row.unlimitedTargets=true;}
  if(!effects)return;
  const inherit={...def,...entry,...row};
  const extra=(inherit.bonuses??[]).filter(b=>!Object.hasOwn(attributes,b.attribute));
  row.bonuses=[...extra,...effects.filter(e=>e.kind==='bonus').map(e=>({attribute:e.key,value:e.value}))];
  if(row.bonuses.length)row.resourceMode='bonuses';
  const pool=effects.find(e=>e.kind==='pool');
  row.extraReserves=Object.fromEntries(effects.filter(e=>e.kind==='reserve').map(e=>[e.key,e.value]));
  const previous=inherit.protectionPool;
  if(pool){
    const key=previous?.element??previous?.filter??(previous?.kind==='elemental-armor'?'elements':'all');
    if(previous&&key===pool.key&&(!pool.mode||pool.mode===poolMode(previous)))row.protectionPool={...previous,max:pool.value};
    else if(pool.mode==='reserve')row.protectionPool={kind:'typed-armor',filter:pool.key,max:pool.value,editorMode:pool.mode};
    else if(['threshold','sustained'].includes(pool.mode))row.protectionPool={kind:'single',element:pool.key,max:pool.value,sustained:pool.mode==='sustained',editorMode:pool.mode};
    else row.protectionPool=['fire','cold','elements','infernalFire'].includes(pool.key)?{kind:'single',element:pool.key,max:pool.value}:{kind:'typed-armor',filter:pool.key,max:pool.value};
  }else row.protectionPool=null;
  const reflection=effects.find(e=>e.kind==='reflect');
  row.reflection=reflection?{...inherit.reflection,level:inherit.reflection?.level??Number(level),max:reflection.value}:null;
  if(reflection)row.uses=reflection.uses;
  const ward=effects.find(e=>e.kind==='ward');
  row.spellWard=ward?{...inherit.spellWard,kind:ward.key,level:ward.value}:null;
}
export function defenseRule(item,base){
  const def=structuredClone(original(item,base));
  for(const [path,patch] of Object.entries(item.getFlag(id,'defenseLevels')??{}))setRule(def,path,patch);
  const elemental=normalize(item.name.replace(/\s*\(CR\)$/i,''))==='resistencia elemental';
  const ranges={1:[5,45],3:[-5,55],5:[-15,65],7:[-35,85],10:[null,null]};
  for(const [level,row] of Object.entries(def.levels)){
    if(row.sacrificeLimits)row.sacrificeLimits={...row.sacrificeLimits,ef:row.maxSacEF??row.sacrificeLimits.ef,eh:row.maxSacEH??row.sacrificeLimits.eh};
    if(elemental&&ranges[level])row.climateProtection??={min:ranges[level][0],max:ranges[level][1],collapsing:false};
    const climate=row.climateProtection;
    if(climate){
      row.climateUnlimited??=climate.min===null;
      row.climateMin??=climate.min??-50;
      row.climateMax??=climate.max??100;
      climate.min=row.climateUnlimited?null:row.climateMin;
      climate.max=row.climateUnlimited?null:row.climateMax;
    }
    if(row.celestialGuard){
      const g=row.celestialGuard;
      g.delay=row.envoyDelay??g.delay;
      const type=i=>['III','IV','V'][i-3];
      g.types=[type(row.envoyMain)??g.types[0],row.envoyExtra==null?g.types[1]:type(row.envoyExtra)].filter(Boolean);
    }
    for(const mode of Object.values(row.variants??{})){
      if(mode.combatRite==='aegis'&&['create','enchant'].includes(mode.combatRiteAction)){
        const create=mode.combatRiteAction==='create';
        mode.duration??=create?15:12;
        mode.unit??=create?'rounds':'hours';
        mode.aegisConfig={duration:mode.duration,unit:mode.unit,light:mode.light??8,medium:mode.medium??12,heavy:mode.heavy??16,
          reach:mode.reach??2,ally:mode.ally??(level==='9'?2:1),factor:mode.factor??2};
      }
      if(mode.auraElemental){
        mode.damage=mode.auraDamage??mode.auraElemental.damage;
        mode.auraElemental.damage=mode.damage;
        for(const name of ['innerPercent','middlePercent','outerPercent'])if(mode[name]!=null)mode.auraElemental[name]=mode[name];
        if(mode.amountMax!=null)mode.distance=mode.amountMax;
      }
    }
    const p=row.protectionPool;
    if(p?.filter==='bark')Object.assign(p,{fireCost:row.fireCost??2,guardCritical:row.guardCritical??Number(level)>=10});
    if(p?.filter==='prevention')Object.assign(p,{auraFactor:row.auraFactor??1,breakCritical:row.breakCritical??true});
    if(row.dome)row.dome={...row.dome,absorption:p?.max??row.dome.absorption,defense:row.domeDefense??row.dome.defense};
    if(def.mysticShield)row.shieldLimit??=Number(level);
    if(normalize(item.name)==='escudo de karma')row.karmaStep??=1;
  }
  return def;
}
function specialFields(row){
  const p=row.protectionPool, specs=[];
  if(row.aegisConfig){
    const a=row.aegisConfig;
    specs.push(['light','Dano base · leve',a.light,0],['medium','Dano base · médio',a.medium,0],['heavy','Dano base · pesado',a.heavy,0],['factor','Multiplicador do bloqueio',a.factor,0],['reach','Alcance de ataque e contra-ataque (m)',a.reach,0]);
    if(row.variants?.blockAlly)specs.push(['ally','Alcance para proteger um aliado (m)',a.ally,0]);
  }
  if(row.celestialGuard){
    const g=row.celestialGuard,index=t=>({III:3,IV:4,V:5}[t]??0);
    specs.push(['envoyDelay','Rodadas até a chegada',g.delay,0],['envoyMain','Tipo do enviado principal (3, 4 ou 5)',index(g.types[0]),3],['envoyExtra','Tipo do segundo enviado (0 para nenhum, 3, 4 ou 5)',index(g.types[1]),0]);
  }
  if(row.auraElemental)specs.push(['innerPercent','Dano de 20% a 40% do raio (%)',row.auraElemental.innerPercent??75,0],['middlePercent','Dano de 40% a 60% do raio (%)',row.auraElemental.middlePercent??50,0],['outerPercent','Dano além de 60% do raio (%)',row.auraElemental.outerPercent??25,0]);
  if(row.sacrificeLimits)specs.push(['maxSacEF','Máximo de EF a sacrificar',row.sacrificeLimits.ef,1],['maxSacEH','Máximo de EH a sacrificar · 1 rodada por ponto',row.sacrificeLimits.eh,1]);
  if(row.targetEFSacrifice!=null)specs.push(['targetEFSacrifice','Custo de EF do protegido',row.targetEFSacrifice,0]);
  if(row.climateProtection)specs.push(['climateUnlimited','Proteger em qualquer temperatura natural',row.climateUnlimited],['climateMin','Temperatura mínima (°C)',row.climateMin,-273],['climateMax','Temperatura máxima (°C)',row.climateMax,-273]);
  if(row.auraElemental)specs.push(['auraDamage','Dano por rodada',row.auraElemental.damage,0],['amountMax','Raio máximo da aura (m)',row.amountMax,1]);
  if(p?.filter==='bark')specs.push(['fireCost','Pontos de casca por dano de fogo',p.fireCost??2,1],['guardCritical','Poupar das debilitações de críticos não mortais',p.guardCritical??false]);
  if(p?.filter==='prevention')specs.push(['auraFactor','Bônus por ponto de Aura',p.auraFactor??1,0],['breakCritical','Encerrar após crítico',p.breakCritical??true]);
  if(row.amuletMax)specs.push(['amuletMax','Reserva do amuleto para dano na EF',row.amuletMax,1],['donation','EF doada no ritual',row.donation??1,0]);
  if(row.dome)specs.push(['domeDefense','Defesa P do domo',row.dome.defense,0],['amountMax','Raio máximo (m)',row.amountMax??6,1]);
  if(row.mysticShield)specs.push(['shieldLimit','Raio máximo (m)',row.shieldLimit,1]);
  if(row.karmaStep!=null)specs.push(['karmaStep','Custo em Karma por 25% do golpe comum',row.karmaStep,0]);
  return specs.map(([key,label,value,min])=>min==null?'<label><input data-special="'+key+'" type="checkbox" '+(value?'checked':'')+'> '+label+'</label>':'<label>'+label+'<input data-special="'+key+'" type="number" required step="1" min="'+min+'" value="'+esc(value)+'"></label>').join('');
}
function effectsOf(row){
  const list=(row.bonuses??[]).filter(b=>Object.hasOwn(attributes,b.attribute)).map(b=>({kind:'bonus',key:b.attribute,value:b.value}));
  const p=row.protectionPool;
  if(p)list.push({kind:'pool',key:p.element??p.filter??(p.kind==='elemental-armor'?'elements':'all'),value:p.max,mode:poolMode(p)});
  for(const [key,value] of Object.entries(row.extraReserves??{}))list.push({kind:'reserve',key,value});
  if(row.spellWard)list.push({kind:'ward',key:row.spellWard.kind,value:row.spellWard.level??1});
  if(row.reflection)list.push({kind:'reflect',key:'direct',value:row.reflection.max,uses:row.uses??1});
  return list;
}
const keysFor=kind=>({bonus:attributes,pool:elements,reserve:reserveElements,ward:wards,reflect:{direct:'Magia dirigida ao protegido'}})[kind];
function effectRow(e={}){
  const map=keysFor(e.kind)??{};
  const modeList=e.mode==='original'?{original:'Regra própria da magia',...absorptionModes}:absorptionModes;
  const absorption='<label data-pool-mode '+(e.kind==='pool'?'':'hidden')+'>Como absorve?<select data-mode>'+options(modeList,e.mode??'reserve')+'</select></label>';
  return '<fieldset data-defense-effect><legend>Efeito</legend><label>Como protege?<select data-kind required><option value="">Escolha o efeito</option>'+options(kinds,e.kind)+'</select></label><div data-params '+(e.kind?'':'hidden')+'>'+absorption+'<label data-key-label>Aplicar a<select data-key>'+options(Object.hasOwn(map,e.key)||!e.key?map:{...map,[e.key]:e.key},e.key)+'</select></label><label><span data-value-label>'+({pool:'Pontos de proteção',ward:'Nível protegido',reflect:'Nível máximo refletido',bonus:'Bônus'}[e.kind]??'Valor')+'</span><input data-value type="number" step="1" value="'+esc(e.value??1)+'"></label><label data-reflect '+(e.kind==='reflect'?'':'hidden')+'>Usos<input data-uses type="number" min="1" step="1" value="'+esc(e.uses??1)+'"></label></div><button type="button" data-remove>Retirar efeito</button></fieldset>';
}
export function defensePanel(item,base){
  const def=defenseRule(item,base),initial=new Map();
  function levelBlock(path,title,row){
    const effects=effectsOf(row);initial.set(path,{row,effects});
    const known=Object.hasOwn(modes,row.targetMode)?modes:{...modes,[row.targetMode??'self']:row.targetMode??'Evocador'};
    return '<details data-defense-level="'+esc(path)+'"><summary>'+esc(title)+'</summary>'+
      (row.note?'<details><summary>Descrição do catálogo</summary><p>'+esc(row.note)+'</p></details>':'')+
      '<label>Quem recebe<select data-setting="targetMode">'+options(known,row.targetMode??'self')+'</select></label>'+
      '<label>Alcance (m)<input data-setting="range" type="number" min="0" step="any" placeholder="Livre" value="'+esc(row.range)+'"></label>'+
      '<label>Máximo de alvos<input data-setting="maxTargets" type="number" min="0" step="1" placeholder="Livre" value="'+esc(row.maxTargets)+'"></label>'+
      '<details><summary>Observação para a mesa</summary><textarea data-setting="note">'+esc(row.note)+'</textarea></details>'+
      (row.duration!=null&&!row.sacrificeLimits?'<label>Duração<input data-setting="duration" type="number" required min="0" step="any" value="'+esc(row.duration)+'"></label><select aria-label="Unidade da duração" data-setting="unit">'+options(units,row.unit??'rounds')+'</select>':'')+
      specialFields(row)+'<div data-effects>'+effects.map(effectRow).join('')+'</div><button type="button" data-add-effect>Adicionar efeito</button></details>';
  }
  const blocks=Object.entries(def.levels).flatMap(([n,r])=>r.variants?Object.entries(r.variants).map(([v,detail])=>levelBlock(n+'/'+v,'Nível '+n+' · '+(detail.variantLabel??v),{...def,...r,...detail})):levelBlock(n,'Nível '+n,{...def,...r}));
  return {family:item.getFlag(id,'spellFamily')==='absorption'||absorptionTitles.has(normalize(item.name))?'absorption':'defense',html:'<fieldset data-defense><legend>Defesa e Absorção · Efeitos por nível</legend>'+blocks.join('')+'<label>Novo nível<input type="number" min="1" max="100" step="1" data-new-defense-level></label><button type="button" data-add-defense-level>Adicionar nível</button></fieldset>',
    bind(root){
      const box=root.querySelector('[data-defense]');
      box.addEventListener('click',event=>{
        const b=event.target.closest('button');if(!b)return;
        if(b.hasAttribute('data-remove'))b.closest('[data-defense-effect]').remove();
        if(b.hasAttribute('data-add-effect'))b.previousElementSibling.insertAdjacentHTML('beforeend',effectRow());
        if(b.hasAttribute('data-add-defense-level')){
          const input=box.querySelector('[data-new-defense-level]'),n=input.valueAsNumber;
          if(!Number.isInteger(n)||n<1||n>100||[...initial.keys()].some(k=>k.split('/')[0]===String(n)))return ui.notifications.warn('Escolha um nível livre de 1 a 100.');
          input.closest('label').insertAdjacentHTML('beforebegin',levelBlock(String(n),'Nível '+n,defaultLevel()));
          box.querySelector('[data-defense-level="'+n+'"]').open=true;input.value='';
        }
      });
      box.addEventListener('change',event=>{
        if(!event.target.matches('[data-kind]'))return;
        const kind=event.target.value,r=event.target.closest('fieldset');
        r.querySelector('[data-params]').hidden=!kind;
        r.querySelector('[data-pool-mode]').hidden=kind!=='pool';
        r.querySelector('[data-reflect]').hidden=kind!=='reflect';
        r.querySelector('[data-key]').innerHTML=options(keysFor(kind)??{});
        r.querySelector('[data-value-label]').textContent=({bonus:'Bônus',pool:'Pontos de proteção',ward:'Nível protegido',reflect:'Nível máximo refletido'})[kind]??'Valor';
      });
    },
    collect(form){
      const changes={};
      for(const box of form.querySelectorAll('[data-defense-level]')){
        const path=box.dataset.defenseLevel,{row,effects}=initial.get(path);
        const settings={},list=[],seen=new Set();
        for(const el of box.querySelectorAll('[data-special]')){
          if(!el.checkValidity())throw Error('Confira a proteção do nível '+path+'.');
          const v=el.type==='checkbox'?el.checked:el.valueAsNumber;
          if((el.dataset.special==='envoyMain'&&v>5)||(el.dataset.special==='envoyExtra'&&![0,3,4,5].includes(v)))throw Error('Confira o tipo do enviado no nível '+path+'.');
          if(el.type==='checkbox'?v!==el.defaultChecked:v!==Number(el.defaultValue))settings[el.dataset.special]=v;
        }
        if(row.climateProtection&&!(settings.climateUnlimited??row.climateUnlimited)&&(settings.climateMin??row.climateMin)>(settings.climateMax??row.climateMax))throw Error('A temperatura mínima supera a máxima no nível '+path+'.');
        for(const el of box.querySelectorAll('[data-setting]')){
          if(!el.checkValidity())throw Error('Confira o nível '+path+'.');
          const k=el.dataset.setting,v=el.type==='number'?(el.value===''?null:el.valueAsNumber):el.value;
          if(v!==(row[k]??(k==='range'||k==='maxTargets'?null:k==='note'?'':k==='targetMode'?'self':k==='unit'?'rounds':null)))settings[k]=v;
        }
        for(const line of box.querySelectorAll('[data-defense-effect]')){
          const kind=line.querySelector('[data-kind]').value,key=line.querySelector('[data-key]').value,value=line.querySelector('[data-value]').valueAsNumber;
          if(!kind||!key||!Number.isInteger(value)||(kind!=='bonus'&&value<1))throw Error('Complete cada efeito do nível '+path+'.');
          const identity=['reserve','pool'].includes(kind)?'absorção-'+key:kind==='bonus'?key:kind;
          const extraPool=kind==='pool'&&list.some(e=>e.kind==='pool');
          if(extraPool&&(line.querySelector('[data-mode]').value!=='reserve'||!Object.hasOwn(reserveElements,key)))throw Error('Para uma reserva adicional, escolha um tipo de dano e Gastar uma reserva de pontos.');
          if(seen.has(identity))throw Error('Esse efeito já está configurado neste nível.');seen.add(identity);const effect={kind:extraPool?'reserve':kind,key,value};
          if(effect.kind==='pool')effect.mode=line.querySelector('[data-mode]').value;
          if(kind==='reflect'){effect.uses=line.querySelector('[data-uses]').valueAsNumber;if(!Number.isInteger(effect.uses)||effect.uses<1)throw Error('Informe a quantidade de usos.');}list.push(effect);
        }
        const flag='flags.'+id+'.defenseLevels.'+path;
        if(!def.levels[path.split('/')[0]])changes[flag+'.settings']={...defaultLevel(),...settings};
        else for(const [k,v] of Object.entries(settings))changes[flag+'.settings.'+k]=v;
        if(JSON.stringify(list)!==JSON.stringify(effects))changes[flag+'.effects']=list;
      }
      return changes;
    }};
}
