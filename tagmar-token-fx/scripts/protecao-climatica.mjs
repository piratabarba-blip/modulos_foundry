import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';
import {SPELL_UNITS} from './cast-rules.mjs';

const collapseSeconds=()=>5*SPELL_UNITS.rounds;
const flag=`flags.${MODULE_ID}.spellTimer`;

export function checkClimateTemperature(value){
  if(typeof value!=='number'||!Number.isFinite(value)||value<-273.15)
    throw Error('Informe uma temperatura válida em °C.');
  return value;
}

export function climateExposure(protection,temperature){
  if(temperature===undefined)return protection;
  checkClimateTemperature(temperature);
  const outside=protection.min!==null&&(temperature<protection.min||temperature>protection.max);
  return {...protection,temperature,collapsing:protection.collapsing||outside};
}

export function configureClimateCast(config,temperature){
  config.climateProtection=climateExposure(config.climateProtection,temperature);
  if(config.climateProtection.collapsing){
    config.duration=collapseSeconds();
    config.unit='seconds';
  }
}

export function climateDetail(protection){
  if(!protection||protection.temperature===undefined)return '';
  const status=protection.collapsing?' · proteção em colapso':' · dentro da faixa protegida';
  return protection.temperature+' °C'+status;
}

export async function updateClimateTemperature(actor,effect,temperature){
  const timer=effect?.getFlag(MODULE_ID,'spellTimer');
  const now=timer?.clock==='world'?game.time.worldTime:calendarNow(game);
  if(!game.user.isGM||effect?.parent!==actor||effect.disabled||timer?.expired||
      !timer?.climateProtection||!Number.isFinite(now)||!Number.isFinite(timer.endsAt)||now>=timer.endsAt)
    throw Error('A proteção climática expirou ou não está disponível.');
  const previous=timer.climateProtection,next=climateExposure(previous,temperature);
  const update={[`${flag}.climateProtection`]:next};
  if(next.collapsing&&!previous.collapsing){
    const duration=Math.min(timer.endsAt-now,collapseSeconds());
    Object.assign(update,{[`${flag}.endsAt`]:now+duration,
      'duration.startTime':game.time.worldTime,'duration.seconds':duration});
  }
  await effect.update(update);
}
