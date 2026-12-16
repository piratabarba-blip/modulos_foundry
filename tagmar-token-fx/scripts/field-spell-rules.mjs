import {fxEnabled} from './fx-enabled.mjs';
import {spellStartLevel} from './spell-start-level.mjs';
import {copiedLevels} from './magia-copiada.mjs';
import {MODULE_ID} from './core.mjs';
import {demonSpell} from './reserva-demoniaca.mjs';
import {spellFingerprint} from './catalogue-spell-text.mjs';

const ink = {1:{
  id:'ink-map',label:'Posicionar nuvem de tinta',target:'map',
  radius:1,seconds:60,weakAfter:30,cooldown:225,negative:true,strength:'strong',count:1,innate:true,
  note:'Em combate aquático. Escuridão total por duas rodadas e parcial por mais duas. Aguarde 15 rodadas para usar de novo.'
}};

const dark = {
  1:[1,150,false], 3:[3,450,false], 4:[1,150,true],
  5:[10,600,false], 6:[3,450,true], 7:[50,3600,false],
  8:[10,600,true], 9:[300,36000,false], 10:[30,3600,true]
};
const standard = {
  1:[5,150,0], 2:[2.5,150,0], 4:[5,600,30],
  6:[10,3600,60], 8:[10,86400,150], 10:[15,2592000,300]
};
const bright={1:[2,1,3600,0],2:[3,2,10800,0],4:[5,3,21600,0],6:[7,3,43200,30],8:[10,5,64800,60],10:[10,5,86400,90]};
const shadow = {
  1:[1,4,600,1,75,0,2], 2:[1,8,1800,3,150,0,3],
  4:[2,12,3600,1,225,30,4], 6:[2,16,7200,3,300,60,5],
  8:[3,20,14400,10,375,150,6], 10:[3,30,28800,30,450,300,7]
};

function definition(item, includeDisabled) {
  if (item.type !== 'Magia' || (!includeDisabled && item.getFlag(MODULE_ID,'customSpellRule') === true)) return null;
  const name = String(item.name).trim().normalize('NFC').toLocaleLowerCase('pt-BR');
  const description = String(item.system.efeito ?? '').replace(/<[^>]*>/g,' ').replace(/&nbsp;/gi,' ').replace(/\s+/g,' ').normalize('NFC');
  if(name==='jato de tinta'&&spellFingerprint(item.system.efeito?.trim()||item.system.descricao)==='729:e5a994c7f83ca5bd')return ink;
  if(demonSpell(item)?.key==='escuridão')return dark;
  if (name === 'escuridão' && /30\s*metros/i.test(description) && /escuridão parcial/i.test(description)) return dark;
  if (name !== 'manipulação de luz') return null;
  if(lab()&&item.getFlag(MODULE_ID,'fieldTemplate')==='bright')return bright;
  if(lab()&&item.getFlag(MODULE_ID,'fieldTemplate')==='standard')return standard;
  if(lab()&&spellFingerprint(item.system.efeito?.trim()||item.system.descricao)==='1535:79c78b4fba12eaf6')return bright;
  if (/focos? de luz tênue/i.test(description) && /luz forte/i.test(description)) return shadow;
  if (/noite sem estrelas/i.test(description) && /diâmetro/i.test(description)) return standard;
  return null;
}

export const isInnateField = item => definition(item,false)===ink;

export function fieldTiers(item, includeDisabled = false) {
  const rules = definition(item,includeDisabled);
  const demon=rules===dark?demonSpell(item):null;
  const first=spellStartLevel(item);
  if(demon)return demon.level>=first?[demon.level]:[];
  const copies=copiedLevels(item);
  return rules ? Object.keys(rules).map(Number).filter(level => level>=first&&(copies?copies.includes(level):rules===ink||level<=Number(item.system.nivel))) : null;
}


// A mesma descrição de modalidade alimenta o editor, a janela e a resolução.
const lab=()=>fxEnabled();
export const fieldEditable=item=>lab()&&/^(?:manipulação de luz|escuridão|jato de tinta)$/iu.test(item.name.trim().normalize('NFC'))&&!item.getFlag(MODULE_ID,'blessingBase')&&Boolean(definition(item,false));
const title={light:'Luz',dark:'Escuridão',focus:'Luz tênue',strong:'Luz forte',flash:'Explosão de luz',ink:'Nuvem de tinta'};
function profiles(rules,level){
  level=Number(level);
  const entry=rules[level];
  if(!entry)return {};
  if(rules===ink)return {ink:{radius:entry.radius,seconds:entry.seconds,weakAfter:entry.weakAfter,cooldown:entry.cooldown,
    limitRange:false,range:1,strong:true,negative:true,fixedRadius:false,note:'A mesa decide se o ambiente favorece a tinta.'}};
  const common={limitRange:true,range:30,fixedRadius:false,onMap:true,onToken:true,rmToken:true,
    strong:true,negative:false,excludeSelf:false,excludeFriends:false,note:''};
  const zone={combat:0,skills:0,autoPenalty:false,blind:0,loseAction:0,fright:0};
  if(rules===dark){
    const [radius,seconds,total]=entry;
    return {dark:{...common,...zone,radius,seconds,negative:true,strong:total,note:'A mesa avalia as ações que dependem de visão.'}};
  }
  if(rules===standard){
    const [radius,seconds,blind]=entry;
    return {[level===2?'dark':'light']:{...common,range:20,fixedRadius:true,radius,seconds,strong:level>2,
      negative:level===2,rmToken:false,eyes:blind>0,rmEyes:true,resistantLight:true,blind,partial:true,
      fright:level===10?150:0,note:level===10?'Luz do dia. O mestre escolhe quem sente medo.':''}};
  }
  if(rules===bright){
    const [clear,dim,seconds,blind]=entry;
    const range=level<=2?1:level<=6?5:10;
    const light={...common,range,clear,radius:clear+dim,seconds,rmToken:false};
    return {light,...(blind?{flash:{limitRange:true,range,radius:level===6?10:15,
      fixedRadius:true,rmArea:true,blind,fright:level===10?150:0,excludeSelf:true,excludeFriends:false,
      note:'O mestre avalia quem pode ver o clarão.'}}:{})};
  }
  const [count,focusRadius,focusSeconds,radius,seconds,blind,penalty]=entry;
  return {
    focus:{...common,count,radius:focusRadius,seconds:focusSeconds,strong:false},
    strong:{...common,...zone,radius,seconds,blind,loseAction:blind?15:0,combat:-penalty,skills:-penalty,
      autoPenalty:false,fright:level===10?150:0,note:'A mesa avalia as ações que dependem de visão.'},
    dark:{...common,...zone,radius,seconds,negative:true,strong:level>=4,note:'A mesa avalia as ações que dependem de visão.'}
  };
}

const labels={onMap:'Permitir posicionar no mapa',onToken:'Permitir acompanhar um token',
  rmToken:'Testar RM ao vincular ao token',rmArea:'Testar a RM de cada atingido',
  radius:'Raio total em metros',clear:'Raio de luz plena em metros',fixedRadius:'Usar sempre o raio total',
  range:'Alcance em metros',limitRange:'Limitar alcance',seconds:'Duração em segundos',
  negative:'Criar escuridão',strong:'Intensidade forte ou escuridão total',count:'Máximo de focos no mapa',
  eyes:'Permitir mirar nos olhos',rmEyes:'Testar RM ao mirar nos olhos',resistantLight:'Se resistir, manter luz no ponto',
  partial:'Cegueira parcial (aviso, sem bloquear visão)',blind:'Cegueira em segundos (0 desliga)',
  weakAfter:'Enfraquecer após quantos segundos (0 desliga)',cooldown:'Recarga em segundos (0 desliga)',
  excludeSelf:'Poupar evocador',excludeFriends:'Poupar companheiros',loseAction:'Aviso de perda de ação em segundos (0 desliga)',
  combat:'Ajuste de combate em colunas',skills:'Ajuste de habilidades em colunas',
  autoPenalty:'Aplicar os ajustes na ficha enquanto estiver na área, após a cegueira',
  fright:'Medo em segundos (referência para o mestre)',note:'Orientação à mesa'};
const order=Object.keys(labels);
function validate(p){
  if(p.onMap===false&&!p.onToken&&!p.eyes)throw Error('Escolha ao menos uma forma de posicionar o efeito.');
  if(p.clear!=null&&p.clear>p.radius)throw Error('O raio pleno não pode ultrapassar o raio total.');
  if(p.weakAfter&&p.weakAfter>=p.seconds)throw Error('O enfraquecimento deve ocorrer antes do fim.');
}
const flagOf=rules=>rules===bright?'fieldBrightEdits':'fieldEdits';
function readProfiles(item,rules,level){
  const data=profiles(rules,level),saved=item.getFlag(MODULE_ID,flagOf(rules))?.[level];
  for(const [id,p] of Object.entries(data)){
    for(const [k,x] of Object.entries(p)){
      const value=saved?.[id]?.[k];
      if(typeof value===typeof x&&(typeof x!=='number'||Number.isFinite(value)))p[k]=value;
    }
  }
  return data;
}
export function fieldPanel(item){
  const rules=definition(item,false);
  if(rules===standard||rules===bright){
    const choices={standard:makePanel(item,standard),bright:makePanel(item,bright)};
    const active=rules===bright?'bright':'standard';
    const container=(root,id)=>root.querySelector('[data-field-version="'+id+'"]');
    return {family:'perception',levels:rules,
      html:'<label>Versão da luz<select data-field-template><option value="standard" '+(active==='standard'?'selected':'')+'>Luz, escuridão e olhos</option><option value="bright" '+(active==='bright'?'selected':'')+'>Luz plena, penumbra e explosão</option></select></label>'+
        Object.entries(choices).map(([id,panel])=>'<fieldset data-field-version="'+id+'"'+(active===id?'':' hidden disabled')+'>'+panel.html+'</fieldset>').join(''),
      bind(root){
        const selector=root.querySelector('[data-field-template]');
        const refresh=()=>{for(const id in choices){
          const el=container(root,id);
          el.hidden=el.disabled=selector.value!==id;el.style.display=el.hidden?'none':'';
        }};
        for(const id in choices)choices[id].bind(container(root,id));
        selector.addEventListener('change',refresh);refresh();
      },
      collect(root){
        const id=root.querySelector('[data-field-template]').value;
        return {...choices[id].collect(container(root,id)),['flags.'+MODULE_ID+'.fieldTemplate']:id};
      }};
  }
  return makePanel(item,rules);
}
function makePanel(item,rules){
  if(!rules)return null;
  const escape=v=>foundry.utils.escapeHTML(String(v));
  const levels=Object.keys(rules);
  const rows=[];
  const html=levels.map(level=>{
    const groups=Object.entries(readProfiles(item,rules,level)).map(([id,p])=>{
      const index=rows.push({level,id,p})-1;
      const inputs=order.filter(k=>Object.hasOwn(p,k)).map(k=>{
        const v=p[k],key='data-field-opt="'+k+'"';
        if(typeof v==='boolean')return '<label><input type="checkbox" '+key+(v?' checked':'')+'> '+labels[k]+'</label>';
        const metric=['clear','range','radius'].includes(k);
        const min=k==='combat'||k==='skills'?-100:k==='radius'?0.01:k==='seconds'||k==='count'?1:0;
        const max=k==='count'?30:min===-100?100:31536000;
        const input=typeof v==='string'?'<textarea '+key+'>'+escape(v)+'</textarea>':
          '<input type="number" '+key+' required min="'+min+'" max="'+max+'" step="'+(metric?'any':'1')+'" value="'+v+'">';
        return '<label>'+labels[k]+input+'</label>';
      });
      return '<fieldset data-field-row="'+index+'"><legend>'+title[id]+'</legend>'+inputs.join('')+'</fieldset>';
    });
    return '<details><summary>Nível '+level+'</summary>'+groups.join('')+'</details>';
  });
  return {family:'perception',levels:rules,html:'<fieldset data-rules><legend>Configuração da magia · Luz e escuridão</legend>'+html.join('')+'</fieldset>',
    bind(root){
      for(const box of root.querySelectorAll('[data-field-row]')){
        const field=k=>box.querySelector('[data-field-opt="'+k+'"]');
        const show=(k,visible)=>{const label=field(k)?.closest('label');if(label)label.hidden=!visible};
        const refresh=()=>{
          show('range',field('limitRange').checked);
          show('count',field('onMap')?.checked);
          show('rmToken',field('onToken')?.checked);
          if(field('eyes')){
            for(const k of ['rmEyes','blind','partial'])show(k,field('eyes').checked);
            show('resistantLight',field('eyes').checked&&field('rmEyes').checked);
          }
        };
        box.addEventListener('change',refresh);refresh();
      }
    },
    collect(root){
      const data={};
      for(const [index,{level,id,p}] of rows.entries()){
        const box=root.querySelector('[data-field-row="'+index+'"]'),out={};
        for(const [k,v] of Object.entries(p)){
          const f=box.querySelector('[data-field-opt="'+k+'"]');
          if(!f||!f.checkValidity())throw Error('Confira '+labels[k]+' no nível '+level+'.');
          out[k]=typeof v==='boolean'?f.checked:typeof v==='number'?f.valueAsNumber:f.value;
        }
        validate(out);(data[level]??={})[id]=out;
      }
      return {['flags.'+MODULE_ID+'.'+flagOf(rules)]:data};
    }};
}

export function fieldChoices(item,level){
  if(!lab())return originalChoices(item,level);
  const rules=definition(item,false);
  if(!rules?.[level])return [];
  const rows=[];
  for(const [id,p] of Object.entries(readProfiles(item,rules,level))){
    validate(p);
    const base={...p,effect:id,range:p.limitRange?p.range:undefined,strength:p.strong?'strong':'weak',
      note:[p.note,p.negative?(p.strong?'Escuridão total.':'Escuridão parcial.'):'',
        p.fright?'Medo a critério do mestre por '+p.fright+' s.':'',
        p.combat||p.skills?(p.autoPenalty?'Ajuste na área':'Ajuste situacional')+' de combate '+p.combat+' e habilidades '+p.skills+'.':''].filter(Boolean).join(' '),
      ...(rules===dark&&demonSpell(item)?{demonBudget:demonSpell(item)}:{})};
    if(rules===ink){rows.push({...base,id:'ink-map',label:'Posicionar nuvem de tinta',target:'map',innate:true,count:1});continue}
    if(id==='flash'){
      rows.push({...base,id:'flash-map',label:'Explosão de luz',target:'map',burst:true,count:1});
      continue;
    }
    const regular={...base,resistantLight:false,blind:p.eyes!=null?0:p.blind};
    if(p.onMap)rows.push({...regular,id:id+'-map',label:title[id]+' no mapa',target:'map',count:p.count??1});
    if(p.onToken)rows.push({...regular,id:id+'-token',label:title[id]+' em um token',target:'token',count:1,resistance:p.rmToken});
    if(p.eyes)rows.push({...base,id:id+'-eyes',label:'Luz nos olhos de uma criatura',target:'eyes',count:1,resistance:p.rmEyes});
  }
  return rows;
}

function originalChoices(item, level) {
  const rules = definition(item,false), entry = rules?.[level];
  if (!entry) return [];
  const location = (effect, target, label) => ({effect,target,label,id:effect+'-'+target});
  const pairs = (effect,label) => [location(effect,'map',label+' no mapa'),location(effect,'token',label+' em um token')];

  if (rules === ink) return [entry];
  if (rules === dark) {
    const [radius,seconds,total] = entry;
    const demon=demonSpell(item);
    return pairs('dark','Escuridão').map(choice => ({
      ...choice,radius,seconds,range:30,negative:true,...(demon?{demonBudget:demon}:{}),strength:total?'strong':'weak',
      resistance:choice.target==='token',count:1,
      note:total?'Escuridão total. Consulte a regra para efeitos da visão.':'Escuridão parcial. Consulte a regra para efeitos da visão.'
    }));
  }
  if (rules === standard) {
    const [radius,seconds,blind] = entry;
    const choices = level===2 ? pairs('dark','Escuridão') : pairs('light','Luz');
    if (blind) choices.push(location('light','eyes','Luz nos olhos de uma criatura'));
    return choices.map(choice => ({
      ...choice,radius,seconds,range:20,fixedRadius:true,negative:level===2,strength:level<=2?'weak':'strong',count:1,
      resistance:choice.target==='eyes',blind:choice.target==='eyes'?blind:0,
      resistantLight:choice.target==='eyes',
      note:level===10?'Luz do dia. Consulte a regra para a reação de certos mortos-vivos.':''
    }));
  }

  const [count,focusRadius,focusSeconds,radius,seconds,blind,penalty] = entry;
  return [...pairs('focus','Luz tênue'),...pairs('strong','Luz forte'),...pairs('dark','Escuridão')].map(choice => {
    const focus = choice.effect==='focus', negative = choice.effect==='dark';
    return {
      ...choice,range:30,radius:focus?focusRadius:radius,seconds:focus?focusSeconds:seconds,negative,
      strength:focus||(negative&&level<4)?'weak':'strong',resistance:choice.target==='token',
      count:focus&&choice.target==='map'?count:1,
      note:focus?'Foco de luz tênue.':negative?'Consulte a regra para efeitos da visão.':
        'Luz forte. Confira a penalidade situacional de '+penalty+' colunas'+(blind?' após a cegueira por '+(blind/15)+' rodadas, com perda da próxima ação.':'.')+(level===10?' Consulte a regra para a reação de certos mortos-vivos.':'')
    };
  });
}

