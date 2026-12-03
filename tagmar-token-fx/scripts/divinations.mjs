import {MODULE_ID} from './core.mjs';

function situationKey(subject) {
  return subject.normalize('NFD').replace(/\p{M}/gu,'').toLocaleLowerCase('pt-BR')
    .replace(/[^\p{L}\p{N}]+/gu,' ').trim();
}

export function pendingProphecy(actor,subject) {
  const key=situationKey(subject);
  if(!key)throw Error('Identifique a situação da Premonição.');
  const previous=actor.getFlag(MODULE_ID,'prophecyConsultations')??[];
  if(previous.includes(key))throw Error('Esta situação já foi consultada com Premonição.');
  return [...previous,key];
}

export function divinationBrief(rule,record,escape) {
  const subject=record?.subject?'<p><strong>'+escape(rule.recordSubject)+'</strong> '+escape(record.subject)+'</p>':'';
  const variant=rule.variantLabel?'<p><strong>Modalidade</strong> '+escape(rule.variantLabel)+'</p>':'';
  const trigger=record?.trigger?'<p><strong>'+escape(rule.recordTriggerLabel??'Condição')+'</strong> '+escape(record.trigger)+'</p>':'';
  return subject+variant+trigger+'<p>'+escape(rule.effectNote)+'</p>';
}