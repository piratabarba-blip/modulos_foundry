const contacts={
  1:{words:2,gold:0,note:'Intuição sobre o assunto.'},
  3:{words:4,gold:10,note:'Resposta de sim ou não.'},
  5:{words:4,gold:18,note:'Resposta de uma palavra.'},
  7:{words:6,gold:23,note:'Resposta de até quatro palavras.'},
  9:{words:8,gold:30,note:'Resposta de até sete palavras.'}
};
const persistence={1:3,3:6,5:9,7:12,9:15};

export const bookMiracles=Object.freeze({
  'Contatos':{effect:['Evocação: instantânea no primeiro efeito, ritual nos demais. Alcance pessoal.',
    'O mestre transmite a resposta sobre fatos passados ou presentes. Pode haver interferência ou a entidade pode recusar.',
    ...Object.entries(contacts).map(([level,row])=>'Contatos '+level+': Até '+row.words+' palavras no assunto ou na pergunta. '+row.note+
      (row.gold?' Ritual de '+row.gold+' MO.':''))].join('<br>'),
    rule:{targetMode:'self',shape:'self',resolution:'none',instant:true,divination:true,
      recordSubject:'Assunto ou pergunta para a entidade',levels:Object.fromEntries(Object.entries(contacts).map(([level,row])=>[level,{
        recordWords:row.words,note:row.note,confirm:row.gold?'Confirme o ritual de '+row.gold+' MO.':undefined
      }]))}},
  'Persistência':{effect:['Evocação instantânea. Alcance pessoal. Duração de 1 uso.',
    'O sacerdote precisa ter nível na habilidade e já ter falhado, sem falha crítica. Aumente a dificuldade em dois graus por nova tentativa.',
    ...Object.entries(persistence).map(([level,bonus])=>'Persistência '+level+': +'+bonus+' colunas na segunda tentativa e na terceira, se cabível.')].join('<br>'),
    rule:{targetMode:'self',shape:'self',resolution:'none',instant:true,
      confirm:'Confirme que a primeira tentativa falhou sem verde e que a tarefa pode ser repetida.',
      recordSubject:'Habilidade | dificuldade da primeira tentativa de 1 (Rotineiro) a 7 (Impossível)',
      levels:Object.fromEntries(Object.entries(persistence).map(([level,bonus])=>[level,{persistenceBonus:bonus,note:'+'+bonus+' colunas.'}]))}}
});

