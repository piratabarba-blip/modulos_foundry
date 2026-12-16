import {fxEnabled} from './fx-enabled.mjs';
import {MODULE_ID} from './core.mjs';
import {spellRuleName} from './catalogue-spell-text.mjs';

const forms={
  'movimento ardiloso':'stealth',
  'passo largo':'stride',
  'forma etérea':'ether',
  'forma espectral':'spectral',
  'intangibilidade':'intangible',
  'atravessar objetos':'cross'
};
const lab=()=>fxEnabled();
export const phaseItem=item=>lab()&&item.type==='Magia'&&Object.hasOwn(forms,spellRuleName(item.name))&&
  !item.getFlag(MODULE_ID,'blessingBase')&&!item.getFlag(MODULE_ID,'editorDamageTest');

export function phaseEdition(name,fingerprint,candidates){
  if(!lab())return null;
  if(name==='passo largo'&&fingerprint==='1700:a4974d3ec3b20243')return candidates['3103:bbb4e9e211a36946'];
  if(name==='forma espectral'&&fingerprint==='1390:38721e8f4882a3d')return candidates['1216:53c962f043eabb05'];
  if(name==='intangibilidade'&&fingerprint==='2973:bd84247f7a8f6b3d')return candidates['2897:2cd0c50e0c12da12'];
  if(name==='atravessar objetos'&&fingerprint==='4510:803ea1e46b9b1b48')
    return {...candidates['4129:b9d040713514d04a'],phaseSource:'short'};
  return null;
}

const profiles={
  cross:{1:[1,0],3:[2,0],5:[3,0],7:[5,0],9:[5,3],10:[8,5]},
  short:{1:[1,0],3:[3,0],5:[5,1],7:[7,1],9:[10,3]}
};
const editions={cross:'Seis níveis · até o nível 10',short:'Cinco níveis · até o nível 9'};
const pickProfile=(item,base)=>{
  const kind=forms[spellRuleName(item.name)];
  const choice=item.getFlag(MODULE_ID,'phaseProfile');
  return kind!=='cross'?kind:Object.hasOwn(profiles,choice)?choice:(base.phaseSource??'cross');
};
const labels={
  seconds:'Duração (segundos)',speed:'Multiplicador da VB',jump:'Multiplicador do salto (referência)',
  difficulty:'Graus a mais para perceber o evocador',dodge:'Conceder Esquiva',useForce:'Usar a FA da magia como total',total:'Total da Esquiva',
  strike:'Conceder bônus contra alvos marcados',column:'Bônus em colunas no ataque físico',
  multiplier:'Distância em múltiplos da VB',height:'Altura (m)',terrain:'Ignorar penalidades de terreno na VB',
  unlimited:'Permitir qualquer quantidade de alvos',checkPath:'Conferir distância e altura na cena',
  prepare:'Evocação (segundos)',rounds:'Duração (rodadas)',selection:'Quem recebe o efeito',
  targets:'Quantidade máxima',limited:'Limitar alcance',reach:'Alcance (m)',rm:'Oferecer RM ou aceitação do efeito',
  apply:'Aplicar os ajustes de combate',incoming:'Ignorar ataques físicos recebidos',
  outgoing:'Impedir ataques físicos do beneficiário',penalty:'Penalidade em colunas para ataques comuns, nos dois sentidos',
  criticalIn:'Ignorar efeitos críticos recebidos',criticalOut:'Ignorar efeitos críticos causados',spells:'Impedir novas evocações',
  thickness:'Espessura de referência (m, 0 sem medida)',rise:'Movimento vertical por nível conhecido (m)',
  exitLoss:'Perda de EF ao ser expulso (referência)',note:'Orientação à mesa'
};
const decisions={none:'Nenhum',ordinary:'Apenas comuns',all:'Todos'};
const options={selection:{self:'Só o evocador',group:'Evocador e acompanhantes',chosen:'Alvos escolhidos ou o evocador'},incoming:decisions,outgoing:decisions};
const metric=new Set(['reach','thickness','rise','multiplier','height','speed','jump']);

function settings(item,base,profile){
  const saved=item.getFlag(MODULE_ID,'phaseSettings')?.[profile]??{};
  const crossing=Object.hasOwn(profiles,profile);
  const levels=crossing?profiles[profile]:base.levels;
  const entries={};
  for(const [level,entry] of Object.entries(levels)){
    const n=Number(level),r=crossing?{duration:entry[0],maxTargets:entry[1]}:{...base,...entry};
    const imm=r.immaterialForm??{};
    const ether=profile==='ether',spectral=profile==='spectral',intangible=profile==='intangible';
    const chosen=intangible||ether&&n>=8||profile==='short'&&n===5;
    const s=profile==='stealth'?{prepare:15,seconds:r.duration,speed:n>=7?2:n>=3?1.5:1,jump:n>=3?2:1,terrain:n>=5,
      difficulty:n>=7?2:1,dodge:n>=9,useForce:true,total:n,note:'A mesa avalia as marcas e os saltos. O evocador age normalmente.'}:
      profile==='stride'?{prepare:0,rounds:r.duration,terrain:n>=2,strike:!!r.rush.column,
      column:r.rush.column,unlimited:!!r.unlimitedTargets,targets:r.maxTargets||1,
      multiplier:r.rush.column?r.rush.multiplier:1,height:r.rush.height,checkPath:false,
      note:'O evocador pode percorrer a VB inteira junto de outras ações. A mesa conduz o trajeto.'}:
      {prepare:ether?0:spectral?30:15,rounds:r.duration,selection:chosen?'chosen':r.maxTargets?'group':'self',
      targets:r.maxTargets||1,limited:true,reach:spectral?5:1,rm:intangible,
      apply:true,incoming:crossing?'ordinary':imm.weaponIn??'none',outgoing:crossing?(n<5?'all':'ordinary'):imm.weaponOut??'none',
      penalty:imm.ordinaryPenalty??0,criticalIn:imm.criticalIn??intangible,criticalOut:imm.criticalOut??intangible,spells:!!r.blocksSpells};
    if(ether)Object.assign(s,{thickness:({1:0.15,2:0.30,4:0.6,6:1.2,8:2.5,10:5})[n],rise:3,exitLoss:10,
      note:'A mesa resolve a percepção do alvo, a saída da matéria e a queda.'});
    if(spectral)s.note='A mesa confirma o consentimento e avalia a orientação dentro de obstáculos.';
    if(intangible)s.note=n<5?'Forma parcial, sem atravessar objetos.':n===5?'Travessia de objetos sem aura.':'Travessia de objetos e seres no mesmo plano.';
    if(crossing){
      const free=n===(profile==='short'?9:10);
      Object.assign(s,{thickness:n===1||free?0:0.5,exitLoss:10,note:n===1?'Obstáculos finos.':free?'Sem limite de espessura. A mesa acompanha o contato.':
        n===3?'Obstáculos não mágicos.':'Inclui criaturas não mágicas. A mesa acompanha o contato.'});
    }
    for(const [key,value] of Object.entries(s)){
      const x=saved[level]?.[key];
      if(typeof x!==typeof value||typeof x==='number'&&!Number.isFinite(x)||options[key]&&!Object.hasOwn(options[key],x))continue;
      s[key]=x;
    }
    entries[level]=s;
  }
  return entries;
}

export function phaseDefinition(item,base){
  if(!base?.levels)return base;
  const profile=pickProfile(item,base),levels={};
  for(const [level,s] of Object.entries(settings(item,base,profile))){
    if(profile==='stealth'){
      const note=[s.note,'VB × '+s.speed+'. Salto × '+s.jump+'.'];
      if(s.terrain)note.push('Ignore as penalidades de terreno na VB.');
      if(s.difficulty)note.push('Perceber o evocador fica '+s.difficulty+' grau(s) mais difícil.');
      if(s.dodge)note.push('Esquiva com total '+(s.useForce?'igual à FA':s.total)+'.');
      levels[level]={curseTiming:true,preparationTime:s.prepare,unit:'seconds',duration:s.seconds,resolution:'none',
        targetMode:'self',stealthSpeed:s.speed,observerDifficulty:s.difficulty,note:note.filter(Boolean).join(' '),
        ...(s.dodge?{techniques:{names:['Esquiva'],mode:s.useForce?'force':'fixed',value:s.total}}:{})};
      continue;
    }
    if(profile==='stride'){
      const note=[s.note];
      if(s.terrain)note.push('Ignore as penalidades de terreno na VB.');
      if(s.strike)note.push('Marque os alvos para receber +'+s.column+' colunas no ataque físico. Investida de até '+s.multiplier+' × VB.'+
        (s.height?' Salto de até '+s.height+' m.':'')+(s.checkPath?'':' A mesa avalia a distância e a altura.'));
      levels[level]={curseTiming:true,preparationTime:s.prepare,unit:'rounds',duration:s.rounds,resolution:'none',
        targetMode:s.strike?'self-and-targets':'self',note:note.filter(Boolean).join(' '),
        ...(s.strike?{maxTargets:s.unlimited?null:s.targets,unlimitedTargets:s.unlimited,
          rush:{column:s.column,height:s.height,multiplier:s.multiplier,checkPath:s.checkPath,rounds:s.rounds}}:{})};
      continue;
    }
    const self=s.selection==='self',group=s.selection==='group';
    const note=[s.note];
    if(s.thickness)note.push('Espessura de referência: '+s.thickness+' m.');
    if(s.rise)note.push('Movimento vertical de '+s.rise+' m por nível conhecido.');
    if(s.exitLoss)note.push('Se terminar em matéria sólida, a mesa avalia a expulsão e a perda de '+s.exitLoss+' EF.');
    const immaterialForm={weaponIn:s.incoming,weaponOut:s.outgoing,criticalIn:s.criticalIn,criticalOut:s.criticalOut,ordinaryPenalty:s.penalty};
    if(!s.apply)note.push('A mesa resolve o combate.');
    levels[level]={curseTiming:true,preparationTime:s.prepare,unit:'rounds',duration:s.rounds,
      targetMode:self?'self':group?'self-and-targets':'touch-choice',resolution:s.rm?'rm':'none',
      ...(!self?{maxTargets:s.targets,...(s.limited?{range:s.reach,touchFromEdge:s.reach<=1.5}:{})}:{}),
      ...(s.apply?{immaterialForm,blocksSpells:s.spells}:{}),note:note.filter(Boolean).join(' ')};
  }
  return {levels,...(base.useKey?{useKey:base.useKey}:{})};
}

const esc=x=>foundry.utils.escapeHTML(String(x));
function selectMarkup(id,value,choices){
  return '<select '+id+'>'+Object.entries(choices).map(([k,label])=>'<option value="'+k+'"'+(value===k?' selected':'')+'>'+esc(label)+'</option>').join('')+'</select>';
}
function input(k,x){
  const data='data-phase="'+k+'"';
  if(typeof x==='boolean')return '<label><input type="checkbox" '+data+(x?' checked':'')+'> '+labels[k]+'</label>';
  const positive=['targets','rounds','multiplier','seconds','total','speed','jump'].includes(k);
  const max=['targets','penalty','column','total','speed','jump','difficulty'].includes(k)?100:31536000;
  const html=options[k]?selectMarkup(data,x,options[k]):typeof x==='string'?'<textarea '+data+'>'+esc(x)+'</textarea>':
    '<input '+data+' type="number" required min="'+(positive?1:0)+'" max="'+max+'" step="'+(metric.has(k)?'any':'1')+'" value="'+x+'">';
  return '<label>'+labels[k]+html+'</label>';
}
export function phasePanel(item,base){
  if(!base?.levels)return null;
  const active=pickProfile(item,base),cross=Object.hasOwn(profiles,active);
  const groups=cross?Object.keys(profiles):[active];
  const entries=Object.fromEntries(groups.map(key=>[key,settings(item,base,key)]));
  const picker=cross?'<label>Versão da travessia'+selectMarkup('data-phase-profile',active,editions)+'</label>':'';
  const html=groups.map(key=>'<fieldset data-phase-group="'+key+'"'+(key===active?'':' disabled hidden')+'>'+
    Object.entries(entries[key]).map(([level,s])=>'<details data-phase-level="'+level+'"><summary>Nível '+level+'</summary>'+
      Object.entries(s).map(([k,x])=>input(k,x)).join('')+'</details>').join('')+'</fieldset>').join('');
  const selected=root=>root.querySelector('[data-phase-profile]')?.value??active;
  return {family:'movement',html:'<fieldset data-rules><legend>Movimento e transporte · '+(active==='stride'?'Passo Largo':active==='stealth'?'Movimento Ardiloso':'Imaterialidade')+'</legend>'+picker+html+'</fieldset>',
    bind(root){
      const change=()=>{
        for(const g of root.querySelectorAll('[data-phase-group]')){
          g.hidden=g.disabled=g.dataset.phaseGroup!==selected(root);
          g.style.display=g.hidden?'none':'';
        }
      };
      root.querySelector('[data-phase-profile]')?.addEventListener('change',change);change();
      for(const box of root.querySelectorAll('[data-phase-level]')){
        const get=k=>box.querySelector('[data-phase="'+k+'"]');
        const refresh=()=>{
          if(active==='stealth'){
            get('useForce').closest('label').hidden=!get('dodge').checked;
            get('total').closest('label').hidden=!get('dodge').checked||get('useForce').checked;
            return;
          }
          if(active==='stride'){
            for(const k of ['column','unlimited','targets','multiplier','height','checkPath'])
              get(k).closest('label').hidden=!get('strike').checked||k==='targets'&&get('unlimited').checked;
            return;
          }
          const mode=get('selection').value;
          get('targets').closest('label').firstChild.textContent=mode==='group'?'Máximo de acompanhantes':'Máximo de alvos';
          for(const k of ['targets','limited','reach'])get(k).closest('label').hidden=mode==='self'||k==='reach'&&!get('limited').checked;
          for(const k of ['incoming','outgoing','penalty','criticalIn','criticalOut','spells'])get(k).closest('label').hidden=!get('apply').checked;
        };
        box.addEventListener('change',refresh);refresh();
      }
    },
    collect(root){
      const key=selected(root),group=root.querySelector('[data-phase-group="'+key+'"]'),data={};
      for(const [n,s] of Object.entries(entries[key])){
        const box=group.querySelector('[data-phase-level="'+n+'"]'),out={};
        for(const [k,x] of Object.entries(s)){
          const el=box.querySelector('[data-phase="'+k+'"]');
          if(!el?.checkValidity())throw Error('Confira '+labels[k]+' no nível '+n+'.');
          out[k]=typeof x==='boolean'?el.checked:typeof x==='number'?el.valueAsNumber:el.value;
        }
        data[n]=out;
      }
      return {['flags.'+MODULE_ID+'.phaseSettings.'+key]:data,...(cross?{['flags.'+MODULE_ID+'.phaseProfile']:key}:{})};
    }};
}
