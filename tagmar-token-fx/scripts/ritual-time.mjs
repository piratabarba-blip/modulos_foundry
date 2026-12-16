import {fxEnabled} from './fx-enabled.mjs';
import {textOf} from './catalogue-spell-text.mjs';

const sorcererPotions=new Set(['da comunicação','da juventude','da maldição','da metamorfose','da restauração','da restauração (cr)','da viagem','das emoções','de projeção astral','de voo','do duplo','do hálito de dragão','do sono','do tamanho','do vigor','pele casca-rocha','pele cascarocha'].map(n=>'poção '+n));
export function preparationSeconds(item,level,rule={}){
  if(item?.type!=='Magia')return 0;
  const fx=item.flags?.['tagmar-token-fx'];
  if(fx?.copiedSpell&&Number.isSafeInteger(fx.replayTime)&&fx.replayTime>=0)return fx.replayTime;
  if(rule?.antiSubject&&!rule.curseTiming)return 0;
  if(fxEnabled() && rule?.tattooTradition?.seconds!=null)return 0;
  if(Number.isSafeInteger(rule?.preparationTime)&&(rule.preparationTime>0||rule.preparationTime===0&&(rule.curseTiming===true||rule.storageAction||rule.runes||rule.recordGroup==='encantamento'||rule.recordSubject==='Ilusão armazenada')))return rule.preparationTime;
  const plain=textOf(item.system.efeito?.trim()||item.system.descricao).join(' ').replace(/&([aeiou])(?:acute|circ|tilde|grave);/gi,'$1').replace(/&ccedil;/gi,'c').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
  const note=(rule?.note??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
  const header=plain.match(/evocacao\s*:\s*([^:]{0,75})/i)?.[1]??'';
  const selected=note.match(/evocacao\s*(?:de\s+|:\s*)?(ritual\b[^.;,]{0,38}|instantanea|\d+\s+(?:rodadas?|horas?|minutos?|dias?))/)?.[1];
  const timing=selected??header;

  if(rule?.useKey==='armadura-musgos'&&/ritual.{0,60}(?:1|uma) hora/.test(plain))return 3600;
  if(sorcererPotions.has(item.name.trim().normalize('NFC').toLocaleLowerCase('pt-BR')))return 3600;
  if(!/^ritual\b/.test(timing))return 0;
  const fixed=timing.match(/^ritual\s*(?:\(\s*|de\s+)(\d+)\s*(rodada|minuto|hora|dia)s?\b/);
  if(fixed&&!/por\s+nivel/.test(timing))return Number(fixed[1])*({rodada:15,minuto:60,hora:3600,dia:86400})[fixed[2]];
  return (Number.isSafeInteger(level)&&level>0?level:1)*3600;
}
export function preparationLabel(seconds){
  if(seconds%3600===0)return (seconds/3600)+' h';
  if(seconds%60===0)return(seconds/60)+' min';
  return seconds+' s';
}