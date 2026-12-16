import {fxEnabled} from './fx-enabled.mjs';
import {dimensionItem,dimensionPanel,dimensionRule} from './dimension-editor.mjs';
import {transitItem,transitPanel,transitDefinition} from './transport-editor.mjs';
import {phaseItem,phaseDefinition,phasePanel} from './phase-editor.mjs';
import {fieldEditable,fieldPanel} from './field-spell-rules.mjs';
import {MODULE_ID} from './core.mjs';
import {curseItem,curseRule,cursePanel} from './curse-editor.mjs';
import {warPaintProfiles} from './war-paint-profiles.mjs';


// As definições do livro permanecem intactas. O editor guarda apenas as escolhas
// da ficha e calcula a descrição de cada modalidade com os valores atuais.
const flights=['cavar','passo umbral','ponte eterea','levitacao','asas divinas','voo','pocao de voo','nuvem voadora'];
const flightItem=item=>flights.includes(nameOf(item))&&!item.getFlag(MODULE_ID,'blessingBase');
const wingData={1:[15,1,2,1],3:[25,2,3,2],5:[30,2,4,3],7:[40,3,5,4],9:[50,3,6,5],10:[60,2,10,6]};
const bridges={1:[12,2,100,0],3:[12,2,200,0],5:[20,4,300,150],7:[30,6,400,150],9:[40,10,1000,0],10:[100,16,0,0]};
const airLabels={
  length:'Comprimento da ponte (m)',width:'Largura da ponte (m)',load:'Capacidade em kg (0 livre)',angle:'Ângulo em graus (0 livre)',
  timed:'Limitar por duração',jumps:'Total de saltos incluindo o primeiro (0 livre até o fim)',
  preparation:'Tempo de evocação (s)',seconds:'Duração (s)',ground:'Manter a VB do solo',speed:'VB em voo',
  resistance:'Permitir RM ou aceitação do efeito',limited:'Limitar o alcance',range:'Alcance (m)',targets:'Máximo de alvos',
  vertical:'Movimento vertical por rodada (m)',height:'Altura em metros (0 livre, referência)',weight:'Carga extra (kg, referência)',
  focus:'Lembrar concentração',radius:'Raio da aura (m)',penalty:'Penalidade em colunas',apply:'Aplicação da aura',
  quantity:'Máximo de doses',label:'Nome da poção',price:'MO por nível',batch:'Custo por lote em vez de por dose',
  people:'Capacidade de passageiros',kg:'Carga máxima (kg)',travel:'Deslocamento por rodada (m)',
  light:'Carga leve até (%)',factor:'Multiplicador com carga leve',heavy:'Multiplicador com sobrecarga',
  delay:'Rodadas até a primeira queda',note:'Orientação à mesa'
};
const airOptions={manual:'Decisão da mesa',opposing:'Oponentes na área',all:'Todos na área, exceto o evocador'};
const airSeconds={seconds:1,rounds:15,minutes:60,hours:3600,days:86400,weeks:604800};
function airRows(item,base){
  const saved=item.getFlag(MODULE_ID,'airSettings')??{},rows=[],kind=nameOf(item);
  for(const [level,tier] of Object.entries(base.levels)){
    const n=Number(level);
    for(const [v,mode] of Object.entries(tier.variants??{single:tier})){
      if(kind==='nuvem voadora'&&v!=='create')continue;
      const r={...tier,...mode},fx={preparation:0,seconds:r.duration*airSeconds[r.unit]};
      if(kind==='cavar')fx.note='Ao terminar, a mesa decide o deslocamento subterrâneo e a detecção.';
      if(kind==='ponte eterea'){
        const [length,width,load,angle]=bridges[n];
        Object.assign(fx,{preparation:15,length,width,load,angle,note:'A mesa define os pontos de apoio e acompanha a carga.'});
      }
      if(kind==='passo umbral')Object.assign(fx,{limited:true,range:r.moveCasterDistance,jumps:n===1?1:n===3?2:0,timed:n>=5,
        seconds:n>=5?fx.seconds:15,note:'A mesa decide quais sombras servem de passagem.'});
      if(kind==='levitacao')Object.assign(fx,{preparation:15,vertical:10,height:n===1?1:0,weight:50,focus:n!==5,note:'Use pontos de apoio para se deslocar na horizontal.'});
      if(kind==='asas divinas'){
        const [speed,height,radius,penalty]=wingData[n];
        Object.assign(fx,{ground:false,speed,height,radius,penalty,apply:'manual',note:'A mesa decide quem é sensível à luz das asas.'});
      }
      if(kind==='voo')Object.assign(fx,{ground:r.flightSpeed==null,speed:r.flightSpeed??10,resistance:true,limited:true,range:1,targets:1,focus:true,note:'A mesa avalia o primeiro voo, a carga e as manobras.'});
      if(kind==='pocao de voo'){
        const p=r.potion;
        Object.assign(fx,{preparation:n*3600,seconds:p.effect.seconds,ground:p.effect.speed==null,speed:p.effect.speed??10,resistance:true,
          quantity:p.quantity,label:p.label,price:p.price,batch:p.costPerBatch,note:'Pena de grifo ou hipogrifo. A mesa orienta o teste de Intelecto ou Percepção no primeiro voo.'});
      }
      if(kind==='nuvem voadora'){
        const c=r.flyingCloud;
        Object.assign(fx,{preparation:30,limited:true,range:r.scenePointRange,people:c.people,kg:c.kg,travel:c.speed,light:50,factor:2,heavy:0.5,delay:4,note:'A mesa resolve a queda.'});
      }
      for(const [k,defaultValue] of Object.entries(fx)){
        const value=saved[level]?.[v]?.[k];
        if(typeof value===typeof defaultValue&&(typeof value!=='number'||Number.isFinite(value)))fx[k]=value;
      }
      rows.push({level,v,fx,tier,mode,kind});
    }
  }
  return rows;
}
function airDefinition(item,base){
  if(!base?.levels)return base;
  const result=structuredClone(base);
  delete result.confirm;delete result.note;
  for(const {level,mode,tier,v,kind,fx} of airRows(item,result)){
    delete mode.confirm;delete tier.note;
    Object.assign(mode,{preparationTime:fx.preparation,curseTiming:true});
    const note=[fx.note];
    if(kind==='cavar')note.push('Tempo para se enterrar por completo: '+fx.seconds+' s.');
    if(kind==='ponte eterea'){
      note.push('Ponte de '+fx.length+' m por '+fx.width+' m. '+(fx.load?'Carga de até '+fx.load+' kg.':'Carga livre.')+(fx.angle?' Ângulo de até '+fx.angle+'°.':''));
    }
    if(kind==='passo umbral'){
      delete mode.uses;delete mode.condition;delete mode.instant;
      const first={preparationTime:fx.preparation,curseTiming:true,moveCasterDistance:fx.limited?fx.range:Number.MAX_SAFE_INTEGER,
        duration:fx.seconds,unit:'seconds',shadowHop:'cast',variantLabel:'Evocar e saltar'};
      note.push((fx.limited?'Até '+fx.range+' m.':'Distância livre.')+' '+(fx.jumps?fx.jumps+' salto(s).':'Saltos livres durante o efeito.'));
      mode.note=note.join(' ');
      if(fx.jumps===1){Object.assign(mode,first,{instant:true});continue}
      if(fx.jumps)first.uses=fx.jumps-1;
      if(!fx.timed)first.condition='Até gastar os saltos';
      const held=item.actor?.effects?.find(e=>{
        const t=e.getFlag(MODULE_ID,'spellTimer');
        return !e.disabled&&!t?.expired&&t?.source===item.uuid&&t?.shadowHop?.level===Number(level);
      })?.getFlag(MODULE_ID,'spellTimer');
      mode.variants={start:first};
      if(held&&(held.remainingUses==null||held.remainingUses>0)){
        const suffix=held.remainingUses==null?'':' · restantes '+held.remainingUses;
        mode.variants.repeat={variantLabel:'Saltar novamente sem gastar Karma'+suffix,instant:true,preparationTime:0,
          curseTiming:true,freeActivation:true,moveCasterDistance:held.shadowHop.distance,shadowHop:'repeat'};
      }
      continue;
    }
    if(kind==='nuvem voadora'){
      for(const other of Object.values(tier.variants)){
        delete other.confirm;
        other.preparationTime=0;other.curseTiming=true;
      }
      mode.preparationTime=fx.preparation;
      mode.scenePointRange=fx.limited?fx.range:undefined;
      Object.assign(mode.flyingCloud,{people:fx.people,kg:fx.kg,speed:fx.travel,light:fx.light,factor:fx.factor,heavy:fx.heavy,delay:fx.delay,limited:fx.limited,range:fx.range});
      note.push(fx.people+' pessoa(s), '+fx.kg+' kg, '+fx.travel+' m por rodada. Sobrecarga por '+fx.delay+' rodada(s) até a primeira queda.');
    }
    if(kind==='levitacao')note.push('Movimento vertical de '+fx.vertical+' m por rodada, até '+fx.weight+' kg adicionais.');
    if(fx.focus)note.push('Manter concentração.');
    if(fx.height)note.push('Altura de até '+fx.height+' m.');
    if(fx.ground!=null)note.push(fx.ground?'Voo com a VB do solo.':'VB em voo '+fx.speed+'.');
    if(kind==='pocao de voo'){
      const p=mode.potion;
      mode.amountMax=fx.quantity;
      Object.assign(p,{label:fx.label,quantity:fx.quantity,price:fx.price,costPerBatch:fx.batch});
      Object.assign(p.effect,{speed:fx.ground?null:fx.speed,seconds:fx.seconds,rollFlightRM:fx.resistance,adjustVB:true,
        note:note.join(' ')+' Duração de '+fx.seconds+' s.'});
      mode.note=p.effect.note;
      continue;
    }
    mode.duration=fx.seconds;mode.unit='seconds';
    if(kind==='asas divinas'||kind==='voo'){
      mode.flightSpeed=fx.ground?null:fx.speed;
      mode.vbOverride=mode.flightSpeed;
    }
    if(kind==='asas divinas'){
      mode.wingFx={penalty:fx.penalty,radius:fx.radius,apply:fx.apply};
      note.push('Aura de '+fx.radius+' m, −'+fx.penalty+' coluna(s). '+airOptions[fx.apply]+'.');
    }
    if(kind==='voo'){
      mode.resolution=fx.resistance?'rm':'none';
      mode.maxTargets=fx.targets;
      mode.requireTargets=false;
      mode.touchFromEdge=fx.range<=1.5;mode.limitRange=fx.limited;
      mode.range=fx.limited?fx.range:undefined;
      mode.variantLabel=fx.ground?'VB do solo · '+fx.seconds+' s':'VB '+fx.speed+' · '+fx.seconds+' s';
    }
    if(v==='single'){mode.note=note.join(' ');delete mode.extraNote}
    else mode.extraNote=note.join(' ');
  }
  return result;
}
function airPanel(item,base){
  if(!base?.levels)return null;
  const rows=airRows(item,base);
  const kindIsHop=nameOf(item)==='passo umbral';
  const html=rows.map(({level,v,fx},i)=>{
    const fields=Object.entries(fx).map(([k,x])=>{
      const attr='data-air="'+k+'"';
      if(typeof x==='boolean')return '<label><input type="checkbox" '+attr+(x?' checked':'')+'> '+airLabels[k]+'</label>';
      const decimal=['range','vertical','height','weight','radius','price','travel','factor','heavy','kg','length','width','load','angle'].includes(k);
      const min=['seconds','speed','targets','quantity','people','delay'].includes(k)?1:['travel','kg','vertical','length','width'].includes(k)||kindIsHop&&k==='range'?0.01:0;
      const max=({light:100,angle:360,people:30,targets:100,quantity:1000})[k]??315360000;
      const control=k==='apply'?'<select '+attr+'>'+Object.entries(airOptions).map(([id,label])=>'<option value="'+id+'"'+(x===id?' selected':'')+'>'+label+'</option>').join('')+'</select>':
        typeof x==='string'?'<textarea '+attr+(k==='label'?' required':'')+'>'+esc(x)+'</textarea>':
        '<input '+attr+' type="number" step="'+(decimal?'any':'1')+'" min="'+min+'" max="'+max+'" required value="'+x+'">';
      return '<label>'+(k==='seconds'&&nameOf(item)==='cavar'?'Tempo para se enterrar (s)':airLabels[k])+control+'</label>';
    });
    const suffix=v==='rapido'?' · Voo rápido':v==='longo'?' · Voo prolongado':'';
    return '<details data-air-row="'+i+'"><summary>Nível '+level+suffix+'</summary>'+fields.join('')+'</details>';
  });
  return {family:'movement',html:'<fieldset data-rules><legend>Movimento e transporte · '+esc(item.name)+'</legend>'+html.join('')+'</fieldset>',
    bind(root){
      for(const el of root.querySelectorAll('[data-air-row]')){
        const get=k=>el.querySelector('[data-air="'+k+'"]');
        const refresh=()=>{
          if(get('timed')){
            const once=Number(get('jumps').value)===1;
            get('timed').closest('label').hidden=once;
            get('seconds').closest('label').hidden=once||!get('timed').checked;
          }
          if(get('speed'))get('speed').closest('label').hidden=get('ground').checked;
          if(get('range'))get('range').closest('label').hidden=!get('limited').checked;
        };
        el.addEventListener('change',refresh);refresh();
      }
    },
    collect(root){
      const data={};
      for(const [i,{level,v,fx}] of rows.entries()){
        const parent=root.querySelector('[data-air-row="'+i+'"]'),out={};
        for(const [k,x] of Object.entries(fx)){
          const el=parent.querySelector('[data-air="'+k+'"]');
          if(!el?.checkValidity()||k==='label'&&!el.value.trim())throw Error('Confira '+airLabels[k]+' no nível '+level+'.');
          out[k]=typeof x==='boolean'?el.checked:typeof x==='number'?el.valueAsNumber:el.value;
        }
        if(out.jumps===0&&!out.timed)throw Error('Indique uma duração para saltos ilimitados no nível '+level+'.');
        (data[level]??={})[v]=out;
      }
      return {['flags.'+MODULE_ID+'.airSettings']:data};
    }};
}

const titles=['encantamento musical','encantar arte','encantar focus','encantar objetos','icone sagrado','imbuir espirito','marca de guerra','perfeccionismo','perfeicao'];
const nameOf=item=>item.name.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/\s*\(cr\)$/,'').trim();
const activeSpells=['prolongamento','permanencia','quebra de encantos','notas encantadas','desestabilizacao mistica'];
const storageNames=['armadilha','armadilha sonora','encantamento','receptaculo','runas'];
const blessingNames=['bencao','azar'];
export const objectItem=item=>fxEnabled()&&item.type==='Magia'&&(dimensionItem(item)||transitItem(item)||phaseItem(item)||flightItem(item)||fieldEditable(item)||curseItem(item)||storageNames.includes(nameOf(item))||activeSpells.includes(nameOf(item))||titles.includes(nameOf(item))||blessingNames.includes(nameOf(item))||Boolean(item.getFlag(MODULE_ID,'blessingBase')));
const labels={duration:'Duração',unit:'Unidade',condition:'Condição de término',note:'Efeito do nível',extraNote:'Efeito da modalidade',confirm:'Condições a confirmar',recordSubject:'O que indicar ao evocar',
  bonus:'Bônus',absorption:'Absorção adicional',exclusive:'Uso exclusivo do criador',shift:'Graus de melhora',group:'Grupo',ef:'EF do ícone',hero:'EH concedida',gold:'Custo em ouro',days:'Dias de preparação',amount:'EH por rodada',rounds:'Rodadas do grito',allies:'Incluir aliados',fear:'Provocar medo',immunity:'Proteger contra medo',concentrate:'Exigir concentração',range:'Alcance (m)',hours:'Horas da pintura',karma:'Karma do focus',weight:'Peso total (kg)',height:'Altura (m)',count:'Quantidade de objetos',penalty:'Penalidade',delay:'Rodadas até ativar',effectDays:'Dias de efeito'};
const groups={art:'Arte',influence:'Influência',professional:'Influência ou Profissional',skill:'Qualquer habilidade',technique:'Habilidade ou técnica'};
const units={seconds:'Segundos',rounds:'Rodadas',minutes:'Minutos',hours:'Horas',days:'Dias'};
const esc=v=>foundry.utils.escapeHTML(String(v));
Object.assign(labels,{maxTargets:'Máximo de alvos',casterEHSacrifice:'EH gasta pelo evocador',combatBonus:'Bônus em colunas de ataque',temporaryHealth:'EH temporária por alvo',percent:'Dano da própria arma (%)',noAttack:'Impedir ataques',cough:'Interromper concentração e magias',difficulty:'Graus adicionais de dificuldade',resist:'Permitir Resistência à Magia',delayRounds:'Rodadas de evocação'});
Object.assign(labels,{enchantExtraRounds:'Rodadas adicionais',enchantFactor:'Multiplicador da duração',makePermanent:'Tornar permanente',breakLevel:'Nível máximo que pode desfazer',radius:'Raio (m)',kind:'Ajustar',sign:'Sentido',selected:'Somente alvos marcados'});
Object.assign(labels,{preparationTime:'Tempo de evocação (s)',cap:'Nível máximo do encanto guardado',uses:'Usos disponíveis',slots:'Magias que cabem no objeto',recharge:'Recarga após o último uso (s)',days:'Dias',months:'Meses de calendário',recordTriggerWords:'Palavras no gatilho',price:'Custo em moedas de ouro',limit:'Máximo de receptáculos',capacity:'Capacidade (0 usa a FA)',damage:'Dano',size:'Redução de tamanho',stealth:'Bônus de furtividade',recall:'Permitir chamar o objeto',spacing:'Distância entre runas (m)',scenePointRange:'Alcance do ponto (m)',pointConflictRange:'Distância entre armadilhas (m)',useRechargeSeconds:'Recarga (s)',recordLimit:'Limite de objetos ativos'});
Object.assign(labels,{contactSeconds:'Tempo de contato (s)',secondsPerKarma:'Segundos por ponto de Karma',contactRange:'Distância de contato (m)',lockHours:'Bloqueio após falha na RM (h)',wardRange:'Alcance da proteção (m)',typeLimit:'Limite por conteúdo (0 = livre)',onePerRound:'Limitar rompimento a um por rodada'});
function storageDefaults(name,tier,level){
  if(!['armadilha','encantamento'].includes(name)||tier.variants)return;
  const trap=name==='armadilha',text=tier.note??'';
  const counts=[...text.matchAll(/(\d+) magias? de nível(?: máximo)? (\d+)/gi)];
  const [slots,cap]=counts.length?counts[0].slice(1).map(Number):[1,trap?Number(text.match(/até (\d+) pontos/i)?.[1]??level):level];
  const uses=trap?tier.uses??1:Number(text.match(/(\d+) vez(?:es)? por dia/i)?.[1]??1);
  const spec={kind:trap?'trap':'inscription',cap,slots,uses,recharge:trap?tier.useRechargeSeconds??0:86400,days:tier.duration??0,months:0};
  const arm={storageAction:'arm',storageSpec:spec,variantLabel:'Preparar com magia da ficha',recordSubject:'Magia | Nível | Karma | Variante | Comando | Condição | Alcance em m',recordChars:500,shape:trap?'point':'self',scenePoint:trap,recordTrigger:trap};
  const trigger={variantLabel:'Disparar magia guardada',storageAction:'trigger',storageSpec:spec,shape:'targets',targetMode:'targets',minTargets:0,innatePower:true,recordSubject:'Código do preparo | Número da magia (opcional)',recordTrigger:false,confirm:''};
  tier.variants={registro:{...tier,variantLabel:'Registrar para resolver em mesa',uses, useRechargeSeconds:spec.recharge},arm,trigger};
  if(!trap)tier.variants.inscribe={...trigger,variantLabel:'Acrescentar magia ao objeto',storageAction:'inscribe',recordChars:500,recordSubject:'Código do preparo | Magia | Nível | Karma | Variante | Comando | Condição | Alcance em m'};
}
const special=['imbueSpirit','perfection','perfectionism','holyIcon','objectSpec','paintProfile','modulation'];
function defaults(item,base){
  if(!base?.levels)return null;
  const result=structuredClone(base),name=nameOf(item);
  for(const [k,level] of Object.entries(result.levels)){
    storageDefaults(name,level,Number(k));
    const index=Object.keys(result.levels).indexOf(k);
    for(const mode of Object.values(level.variants??{single:level})){
      if(storageNames.includes(name)){
        const prepare=mode.storageAction==='arm'||mode.runes?.mode==='fixed';
        mode.preparationTime??=prepare?Number(k)*3600:mode.storageAction==='create'?600:mode.storageAction||mode.runes?0:Number(k)*3600;
      }
      if(mode.storageAction==='arm'&&mode.storageSpec?.uses==null)mode.storageSpec={...mode.storageSpec,uses:1,recharge:0};
      if(mode.storageAction==='create')mode.storageSpec={...mode.storageSpec,price:3,capacity:0,limit:6};
      if(mode.storageAction==='create')mode.storageSpec.typeLimit=3;
      if(mode.storageAction==='beginCreature')mode.storageSpec={...mode.storageSpec,contactSeconds:60,contactRange:1.5};
      if(mode.storageAction==='beginKarma')mode.storageSpec={...mode.storageSpec,secondsPerKarma:15};
      if(mode.storageAction==='break')mode.storageSpec={...mode.storageSpec,onePerRound:true};
      if(mode.runes?.mode==='mobile')mode.runes={...mode.runes,lockHours:24,wardRange:2};
      if(mode.runes?.mode==='fixed')mode.runes={...mode.runes,uses:1,spacing:20};
      if(mode.enchantment==='break'||result.enchantment==='break')mode.breakLevel??=Number(k);
      if(name==='marca de guerra')mode.paintProfile=mode.warPaint==='cry'?{allies:false,immunity:false,fear:false,concentrate:false,...warPaintProfiles[k],range:15}:{hours:12};
      if(mode.holyIcon?.mode==='prepare')Object.assign(mode.holyIcon,{gold:50,days:30});
      if(mode.perfection)Object.assign(mode.perfection,{delay:3,effectDays:7});
      if(mode.imbueSpirit?.action==='apply')Object.assign(mode.imbueSpirit,{gold:Number(k),effectDays:30});
      if(titles.slice(0,4).includes(name)){
        mode.recordSubject??=result.recordSubject??'Objeto e música escolhidos';
        mode.objectSpec=name==='encantar focus'?{karma:2*Number(k)}:name==='encantar objetos'?{weight:[3,50,20,50,100,100][index]}:name==='encantamento musical'?{weight:[0.5,2,5,10,20,50][index],height:[0.1,0.5,0.5,1,1.5,2][index],count:[1,1,1,1,2,3][index],penalty:[0,-2,-4,-6,-8,-10][index]}:{};
      }
    }
  }
  return result;
}
function bindings(rule){
  const fields=[];
  if(rule.storageAction&&rule.storageSpec){
    for(const [key,v] of Object.entries(rule.storageSpec))if(key!=='kind'&&labels[key])fields.push(['storageSpec.'+key,v]);
  }
  if(rule.preparationTime!=null&&(rule.runes||rule.storageAction||rule.recordGroup==='encantamento'||rule.recordSubject==='Ilusão armazenada'))fields.push(['preparationTime',rule.preparationTime]);
  if(rule.runes)for(const [key,v] of Object.entries(rule.runes))if(key!=='mode'&&labels[key])fields.push(['runes.'+key,v]);
  if(rule.runes&&rule.range!=null)fields.push(['range',rule.range]);
  if(rule.storageAction==='arm'||(!rule.storageAction&&(rule.recordGroup==='encantamento'||rule.recordSubject==='Ilusão armazenada'))){
    for(const key of ['recordTriggerWords','scenePointRange','pointConflictRange','recordLimit',...(!rule.storageAction?['uses','useRechargeSeconds']:[])])if(rule[key]!=null)fields.push([key,rule[key]]);
  }
  for(const key of ['enchantExtraRounds','enchantFactor','makePermanent','breakLevel'])if(rule[key]!=null)fields.push([key,rule[key]]);
  if(rule.enchantment&&rule.range!=null)fields.push(['range',rule.range]);
  if(rule.blessing){
    fields.push(['range',rule.range],['maxTargets',rule.maxTargets],['casterEHSacrifice',rule.casterEHSacrifice??0]);
    for(const [key,attribute] of [['combatBonus','COMBAT'],['temporaryHealth','EH']])
      fields.push([key,rule.bonuses?.find(b=>b.attribute===attribute)?.value??0]);
  }
  if(rule.badLuck){
    const luck=rule.badLuck;
    fields.push(['range',rule.range],['badLuck.resist',luck.resist??true]);
    const keys=luck.mode==='combat'?['percent','penalty','noAttack']:['delayRounds','difficulty','cough'];
    for(const key of keys)fields.push(['badLuck.'+key,luck[key]??(key==='delayRounds'?2:0)]);
  }
  const ownTimer=rule.perfection||rule.imbueSpirit||rule.holyIcon||rule.paintProfile;
  for(const key of ['duration','unit','condition','note','extraNote','confirm','recordSubject']){
    if(ownTimer&&['duration','unit'].includes(key))continue;
    if(rule.badLuck&&key==='recordSubject')continue;
    if(rule[key]!=null)fields.push([key,rule[key]]);
  }
  for(const key of special)for(const [field,value] of Object.entries(rule[key]??{}))if(labels[field])fields.push([key+'.'+field,value]);
  return fields;
}
export function objectRule(item,base){
  if(dimensionItem(item))return dimensionRule(item,base);
  if(transitItem(item))return transitDefinition(item,base);
  if(phaseItem(item))return phaseDefinition(item,base);
  if(flightItem(item))return airDefinition(item,base);
  if(fieldEditable(item))return base;
  if(curseItem(item))return curseRule(item,base);
  const rule=defaults(item,item.getFlag(MODULE_ID,'blessingBase')??base);
  if(!rule)return base;
  const edits=item.getFlag(MODULE_ID,'objectEdits')??[];
  for(const row of edits){
    const level=rule.levels[row.level],mode=row.variant?level?.variants?.[row.variant]:level;
    if(!mode)continue;
    const merged={...rule,...level,...mode};
    for(const [path,original] of bindings(merged)){
      const [key,field]=path.split('.');
      const v=row.values?.[path]??(field?row.values?.[key]?.[field]:undefined);
      if(typeof v!==typeof original)continue;
      if(key==='combatBonus'||key==='temporaryHealth'){
        const attribute=key==='combatBonus'?'COMBAT':'EH';
        mode.bonuses=(mode.bonuses??merged.bonuses??[]).filter(b=>b.attribute!==attribute);
        if(v)mode.bonuses.push({attribute,value:v});
      }else if(field)mode[key]={...merged[key],...mode[key],[field]:v};else mode[key]=v;
    }
    if(mode.badLuck){
      mode.badLuck.note=mode.extraNote??mode.badLuck.note;
      mode.recordSubject=mode.badLuck.percent?'Nome da arma ou ataque físico do alvo.':null;
      mode.badLuck.combatLimitRounds=mode.unit==='rounds'?mode.duration:null;
    }
    if(mode.blessing)mode.combatLimitRounds=mode.unit==='rounds'?mode.duration:null;
  }
  return rule;
}
export function objectPanel(item,base){
  if(dimensionItem(item))return dimensionPanel(item,base);
  if(transitItem(item))return transitPanel(item,base);
  if(phaseItem(item))return phasePanel(item,base);
  if(flightItem(item))return airPanel(item,base);
  if(fieldEditable(item))return fieldPanel(item);
  if(curseItem(item))return cursePanel(item,base);
  const rule=objectRule(item,base);if(!rule)return null;
  const rows=[],parts=[];
  for(const [level,tier] of Object.entries(rule.levels))for(const [variant,mode] of Object.entries(tier.variants??{'':tier})){
    const fields=bindings({...rule,...tier,...mode}),idx=rows.length;
    rows.push({level,variant,fields});
    const controls=fields.map(([path,value],j)=>{
      const key=path.split('.').at(-1),attrs=`data-object-field="${j}"`;
      const choices=path==='modulation.kind'?{force:'Força de ataque',level:'Nível',cost:'Karma'}:path==='modulation.sign'?{1:'Ajudar','-1':'Prejudicar'}:path==='badLuck.percent'?{0:'Sem dano',25:'25%',50:'50%',75:'75%',100:'100%'}:path==='perfectionism.group'?groups:key==='unit'?units:null;
      const control=choices?`<select ${attrs}>${Object.entries(choices).map(([k,l])=>`<option value="${k}" ${k===String(value)?'selected':''}>${l}</option>`).join('')}</select>`:
        typeof value==='string'?`<textarea ${attrs}>${esc(value)}</textarea>`:typeof value==='boolean'?`<input type="checkbox" ${attrs} ${value?'checked':''}>`:
        `<input type="number" step="${['weight','height','range','contactRange','wardRange','enchantFactor','size','spacing','radius'].includes(key)?'any':'1'}" min="${key==='penalty'&&!path.startsWith('badLuck.')?-1000:['uses','slots','limit','cap','group','duration','breakLevel','enchantExtraRounds','count','rounds','effectDays','maxTargets'].includes(key)?1:0}" ${path==='runes.weight'?'max="1"':''} required value="${value}" ${attrs}>`;
      return `<label>${path==='imbueSpirit.group'?'Armas por ponto de EF':({'runes.weight':'Fração do peso retirada (0 a 1)','runes.size':'Redução de tamanho','runes.hours':'Duração das propriedades opcionais (h)'})[path]??labels[key]}${control}</label>`;
    }).join('');
    parts.push(`<details data-object-row="${idx}"><summary>Nível ${level}${variant?' · '+esc(mode.variantLabel??variant):''}</summary>${controls}</details>`);
  }
  const blessing=item.getFlag(MODULE_ID,'blessingBase')||blessingNames.includes(nameOf(item));
  return {family:'enchantment',html:'<fieldset><legend>'+(storageNames.includes(nameOf(item))?'Guardar magia ou preparar disparo':activeSpells.includes(nameOf(item))?'Alterar uma magia':blessing?'Bênçãos, marcas e maldições':'Encantar objetos e equipamentos')+'</legend>'+parts.join('')+'</fieldset>',collect(form){
    const edits=rows.map(({level,variant,fields},i)=>{
      const values={},parent=form.querySelector('[data-object-row="'+i+'"]');
      for(const input of parent.querySelectorAll('[data-object-field]')){
        const [path,original]=fields[Number(input.dataset.objectField)];
        const value=typeof original==='boolean'?input.checked:typeof original==='number'?Number(input.value):input.value;
        if((path==='enchantFactor'&&value<1&&!parent.querySelector('[data-object-field="'+fields.findIndex(([k])=>k==='makePermanent')+'"]')?.checked)||!input.checkValidity())throw Error('Confira o nível '+level+'.');
        const [key,field]=path.split('.');
        if(field)(values[key]??={})[field]=value;
        else values[key]=value;
      }
      return {level,variant,values};
    });
    return {['flags.'+MODULE_ID+'.objectEdits']:edits,...(blessing&&!item.getFlag(MODULE_ID,'blessingBase')?{['flags.'+MODULE_ID+'.blessingBase']:structuredClone(base)}:{})};
  }};
}
