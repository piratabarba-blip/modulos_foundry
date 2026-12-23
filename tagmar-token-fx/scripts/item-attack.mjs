import {serenityColor} from './serenidade.mjs';
import {isAsh} from './toque-magma.mjs';
import {leadAttackPenalty} from './resistencia-fisica.mjs';
import {attackResult} from './cast-rules.mjs';
import {providentialTraining,providentialColor} from './providential.mjs';
import {penaltyTotal} from './resistance-penalties.mjs';
import {furorAttackRelief} from './furor-vigoroso.mjs';
const numeric=(value,label)=>{const n=Number(value);if(!Number.isFinite(n))throw Error(`Confira ${label} na ficha do ataque.`);return n;};

export function itemAttackColumn(item,target,{additionalPenalty=0,mastery}={}) {
  if(isAsh(item))throw Error(item.name+" virou cinzas após Toque de Magma.");
  const s=item.system,actor=item.actor.system;
  const magic=s.tipo===''||s.tipo==='MAG';
  const category=magic?'L':target.system.d_ativa?.categoria;
  if(!['L','M','P'].includes(category))throw Error('Categoria de defesa do alvo não configurada.');
  const training=providentialTraining(item,target);
  const override=item.getFlag?.('tagmar-token-fx','lycanthropyAttackLevel')??item.getFlag?.('tagmar-token-fx','incarnatedAttackLevel');
  let level=Number.isFinite(override)?override:training.trained&&Number(s.nivel)<=0?1:numeric(s.nivel,'o nível');
  if(Number.isFinite(mastery?.masteryLevel)){
    const cap=mastery.masteryCap?Math.max(level,numeric(actor.estagio,'o estágio')):Infinity;
    level=Math.min(cap,level+mastery.masteryLevel);
  }
  if(Number.isFinite(training.column))return training.column;
  if(!magic&&level<=0)return -7;
  const attribute=['AUR','FOR','AGI','PER'].includes(s.bonus)?numeric(actor.atributos?.[s.bonus],'o atributo de bônus'):0;
  const modifier=numeric(actor.inf_ataque?.bonus??0,'o bônus/penalidade');
  const timed=penaltyTotal(item.actor,'combat'),lead=leadAttackPenalty(item);
  const relief=furorAttackRelief(item.actor,Math.max(0,-modifier)+Math.max(0,timed)+Math.max(0,lead)+additionalPenalty);
  const total=level+attribute+training.bonus+relief+numeric(s.bonus_magico,'o ajuste de coluna')+numeric(s[`def_${category.toLowerCase()}`],'o ajuste L/M/P')
    +modifier-timed-lead;
  // Igual a rollCombate: magia direta usa L e não desconta defesa.
  return Math.max(-7,total-(magic?0:numeric(target.system.d_ativa.valor,'a defesa do alvo')));
}

export function itemAttackResult(item,target,table,die,columnAddition=0,{columnLimit=Infinity,damagePenalty=0,additionalPenalty=0,baseDamageOverride,secondStrike,mastery,primeColor}={}) {
  if(item.flags?.tagmarSync?.healTarget||item.flags?.tagmarSync?.healingMode)
    throw Error('Este item é de cura. Use o fluxo de cura da ficha; a automação de dano em área não aplica cura.');
  const total=Math.min(columnLimit,itemAttackColumn(item,target,{additionalPenalty,mastery})+columnAddition);
  const result=attackResult(table,total,die,0,primeColor);
  const providential=providentialColor(item,result.color);
  const serenity=serenityColor(item,providential),color=serenity.color;
  if(serenity.action)result.serenity=serenity;
  if(color!==result.color){
    const colors=['branco','amarelo','laranja','vermelho','azul','roxo','cinza'];
    result.percent=color==='cinza'||color==='branco'?0:result.percent+25*(colors.indexOf(color)-Math.max(0,colors.indexOf(result.color)));
    result.critical=color==='cinza';
    result.color=color;
  }
  if(secondStrike){
    const colors=['branco','amarelo','laranja','vermelho','azul','roxo','cinza'];
    const raw=result.color;
    const rank=raw==='verde'?0:Math.max(0,Math.min(raw==='cinza'?6:5,colors.indexOf(raw)+secondStrike.degree));
    result.color=colors[rank];
    result.critical=result.color==='cinza';
    result.percent=rank===0||result.critical?0:25*rank+50*Math.max(0,Math.trunc((total-result.column)/20));
  }
  const penalty=[25,50,75,100].find(n=>item.system.penalidade?.[`p${n}`])??0;
  const percent=result.critical||result.percent<=0?0:Math.max(0,result.percent-penalty-damagePenalty);
  let damage=0;
  if(percent>0){
    const values=item.system.dano;
    if(Number.isFinite(baseDamageOverride)){
      const flat=Number(values?.d100??0)-Number(item.system.dano_base?.d100??values?.d100??0);
      damage=Math.ceil(baseDamageOverride*percent/100)+flat;
    }else if(percent<=300)damage=numeric(values?.[`d${percent}`],`o dano de ${percent}%`);
    else damage=numeric(values?.d25,'o dano de 25%')+(percent/25-1)*(numeric(values?.d50,'o dano de 50%')-numeric(values?.d25,'o dano de 25%'));
  }
  return {...result,percent,damage:Math.max(0,damage),total};
}
