import {fxEnabled} from './fx-enabled.mjs';
const moduleId='tagmar-token-fx';
export function drainedEnergy(eh,ef,maximum,order='hero'){
  const bodyFirst=order==='body'||order==='onlyBody';
  const first=Math.max(0,Math.min(bodyFirst?ef:eh,maximum));
  const second=order.startsWith('only')?0:Math.max(0,Math.min(bodyFirst?eh:ef,maximum-first));
  return bodyFirst?[second,first]:[first,second];
}
const damageNames=new Set(["ataque infernal","ataque telecinético","disparo de vácuo","raio elétrico","relâmpagos","toque gélido","dardos de gelo","feixes incandescentes","enfraquecer espírito","espírito das feras","explosão mística","irradiar dardos","lança elemental","legião de almas","raio sagrado","energia infernal","energia primordial","hálito flamejante","onda destrutiva","cataclisma","estremecer","imolação","pó putrefante 1xd","fogo divino","meteoros","putrefação","ataque térmico","passagem vital","aura de maldade e morte","canção do tormento","desafio de honra","dreno de vida","movimento estragado","olhar assustador","desidratação","toque ácido","julgamento de cruine","dentro do verme","dreno de energia vital","reciprocidade","morte anunciada","arma flamejante","bastão de luz","cuspir projétil","flecha divina","garra de dragão","lâmina de luz","lança de éter","presença intimidadora","rugido aterrorizante","reminiscência","lâmina de mana","aniquilação","segredo das fadas","bruma ilusória","chuva ácida","chuva estelar","enxame de pragas","erva daninha","granizo","inferno","auxílio natural","bruma dos derrotados","bruma nociva","campo de trevas","ruído","ruído extenuante","muralha de espinhos","muralha elemental","pentagrama","heptagrama","dreno de mana","esfera infernal","manipulação infernal","piromanipulação","cristalização","armadilha natural","marca do caçador","arma de ganis","membros metálicos","poção do hálito de dragão","segredos da fogueira","arma de platina","parede de espinhos","sagração","aura venenosa","garras","pele ígnea","verão","aeromanipulação","controle climático","avatar do sol"]);
export const laboratoryDamageItem=item=>fxEnabled() &&
  (Boolean(item.getFlag(moduleId,'origemListaDano'))||
    (item.type==='Magia'&&!item.getFlag(moduleId,'editorDamageTest')&&!item.getFlag(moduleId,'damageDraft')&&
    damageNames.has(String(item.name??'').normalize('NFC').toLowerCase().trim().replace(/\s*\(cr\)$/,''))));

const torment={1:-1,2:-2,4:-3,6:-4,8:-5,10:-6},challenge={1:-2,3:-3,5:-4,7:-6,9:-8,10:-10};
export const movements={near:'Aproximar-se da referência',cast:'Evocar magia',ranged:'Ataque à distância',melee:'Ataque corpo a corpo',walk:'Deslocar-se na rodada',custom:'Movimento combinado na mesa'};
const defaultMovement={1:'near',2:'cast',4:'ranged',6:'melee',8:'walk',10:'custom'};
const specialNames=new Set(['ataque infernal','canção do tormento','desafio de honra','olhar assustador','movimento estragado','aura de maldade e morte','dreno de vida',"desidratação","toque ácido","julgamento de cruine","dentro do verme","dreno de energia vital","reciprocidade","morte anunciada","arma flamejante","bastão de luz","cuspir projétil","flecha divina","garra de dragão","lâmina de luz","lança de éter","presença intimidadora","rugido aterrorizante","reminiscência","lâmina de mana","aniquilação","segredo das fadas","bruma ilusória","chuva ácida","chuva estelar","enxame de pragas","erva daninha","granizo","inferno","auxílio natural","bruma dos derrotados","bruma nociva","campo de trevas","ruído","ruído extenuante","muralha de espinhos","muralha elemental","pentagrama","heptagrama","dreno de mana","esfera infernal","manipulação infernal","piromanipulação","cristalização","armadilha natural","marca do caçador","arma de ganis","membros metálicos","poção do hálito de dragão","segredos da fogueira","arma de platina","parede de espinhos","sagração","aura venenosa","garras","pele ígnea","verão","aeromanipulação","controle climático","avatar do sol"]);
export function damageDefaults(name,base){
  if(!base?.levels||!specialNames.has(name))return base;
  const result=structuredClone(base);
  if(name==='ataque infernal'){
    delete result.confirm;
    result.note='A energia adere quando o ataque atinge a EF ou causa pelo menos 100% na EH. Para acertos menores, faça o teste configurado. Só vale a penalidade do maior nível. A mesa resolve o socorro e a hemorragia se a EF ficar negativa.';
    const effects={11:[5,1,5],13:[7,2,3],15:[9,2,5],17:[9,4,3],20:[9,3,5]};
    for(const [n,level] of Object.entries(result.levels)){
      const [actionLoss,bleedEF,rounds]=effects[n]??[0,0,1];
      delete level.note;
      level.afterHit={kind:'infernal',adhesion:true,secondaryTest:'rm',actionLoss,bleedEF,rounds,
        bodyLoss:Number(n)>=17?1:0,bodyTiming:Number(n)===20?'end':'now',offenseReminder:Number(n)===20};
    }
    return result;
  }
  if(name==='cristalização'){delete result.duration;delete result.unit}
  if(name==='piromanipulação'){delete result.duration;delete result.unit;delete result.distance}
  if(base.ganisWeapon||name==='membros metálicos'){delete result.duration;delete result.unit;delete result.range}
  if(base.primordialSpheres){delete result.duration;delete result.unit}
  const recurring=base.followDarkField||base.periodicDamageMode;
  if(recurring){
    delete result.resolution;delete result.includeCaster;delete result.areaNoRM;
    delete result.repeatRM;delete result.repeatDamage;delete result.directEF;
    if(base.followDarkField)result.livingOnly=false;
  }
  const climatic=Object.values(result.levels).every(r=>r.weatherField);
  const zoneFields=['range','duration','unit','distance','amountMin','amountMax'];
  if(climatic)for(const k of zoneFields)delete result[k];
  const equipment=Object.values(result.levels).every(r=>r.armament?.attacks);
  if(name==='presença intimidadora'||name==='rugido aterrorizante'){
    delete result.range;delete result.zeroEH;delete result.targetMode;
  }
  if(name==='reminiscência'){delete result.distance;delete result.areaMarked}
  if(equipment||name==='lâmina de mana'||name==='morte anunciada'){delete result.duration;delete result.unit}
  for(const [level,row] of Object.entries(result.levels)){
    if(name==='presença intimidadora'||name==='rugido aterrorizante'){
      row.targetMode=name==='presença intimidadora'?'targets':base.targetMode;
      row.range=base.range;row.unlimitedRange=false;row.zeroEH={...base.zeroEH};
    }
    if(name==='reminiscência'){
      row.distance=base.distance;row.areaMarked??=base.areaMarked;
      row.mental={costEH:Number(level)*3,traumaTurns:5,askTrauma:row.mental?.ask==='trauma',...row.mental};
    }
    if(name==='lâmina de mana'){
      row.duration=base.duration;row.unit=base.unit;
      for(const v of Object.values(row.variants))if(v.manaBlade.kind==='create')v.manaBlade.bonusDamage='AUR';
    }
    if(name==='segredo das fadas'){
      const n=Number(level);
      row.raySettings={rayLimit:3,redDamage:n,resistedDamage:50,orangeTurns:Math.ceil(n/2),yellowPenalty:Math.ceil(n/2),greenPenalty:Math.ceil(n/3),bluePenalty:Math.ceil(n/3),indigoMeters:n/2,fallThreshold:1.5,violetTurns:Math.ceil(n/4),colorTurns:10};
    }
    if(name==='aniquilação'){
      for(const [key,v] of Object.entries(row.variants)){
        if(key==='wave'){v.includeCaster=false;continue}
        v.damage??=row.damage;v.range=2;v.unlimitedRange=true;
      }
      delete row.damage;
    }
    if(recurring){
      row.repeatRM=true;
      row.resolution='rm';
      if(base.followDarkField){row.directEF=true;row.repeatDamage=true;}
      else{
        row.includeCaster=base.includeCaster===true;
        row.areaNoRM=base.areaNoRM===true;
        row.periodicDamageMode=base.periodicDamageMode;
        if(name==='bruma nociva')row.fogPenalty=level==='1'?1:1+Number(level)/2;
      }
    }
    if(base.primordialSpheres)Object.assign(row,{duration:base.duration,unit:base.unit,primordialSpheres:{
      sphereCount:3,sphereKarma:4,sphereLimit:40,sphereRange:10,sphereMax:100,fusionBonus:4,
      allowCounter:Number(level)%2===1,oncePerTarget:true,sphereAttack:0,sphereCounter:0
    }});
    if(name==='piromanipulação'){
      row.pyromancy.pyroTime=base.duration;
      row.pyromancy.pyroPoints=12;
      row.distance=base.distance;
    }
    if(name==='dreno de mana'){
      row.drainValues={drainCap:row.variants.prepare.manaDrain.cap,rounds:row.duration,contactTurns:2,contactReach:1,efRatio:10};
      delete row.duration;delete row.unit;
    }
    if(name==='manipulação infernal'){
      row.hellValues={...row.variants.evoke.infernalManipulation,range:row.variants.attack.range,wallCost:2,sulfurDays:5};
    }
    if(name==='esfera infernal')Object.assign(row.variants.create.infernalSphere,{chargeStep:3,chargeRange:1,chargeRadius:1,chargeDamage:1,chargeColumn:1});
    if(name==='cristalização'){
      row.crystalTime=base.duration;row.crystalVolume=({1:100,3:300,5:500,7:800,9:1000})[level];
      Object.assign(row.variants.creature,{livingOnly:false,crystalThreshold:3,crystalDays:5});
    }
    if(row.naturalTrap){
      row.naturalTrap.trapStatus=row.naturalTrap.status;
      row.naturalTrap.triggerPercent=50;
    }
    if(row.hunterProfile){
      const h=row.hunterProfile;
      Object.assign(h,{unlimitedRange:h.range==null,range:h.range??10000,readyTurns:row.variants.preparar.duration,
        initialRF:level==='11',combatPain:level!=='11',dailyLimit:true,
        painInterval:level==='16'?1:2,painCount:level==='16'?3:level==='20'?12:0,
        painDamage:level==='16'?3:level==='20'?4:0,painEvery:level==='20'?2:1,painRF:level==='20'});
    }
    if(base.ganisWeapon){
      row.duration=base.duration;row.unit=base.unit;
      for(const v of Object.values(row.variants)){
        const a=v.armament.attacks[0],[hit100,hit75,hit50,hit25]=a.damage;
        Object.assign(a,{hit100,hit75,hit50,hit25,bonusDamage:'none',inheritReach:true,range:2,unlimitedRange:false});
      }
    }
    if(name==='membros metálicos'){
      row.metalValues={rounds:base.duration,range:base.range,unlimitedRange:false,releaseTurns:1,
        ...(level==='10'?{metalEF:50,metalAgility:-3}:
         {metalReach:2,metal100:0,metal75:0,metal50:0,metal25:0,...(level==='1'?{climbAdjustment:3}:{})})};
    }
    if(name==='poção do hálito de dragão'){
      const p=row.variants.fogo.potion;
      row.breathValues={bottles:p.quantity,componentPrice:p.price,damage:p.effect.damage,maxTargets:p.effect.maxTargets,
        range:4,unlimitedRange:false,spacing:3,halfCircle:true};
      delete row.amountMin;delete row.amountMax;
    }
    if(name==='segredos da fogueira'){
      if(row.campfire?.mode==='powder')Object.assign(row.campfire,{powderCost:1,powderMinutes:60,powderYield:3});
      else{
        row.flameTime={delayRounds:1,rounds:4,flameReach:row.scenePointRange};
        for(const v of row.variants?Object.values(row.variants):[row]){
          const fx=v.campfire;
          if(fx.damage)Object.assign(fx,{singleFlame:level==='6',flameWidth:0.75,spareFriends:true});
        }
      }
    }
    if(name==='arma de platina'){
      const [hit100,metalKg]=({1:[20,1],5:[28,3],7:[36,5],9:[44,7],10:[60,10]})[level];
      Object.assign(row,{ganisWeapon:true,metalKg,preparation:11520,armament:{attacks:[{
        material:'platina',element:'holy',inheritReach:true,unlimitedRange:false,range:2,bonusDamage:'none',
        hit100,hit75:hit100*0.75,hit50:hit100/2,hit25:hit100/4
      }]}});
    }
    if(name==='parede de espinhos'){
      const [distance,crossDamage]=({1:[4,10],2:[8,12],4:[12,16],6:[16,20],8:[20,25],10:[24,30]})[level];
      Object.assign(row,{range:50,distance,shape:'ray',targetMode:'placed-area',scenePoint:true,preparation:3,
        wallValues:{wallHeight:2,wallDepth:2,crossDamage,escapePenalty:3,ef:1},variants:{}});
      for(const [shape,variantLabel] of Object.entries({line:'Reta',curve:'Curva',circle:'Círculo'}))
        row.variants[shape]={variantLabel,spellWall:{shape,element:'thorn',crossing:0}};
    }
    if(name==='sagração'){
      const rank=Math.floor(+level/2);
      row.preparation=+level*240;
      row.ritualLimit=3;
      for(const [k,v] of Object.entries(row.variants)){
        const fx=v.sanctify={kind:k};
        if(k==='arma')fx.sacredColumn=rank;
        if(k==='solo')Object.assign(fx,{radius:({1:10,2:20,4:40,6:80,8:160,10:240})[level],fleeDays:1,soilRM:true});
        if(k==='protecao')Object.assign(fx,{sacredArmor:+level,sacredDefense:rank-1});
        if(k==='focus')fx.sacredFocus=+level+1;
        if(k==='milagre')Object.assign(fx,{miracleCap:+level,miracleUses:1});
        if(k.startsWith('agua'))Object.assign(fx,{waterEF:1,waterEH:4,waterRM:1});
      }
    }
    if(name==='aura venenosa'){
      const loss=({1:1,3:2,5:4,7:6,9:7})[level];
      row.venomAura={venomRank:(+level+1)/2,venomLoss:loss,resistLoss:+level>=5?loss:0,
        venomEF:+level===9?5:0,venomStun:+level===9?1:0,venomTurns:0,venomSave:true};
    }
    if(name==='garras'){
      const max=({1:8,3:12,5:16,7:20,9:20})[level];
      row.claw={clawL:3,clawM:0,clawP:-3,clawAttr:'AGI',bonusDamage:'FOR',clawDifficulty:2,
        hit100:max,hit75:max*3/4,hit50:max/2,hit25:max/4,retractClaw:[1,5,9].includes(+level),
        range:1,unlimitedRange:false,shootClaw:+level===9,shootDistance:25,regrowTurns:1,
        onceInFight:true,dropWeapon:+level===5,dropMeters:3,clawFall:+level===1,
        clawStun:[1,7,9].includes(+level)?1:0,clawLoss:({1:0,3:2,5:3,7:4,9:4})[level],
        clawTurns:+level===7?1:2};
    }
    if(name==='pele ígnea'||name==='verão'){
      const skin=name==='pele ígnea',n=+level;
      const area=skin?(n===9?3:1):({1:2,3:10,5:20,7:30,9:50})[n];
      row.distance=area;
      row.weatherField={kind:'winter',editedWeather:true,summer:true,heatSkin:skin,preparation:skin?n:2,
        penalty:skin?(n===9?6:n===7?4:0):(n===9?5:n===5?3:0),heatEH:skin?0:n-1,heatEF:n===9?1:0,
        heatPulse:!skin&&[5,9].includes(n),spareCaster:true,rollRF:!skin,marked:'normal',stopOnMove:false,
        ...(skin?{heatRadius:1,naturalFire:true,lavaDelay:4,igniteCost:n>=3?1:0,igniteTime:n>=3?6:0,
          coldExtra:n>=3?25:0,fireShield:n>=5?50:0,fireGain:n>=5?25:0}:
          {fireGain:n===7?50:0,waterLoss:n===9?50:0})};
      if(skin&&n>=7)row.variants={hot:{variantLabel:'Emitir calor'},calm:{variantLabel:'Temperatura confortável',calmHeat:true}};
    }
    if(name==='aeromanipulação'){
      const n=+level;
      row.airControl={windReach:20,windLift:30,windHold:100,freeWind:false,
        windLoss:n===3?2:[5,7].includes(n)?5:0,stopArrows:[3,5,7].includes(n),windSafe:n===7?6:0,
        windRanged:n===7,windCaster:n===3,windObjects:n===10?4:0,windWeight:2,windDamage:8};
    }
    if(name==='controle climático'){
      const n=+level,i=[1,2,4,6,8,10].indexOf(n);
      row.preparation=3;
      row.climateFx={climateSteps:i+1,climateKm:10,climateReach:20,freeWind:false,climateDelay:3,
        lightningMax:[16,20,28,32,36,40][i],iceMax:[8,8,16,20,24,32][i],sunMax:[16,16,20,28,32,40][i],
        windThrow:15,windFall:3,windLift:[20,20,40,60,90,150][i],windHold:[60,60,120,180,270,450][i]};
    }
    if(name==='avatar do sol'){
      const n=+level,[attr,solarTech,power,solarEH]=({11:[1,2,1,25],13:[2,4,1,40],15:[2,6,2,60],17:[3,8,3,80],19:[4,12,3,110],20:[4,15,4,140],25:[4,20,5,170]})[level];
      row.solar={solarAttr:attr,solarDef:attr,solarTech,solarEH,solarRM:10,solarFear:true,
        solar100:4*power,solar75:3*power,solar50:2*power,solar25:power,solarBanish:n===25?15:n>=17?8:0,
        solarRadiance:n===25?25:n===20?15:0,solarRadius:n===25?20:5,solarPulse:n===20,solarRange:true};
      if(n>=20)row.variants=solarChoices();
    }
    if(row.soundField){
      const sound=row.soundField;
      if(sound.kind==='noise')Object.assign(sound,{noiseRadius:15,stunTime:1,noiseFactor:2});
      else{
        Object.assign(sound,{noiseRadius:8,noiseTime:row.duration,vbLoss:sound.penalty,earBonus:2,hearingFactor:1,restMinutes:120,repeatCost:3});
        delete row.duration;delete row.unit;
      }
    }
    if(name==='muralha de espinhos'||name==='muralha elemental'){
      const {ef,crossing}=Object.values(row.variants)[0].spellWall;
      row.wallValues={ef,crossing,wallHeight:6,wallDepth:3};
      row.range=base.range;delete result.range;
    }
    if(climatic){
      for(const k of zoneFields)if(base[k]!=null)row[k]??=base[k];
      const w=row.weatherField;
      w.editedWeather=true;
      if(row.amountMax!=null){delete row.distance;delete w.maxRadius}
      if(w.kind==='hail')Object.assign(w,{hailPenalty:2,spareCaster:true});
      if(w.kind==='starfall')w.raySize=4;
      if(w.kind==='weeds')Object.assign(w,{removeTurns:2,burnTurns:2});
      if(['illusory-fog','nature-aid'].includes(w.kind))w.rollRM=true;
      if(['illusory-fog','acid','inferno'].includes(w.kind))w.spareCaster=false;
    }
    if(equipment){
      row.duration??=base.duration;row.unit??=base.unit;
      for(const a of row.armament.attacks){
        const [hit100,hit75,hit50,hit25]=a.damage;
        a.bonusDamage??='none';
        if(a.spit)Object.assign(a.spit,{pierceEF:3,pierceLength:2,piercePercent:75});
        if(a.dragonGrip)a.dragonGrip.mentalGrip??=a.dragonGrip.level>=9;
        a.unlimitedRange??=false;
        Object.assign(a,{hit100,hit75,hit50,hit25});
      }
    }
    if(name==='morte anunciada'){
      row.duration??=base.duration;row.unit='rounds';
      row.deathPronouncement.penaltyTurns??=5;
    }
    if(name==='reciprocidade')row.reciprocitySettings={echoHero:+level>=7,echoBody:+level>=9,venomLimit:+level>=5?4:+level>=3?2:1,diseaseLimit:+level>=3?100:3};
    if(name==='canção do tormento'||name==='desafio de honra'){
      const song=name==='canção do tormento';
      row.combatModifier??=(song?torment:challenge)[level]??0;
      if(song)row.zeroEH={...result.zeroEH,wakeByDamage:true};
      else row.zeroEH={...result.zeroEH,conditionStatus:'stunned'};
    }
    if(name==='dentro do verme')Object.assign(row,{moveColumn:-3,escapeCrush:25,escapeCut:20,closeMin:2,closeMax:3});
    if(name==='desidratação')row.referenceKg=level==='1'?5:row.variants.criatura.damage*10;
    if(name==='dreno de energia vital')row.stygianDrain={ef:2,eh:1};
    if(name==='julgamento de cruine')for(const v of Object.values(row.variants)){
      v.cruineJudgement.lossPercent=100*v.cruineJudgement.loss;
      v.cruineJudgement.ashes=level==='20';
    }
    if(row.frighteningGaze)row.frighteningGaze={gazeBonus:2,gazeRadius:4,gazeLoss:4,...row.frighteningGaze};
    if(name==='movimento estragado')row.movementHarm={triggerMove:defaultMovement[level]??'custom',moveDamage:level==='10'?30:15,
      moveMeters:level==='1'?3:level==='8'?2:0,...row.movementHarm};
    if(name==='aura de maldade e morte')row.stygianAura={fearTurns:10,tormentRange:20,tormentLoss:20,tormentModifier:-5,tormentTurns:20,tranceTurns:5};
    if(name==='dreno de vida')row.fisDrain??=level==='9'?2:level==='7'?1:0;
  }
  if(name==='canção do tormento'||name==='desafio de honra')delete result.zeroEH;
  return result;
}
const labels={
  drainValues:'Dreno de Mana',drainCap:'Limite por rodada',contactTurns:'Prazo do contato (rodadas)',contactReach:'Alcance a partir da borda (m)',efRatio:'Karma por EF',
  hellValues:'Energia infernal',quota:'Energia por rodada',wallCost:'Custo por cerco',sulfurDays:'Cheiro de enxofre (dias, zero desativa)',
  infernalSphere:'Esfera',chargeStep:'EF por acerto após falha na RM',chargeRange:'Alcance por ponto (m)',chargeRadius:'Raio por ponto (m)',chargeDamage:'Dano por ponto',chargeColumn:'Coluna por ponto',
  pyromancy:'Chama',pyroTime:'Rodadas',pyroPoints:'Máximo de pontos da forma',direct:'Dano direto na EF',create:'Pode criar fogo',
  primordialSpheres:'Esferas',sphereCount:'Quantidade',sphereKarma:'Dano por Karma',sphereLimit:'Dano máximo por esfera',sphereRange:'Metros por nível na ficha',sphereMax:'Alcance máximo (m)',fusionBonus:'Dano por esfera adicional',allowCounter:'Permitir contrapor golpe',oncePerTarget:'Uma ação por alvo a cada rodada',sphereAttack:'Ajuste da coluna de ataque',sphereCounter:'Ajuste da coluna ao contrapor',
  crystalTime:'Duração (rodadas)',crystalVolume:'Volume (ml)',crystalPulse:'Dano de EF por falha na RF',crystalThreshold:'Falhas para necrose (zero desativa)',crystalDays:'Prazo para cura (dias)',
  naturalTrap:'Armadilha',trapStatus:'Condição',triggerPercent:'Acerto mínimo para efeitos adicionais (%)',conditionSeconds:'Duração da condição (segundos)',penaltyDays:'Duração da penalidade (dias)',trapped:'Manter preso após disparar',
  hunterProfile:'Cicatriz',readyTurns:'Preparo (rodadas)',immediate:'Perda imediata de EF',initialRF:'RF inicial para o grito de dor',
  combatPain:'Penalizar também o combate',dailyLimit:'Uma reativação bem-sucedida por dia',painInterval:'Intervalo entre pulsos (horas)',painCount:'Máximo de pulsos (zero desativa)',painEvery:'Perder EF a cada quantos pulsos',painDamage:'Perda de EF',painRF:'RF contra desmaio a cada pulso',
  inheritReach:'Usar o alcance do item de referência',metalValues:'Transformação',releaseTurns:'Rodadas até desfazer',metalEF:'EF temporária por região',metalAgility:'Ajuste de AGI com corpo inteiro',
  metalReach:'Alcance da forma (m)',metal100:'Ajuste ao dano de 100%',metal75:'Ajuste ao dano de 75%',metal50:'Ajuste ao dano de 50%',metal25:'Ajuste ao dano de 25%',climbAdjustment:'Bônus ao escalar com os dedos',
  breathValues:'Rajada',bottles:'Frascos por lote',componentPrice:'Custo por nível em M.P.',halfCircle:'Concentrar alvos no mesmo semicírculo',
  pierceEF:'Perda adicional de EF por perfuração',pierceLength:'Alcance atrás do alvo (m)',piercePercent:'Dano nos alvos atrás (%)',
  flameTime:'Figura',campfire:'Fogueira',powderCost:'Minerais (M.P.)',powderMinutes:'Minutos de preparo',powderYield:'Punhados por preparo',delayRounds:'Rodadas até aparecer',flameReach:'Alcance até o fogo (m)',
  floor:'Resultado mínimo em Influência (0 verde, 1 branco, 2 amarelo, 3 laranja, 4 vermelho, 5 azul, 6 roxo, 7 cinza)',singleFlame:'Atacar um alvo marcado',flameWidth:'Raio do trajeto (m)',spareFriends:'Poupar aliados no trajeto',
  metalKg:'Platina para o ritual (kg)',crossDamage:'Dano se atravessar após falhar',escapePenalty:'Penalidade de Escapar',
  ritualLimit:'Itens simultâneos (zero sem limite)',sacredColumn:'Bônus da arma',sacredDefense:'Defesa',sacredArmor:'Absorção',sacredFocus:'Fócus',fleeDays:'Dias de fuga',soilRM:'Testar RM ao entrar',miracleCap:'Nível máximo do milagre',miracleUses:'Usos do milagre',waterEF:'Dano na EF',waterEH:'Dano na EH',waterRM:'Penalidade de RM',
  venomAura:'Revide da aura',venomRank:'Tipo de veneno',venomLoss:'Penalidade de combate e habilidades',resistLoss:'Penalidade de RF e RM',venomEF:'Dano na EF',venomStun:'Paralisia (rodadas)',venomTurns:'Duração do veneno (rodadas, zero até a mesa encerrar)',venomSave:'Testar RM do agressor',
  claw:'Garras',clawL:'Coluna L',clawM:'Coluna M',clawP:'Coluna P',clawAttr:'Somar à coluna',clawDifficulty:'Dificuldade manual (níveis, a critério da mesa)',
  retractClaw:'Permitir retração em mesa',shootClaw:'Criar também o disparo',shootDistance:'Alcance do disparo (m)',regrowTurns:'Regeneração após disparo (rodadas, lembrete)',
  onceInFight:'Extra uma vez por alvo no combate',dropWeapon:'Oferecer desarme em vez da penalidade',dropMeters:'Distância do desarme (m)',clawFall:'Queda',clawStun:'Rodadas perdidas',clawLoss:'Penalidade após o golpe',clawTurns:'Duração da penalidade (rodadas)',
  heatEH:'Perda de EH',heatEF:'Perda de EF',heatPulse:'Repetir o dano por rodada',rollRF:'RF reduz a penalidade à metade',stopOnMove:'Encerrar ao se mover',marked:'Ajuste para alvos marcados',
  heatRadius:'Raio da penalidade dentro da área (m)',naturalFire:'Imunidade ao fogo natural',lavaDelay:'Demora para incandescência (rodadas, mesa)',
  igniteCost:'Karma para incendiar (mesa)',igniteTime:'Contato para incendiar (rodadas, mesa)',coldExtra:'Dano de gelo recebido a mais (%)',fireShield:'Redução de fogo mágico (%)',
  fireGain:'Bônus de dano de fogo (%)',waterLoss:'Redução de dano de água (%)',
  airControl:'Vento',windReach:'Alcance do vento (m)',windLift:'Carga de referência (kg)',windHold:'Contenção de referência (kg)',freeWind:'Alcance livre para ataques',
  windLoss:'Penalidade de ataque',windSafe:'Raio protegido (m)',windRanged:'Penalizar também à distância',windCaster:'Penalizar saída pela barreira',
  stopArrows:'Desviar projéteis comuns',windObjects:'Objetos disponíveis (zero desativa)',windWeight:'Peso por objeto (kg)',windDamage:'Dano máximo por objeto',
  climateFx:'Fenômenos',climateSteps:'Passos do clima',climateKm:'Raio do clima (km)',climateReach:'Alcance dos fenômenos (m)',climateDelay:'Intervalo em rodadas (zero livre)',
  lightningMax:'Tempestade · dano máximo',iceMax:'Nevasca · dano máximo',sunMax:'Calor · dano máximo',windThrow:'Tornado · arremesso (m)',windFall:'Tornado · recuo (m)',
  solar:'Avatar do Sol',solarAttr:'Ajuste em cada atributo',solarDef:'Defesa',solarTech:'Técnicas de combate',solarEH:'EH temporária',solarRM:'RM contra origem não divina (mesa)',solarFear:'Imunidade a medo',
  solar100:'Dano adicional a 100%',solar75:'Dano adicional a 75%',solar50:'Dano adicional a 50%',solar25:'Dano adicional a 25%',solarBanish:'Estágio de banimento (mesa)',
  solarRadiance:'Dano de irradiação',solarRadius:'Raio de irradiação (m)',solarPulse:'Repetir a cada rodada',solarRange:'Limitar ao raio',
  soundField:'Som',noiseRadius:'Raio em metros (máximo para Ruído)',stunTime:'Paralisia ao falhar na RF (rodadas)',noiseFactor:'Multiplicar penalidade para ouvidos sensíveis por',
  noiseTime:'Duração em rodadas',vbLoss:'Penalidade de VB',earBonus:'Bônus de RF com ouvidos tapados',hearingFactor:'Dano por ponto em Escutar',restMinutes:'Intervalo de recuperação (minutos)',repeatCost:'Multiplicar Karma ao repetir antes do intervalo por',
  wallValues:'Muralha',crossing:'Perda de EF ao atravessar',wallHeight:'Altura (m)',wallDepth:'Espessura (m)',
  fogPenalty:'Penalidade de visão e audição',areaNoRM:'Dispensar RM ao entrar',periodicDamageMode:'Onde descontar o dano por rodada',
  exposed:'Colunas para atacar a vítima',blindFight:'Combate às cegas',rollRM:'Rolar RM',spareCaster:'Poupar evocador',physical:'Testar RF para evitar penalidade',hailPenalty:'Penalidade em testes físicos e combate',
  preparation:'Preparo (rodadas)',raySize:'Metros de tamanho por raio',senses:'Penalidade nos sentidos',armor:'Absorção perdida por rodada',disease:'Testar doença',cling:'Esporos aderentes',removeTurns:'Rodadas para retirar por rodada exposta',burnTurns:'Rodadas até queimar',
  raySettings:'Efeitos das cores',rayLimit:'Raios diferentes por alvo',redDamage:'Vermelho · dano',orangeTurns:'Laranja · fuga (rodadas)',yellowPenalty:'Amarelo · penalidade de iniciativa',greenPenalty:'Verde · penalidade de defesa',bluePenalty:'Azul · penalidade nos testes',indigoMeters:'Anil · empurrão (m)',fallThreshold:'Anil · queda acima de (m)',violetTurns:'Violeta · atordoamento (rodadas)',colorTurns:'Amarelo, verde e azul · duração (rodadas)',
  withoutEH:'Aplicar também em alvo sem EH',costEH:'Custo em EH para o evocador',askTrauma:'Marcar quem tem trauma extremo',traumaTurns:'Rodadas sem combater por trauma extremo (0 para ignorar)',
  manaBlade:'Equipamento de mana',weapons:'Quantidade de itens',armament:'Equipamento conjurado',columnFromEffect:'Usar nível do efeito como coluna',totalFromSpell:'Usar total da magia como coluna',consumeOnHit:'Encerrar no acerto',
  unlimitedRange:'Alcance livre',magicBonus:'Bônus mágico',bonusDamage:'Somar atributo ao dano',resistance:'Resistência à Magia',mentalGrip:'Controle mental sem gastar ação',shots:'Disparos por rodada',limit:'Limite',strength:'Força da garra',centimetres:'Tamanho (cm)',hit100:'Dano a 100%',hit75:'Dano a 75%',hit50:'Dano a 50%',hit25:'Dano a 25%',
  deathPronouncement:'Ao ferir o alvo',penaltyTurns:'Duração da penalidade (rodadas)',reciprocitySettings:'O que transmitir',echoHero:'Dano na EH',echoBody:'Dano na EF',venomLimit:'Veneno até o tipo (0 para nenhum)',diseaseLimit:'Doença até o grau (0 para nenhuma)',
  referenceKg:'Peso de referência na mesa (kg)',moveColumn:'Ajuste de movimento na mesa',escapeCrush:'EF para escapar com esmagamento',escapeCut:'EF para escapar com corte ou perfuração',closeMin:'Fechamento da fissura (mínimo em rodadas)',closeMax:'Fechamento da fissura (máximo em rodadas)',
  stygianDrain:'Energia transferida',cruineJudgement:'Veredicto',lossPercent:'Perda de atributos, RM e energias (%)',ashes:'Reduzir a cinzas em vez de aplicar a perda percentual',
  fisDrain:'Físico drenado',wakeByDamage:'Encerrar o transe ao sofrer dano',zeroEH:'Ao esgotar a EH',
  movementHarm:'Movimento que causa dano',triggerMove:'Quando aplicar',moveDamage:'Dano por ocorrência',moveMeters:'Distância de referência (m, 0 para ignorar)',
  frighteningGaze:'Olhar',gazeBonus:'Colunas para atacar a vítima',block:'Impedir ataque ao evocador',proximity:'Perder EH por proximidade',gazeRadius:'Distância mínima (m)',gazeLoss:'Perda de EH no fim do turno',
  stygianAura:'Medo e Tormento',fearTurns:'Medo (rodadas)',tormentRange:'Alcance do Tormento (m, 0 para livre)',tormentLoss:'Perda de EH pelo Tormento',tormentModifier:'Colunas de combate e habilidades',tormentTurns:'Tormento (rodadas)',tranceTurns:'Transe ao esgotar a EH (rodadas, 0 para desativar)',
  range:'Alcance (m)',damage:'Dano',distance:'Raio ou comprimento (m)',duration:'Duração',
  maxTargets:'Máximo de alvos',minTargets:'Mínimo de alvos',amountMin:'Valor mínimo',amountMax:'Valor máximo',
  lifeDrain:'Pontos de vida drenados',amount:'Quantidade',interval:'Intervalo',remaining:'Repetições',
  width:'Largura (m)',angle:'Ângulo',max:'Máximo',bonus:'Bônus',penalty:'Penalidade',
  resistedDamage:'Dano ao resistir (%)',fixedForce:'Força de ataque',powerUses:'Usos',
  afterHit:'Efeito após o acerto',weatherField:'Campo climático',auraElemental:'Aura elemental',
  protectionPool:'Proteção',affliction:'Dano contínuo',damageElement:'Tipo de dano',resolution:'Como se resolve',
  rounds:'Rodadas',repeatDamage:'Repetir dano',repeatRM:'Repetir resistência',includeCaster:'Incluir evocador',
  unit:'Unidade de duração',directEF:'Dano direto na EF',
  secondaryRF:'Resistência física adicional',donorRange:'Distância mínima do doador (m, 0 para livre)',donorBonus:'Dano por ponto de Karma absorvido',sharedAttackRoll:'Uma rolagem para toda a área',areaMarked:'Atingir somente os alvos marcados na área',
  primordialStun:'Atordoamento após falha na RM (rodadas)',primordialBlind:'Cegueira ao olhar para o clarão (rodadas, 0 para desativar)',
  addAuraToDamage:'Somar Aura ao dano',objectDamage:'Dano apenas aos equipamentos',volleyCount:'Quantidade de dardos',volleyBonus:'Bônus por dardo extra no mesmo alvo',
  drainPercent:'EH recebida (% do dano máximo)',excessHours:'Duração da EH excedente (h)',fleeRounds:'Rodadas de fuga',
  initial:'Alvos iniciais',chain:'Encadear novos alvos',lineThroughTargets:'Atingir alvos no trajeto',columnFromKnown:'Usar nível conhecido como coluna',
  targetMode:'Como se usa',beamCount:'Quantidade de feixes',fairyRays:'Quantidade de raios',
  damagePenalty:'Penalidade de dano',damageDegree:'Grau de dano',selfDamage:'Dano no evocador',
  baseDamageEFPercent:'Dano básico na EF (%)',ehLoss:'Perda de EH',ehLossDemon:'Perda de EH em demônios',
  vitalFactor:'Fator de energia vital',spiritDrain:'Dreno de espírito',casterDuration:'Duração para o evocador',
  combatLimitRounds:'Limite de rodadas em combate',conditionSeconds:'Duração da condição (segundos)',
  coneBaseRadius:'Raio da base do cone (m)',splashRadius:'Raio do dano secundário (m)',
  impactDistance:'Distância de impacto',impactWeight:'Peso de impacto',maxRadius:'Raio máximo',
  length:'Comprimento',spacing:'Espaçamento',targets:'Alvos',quantity:'Quantidade',uses:'Usos',
  force:'Força',column:'Coluna',ef:'EF',eh:'EH',EH:'EH',damageDegree:'Grau de dano',
  combatModifier:'Modificador de combate',skillModifier:'Modificador de habilidade',
  defenseAdjustment:'Ajuste de defesa',skillPenalty:'Penalidade de habilidade',combatPenalty:'Penalidade de combate',
  initiativeModifier:'Modificador de iniciativa',hours:'Horas',percent:'Porcentagem',
  speed:'Velocidade',donorLimit:'Limite de doadores',difficulty:'Dificuldade',powerLevel:'Nível do poder'
};
Object.assign(labels,{drainOrder:'Retirar primeiro',drainDestination:'Destino da energia',drainHours:'Duração da energia recebida (h)',corrosionRounds:'Rodadas de corrosão',secondaryTest:'Teste após o acerto',zoneTrigger:'Quando causa dano',outerPercent:'Dano na faixa externa (%)',middlePercent:'Dano entre 40% e 60% do raio (%)',innerPercent:'Dano entre 20% e 40% do raio (%)'});
Object.assign(labels,{adhesion:'Aplicar o efeito secundário',actionLoss:'Penalidade em combate e habilidades',bleedEF:'Dano na EF por rodada',bodyLoss:'Perda de Físico',bodyTiming:'Quando reduzir o Físico',offenseReminder:'Lembrar a mesa sobre ações ofensivas'});
const choices={
  bodyTiming:{now:'Ao aderir, até Quebra de Encantos',end:'Ao terminar, até recomprar o atributo'},
  clawAttr:{AGI:'Agilidade',FOR:'Força',AUR:'Aura',PER:'Percepção',none:'Nenhum'},
  marked:{normal:'Normal',double:'Penalidade dobrada',bonus:'Converter em bônus',ignore:'Sem penalidade'},
  trapStatus:{stun:'Atordoamento',unconscious:'Desmaio'},
  bonusDamage:{none:'Nenhum',AUR:'Aura',FOR:'Força',AGI:'Agilidade',FIS:'Físico'},
  periodicDamageMode:{eh:'Somente EH',toxic:'EH ou EF ao esgotar a EH','direct-ef':'Direto na EF'},
  triggerMove:movements,
  targetMode:{'opposing-area-lowest':'Inimigos de menor estágio na área',targets:'Alvos selecionados','placed-area':'Área marcada no mapa','source-area':'Ao redor do evocador','oriented-area':'Mirar uma direção',self:'Sobre o evocador'},
  mode:{area:'Marcar o ponto de uma explosão',single:'Selecionar um alvo',multiple:'Selecionar vários alvos'},
  element:{fire:'Fogo',cold:'Gelo/frio',acid:'Ácido',lightning:'Eletricidade',earth:'Terra',air:'Ar',water:'Água'},
  drainOrder:{hero:'EH e depois EF',body:'EF e depois EH',onlyHero:'Somente EH',onlyBody:'Somente EF'},
  drainDestination:{caster:'Recuperar no evocador',discard:'Somente retirar do alvo'},
  secondaryTest:{rf:'Resistência Física',rm:'Resistência à Magia',none:'Automático'},
  zoneTrigger:{round:'Uma vez por rodada de exposição',enter:'Ao entrar na área'},
  resolution:{none:'Automático',attack:'Ataque',rm:'Resistência à Magia',rf:'Resistência Física'},
  damageElement:{heat:'Calor',mineral:'Mineral',light:'Luz',infernal:'Energia infernal',impact:'Impacto',fire:'Fogo',cold:'Gelo/frio',acid:'Ácido',lightning:'Eletricidade',earth:'Terra',air:'Ar',water:'Água',magic:'Energia mágica'},
  unit:{seconds:'Segundos',rounds:'Rodadas',minutes:'Minutos',hours:'Horas',days:'Dias'}
};
const esc=value=>String(value).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
Object.assign(labels,{element:'Tipo de dano',mode:'Como se usa',limitRange:'Limitar alcance',radius:'Raio (m)',excludeAllies:'Poupar companheiros'});
const primordialRounds={11:3,13:4,15:5,17:6,19:8,20:10};
function fields(node,path=[],section='Geral',out=[]){
  const defaults={};
  if(node.donorLimit!=null)Object.assign(defaults,{donorRange:20,donorBonus:4});
  if(path.at(-1)==='afterHit'&&node.kind==='decay')Object.assign(defaults,{rounds:1,secondaryTest:'rm'});
  if(node.primordialStun!=null)defaults.primordialBlind=primordialRounds[path.at(-1)]??0;
  if(Number.isFinite(node.lifeDrain))Object.assign(defaults,{drainOrder:'hero',drainDestination:'caster',drainHours:12});
  if(path.at(-1)==='afterHit'&&node.kind==='cold')Object.assign(defaults,{drainPercent:25,excessHours:2,fleeRounds:10,secondaryTest:'rm'});
  if(path.at(-1)==='afterHit'&&node.kind==='acid')Object.assign(defaults,{corrosionRounds:3,secondaryTest:'rf'});
  if(path.at(-1)==='auraElemental')Object.assign(defaults,{innerPercent:75,middlePercent:50,outerPercent:25});
  if(path.at(-1)==='weatherField'&&['acid','inferno','hail'].includes(node.kind))defaults.zoneTrigger='round';
  for(const [key,value] of Object.entries({...defaults,...node})){
    if(node.repeatRM&&(node.periodicDamageMode||node.directEF)&&['resolution','repeatRM','directEF','repeatDamage'].includes(key))continue;
    if((node.metalValues||node.breathValues||node.wallValues||node.hellValues||node.drainValues||node.hunterProfile?.readyTurns)&&key==='variants')continue;
    const next=[...path,key];
    if(key==='attacks'&&Array.isArray(value)&&path.at(-1)==='armament'){
      for(const [i,attack] of value.entries())fields(attack,[...next,String(i)],section+' · '+(attack.label??'Ataque '+(i+1)),out);
    }else if(value&&typeof value==='object'&&!Array.isArray(value)){
      const title=path.at(-1)==='levels'?'Nível '+key:path.at(-1)==='variants'?section+' · '+(value.variantLabel??key):
        labels[key]?section+' · '+labels[key]:section;
      const detail=key==='levels'&&node.projectiles?Object.fromEntries(Object.entries(value).map(([level,entry])=>
        [level,{volleyCount:3,volleyBonus:4,...entry}])):value;
      fields(detail,next,title,out);
    }else if(labels[key]&&(typeof value==='boolean'||Number.isFinite(value)||Object.hasOwn(choices[key]??{},value))){
      out.push({path:next,section,key,value,wallLength:!!node.wallValues});
    }else if(key==='note'||key==='confirm')out.push({section,note:value,path:next});
  }
  return out;
}
const at=(data,path)=>path.reduce((v,k)=>v?.[k],data);
function valid(field,value){
  if(typeof field.value==='number'){
    if(!Number.isFinite(value))return false;
    if(['actionLoss','bleedEF','bodyLoss'].includes(field.key))return Number.isSafeInteger(value)&&value>=0&&value<=100;
    if(['interval','amount'].includes(field.key)&&field.path.at(-2)==='affliction')return Number.isSafeInteger(value)&&value>0;
    if(field.path.at(-2)==='stygianDrain')return Number.isSafeInteger(value)&&value>=0;
    if(field.path.at(-2)==='deathPronouncement')return Number.isSafeInteger(value)&&value>=(field.key==='penaltyTurns'?1:0)&&value<=100;
    if(['diseaseLimit','venomLimit'].includes(field.key))return Number.isSafeInteger(value)&&value>=0&&value<=100;
    if(['traumaTurns','costEH','ehLossDemon'].includes(field.key))return Number.isSafeInteger(value)&&value>=0;
    if(field.key==='weapons')return Number.isSafeInteger(value)&&value>=1&&value<=20;
    if(field.key==='fairyRays'||field.key==='rayLimit')return Number.isSafeInteger(value)&&value>=1&&value<=(field.key==='fairyRays'?100:7);
    if(['redDamage','yellowPenalty','greenPenalty','bluePenalty'].includes(field.key))return Number.isSafeInteger(value)&&value>=0;
    if(['orangeTurns','violetTurns','colorTurns'].includes(field.key))return Number.isSafeInteger(value)&&value>0;
    if(['raySize','removeTurns','burnTurns','targets'].includes(field.key))return Number.isSafeInteger(value)&&value>0;
    if(['sphereAttack','sphereCounter'].includes(field.key))return Number.isSafeInteger(value)&&Math.abs(value)<=100;
    if(['sphereCount','sphereKarma','sphereLimit','fusionBonus'].includes(field.key))return Number.isSafeInteger(value)&&value>=(field.key==='fusionBonus'?0:1)&&value<=10000;
    if(['sphereRange','sphereMax'].includes(field.key))return value>0;
    if(['chargeStep','chargeDamage','chargeColumn','drainCap','contactTurns','efRatio','quota','wallCost','pyroTime','pyroPoints'].includes(field.key)||field.key==='max'&&field.path.at(-2)==='infernalSphere')return Number.isSafeInteger(value)&&value>0&&value<=10000;
    if(['chargeRange','chargeRadius'].includes(field.key))return value>0;
    if(field.key==='sulfurDays')return Number.isSafeInteger(value)&&value>=0;
    if(['crystalTime','crystalVolume','crystalPulse','crystalDays','penaltyDays'].includes(field.key))return Number.isSafeInteger(value)&&value>=1;
    if(['conditionSeconds','crystalThreshold'].includes(field.key))return Number.isSafeInteger(value)&&value>=0;
    if(['readyTurns','painInterval','painEvery'].includes(field.key)||field.key==='hours'&&field.path.at(-2)==='hunterProfile')return Number.isSafeInteger(value)&&value>0;
    if(['painDamage','painCount','immediate'].includes(field.key)||field.key==='penalty'&&field.path.at(-2)==='hunterProfile')return Number.isSafeInteger(value)&&value>=0&&value<=1000;
    if(['releaseTurns','metalEF','bottles'].includes(field.key)||field.key==='maxTargets'&&field.path.at(-2)==='breathValues')return Number.isSafeInteger(value)&&value>0;
    if(['metal100','metal75','metal50','metal25','metalAgility','climbAdjustment'].includes(field.key))return Number.isSafeInteger(value)&&Math.abs(value)<=100;
    if(['pierceEF','componentPrice'].includes(field.key))return Number.isSafeInteger(value)&&value>=0;
    if(field.key==='floor'&&field.path.at(-2)==='campfire')return Number.isInteger(value)&&value>=0&&value<=7;
    if(['powderCost','powderMinutes','delayRounds'].includes(field.key))return Number.isSafeInteger(value)&&value>=0;
    if(field.key==='powderYield')return Number.isSafeInteger(value)&&value>0;
    if(['escapePenalty','crossDamage'].includes(field.key))return Number.isSafeInteger(value)&&value>=0;
    if(['waterEF','waterEH','waterRM','sacredColumn','sacredDefense','sacredArmor','sacredFocus','ritualLimit'].includes(field.key))return Number.isSafeInteger(value)&&value>=0;
    if(['miracleUses','miracleCap','fleeDays'].includes(field.key)||field.key==='uses'&&field.path.some(s=>s.startsWith('agua')))return Number.isSafeInteger(value)&&value>0;
    if(field.path.at(-2)==='venomAura')return Number.isSafeInteger(value)&&value>=(field.key==='venomRank'?1:0)&&value<=(field.key==='venomRank'?5:field.key==='venomTurns'?10000:100);
    if(field.path.at(-2)==='claw'){
      if(['clawL','clawM','clawP'].includes(field.key))return Number.isInteger(value)&&Math.abs(value)<=100;
      if(['range','shootDistance'].includes(field.key))return value>0;
      return Number.isSafeInteger(value)&&value>=(field.key==='clawTurns'?1:0);
    }
    if(['heatEH','heatEF','lavaDelay','igniteTime','igniteCost'].includes(field.key))return Number.isSafeInteger(value)&&value>=0;
    if(['coldExtra','fireShield','fireGain','waterLoss'].includes(field.key))return value>=0&&value<=100;
    if(field.key==='windObjects')return Number.isSafeInteger(value)&&value>=0&&value<=20;
    if(['airControl','climateFx'].includes(field.path.at(-2)))return Number.isSafeInteger(value)&&value>=0&&value<=10000;
    if(field.path.at(-2)==='solar')return Number.isSafeInteger(value)&&value>=0&&value<=10000;
    if(field.key==='noiseRadius')return value>=0.5;
    if(['wallHeight','wallDepth'].includes(field.key))return value>0;
    if(field.key==='distance'&&field.wallLength)return Number.isSafeInteger(value)&&value>=3&&value<=200;
    if(['noiseTime','repeatCost'].includes(field.key)||field.key==='ef'&&field.path.at(-2)==='wallValues')return Number.isSafeInteger(value)&&value>=1;
    if(['stunTime','noiseFactor','vbLoss','earBonus','hearingFactor','restMinutes','crossing'].includes(field.key)||field.key==='penalty'&&field.path.at(-2)==='soundField')return Number.isSafeInteger(value)&&value>=0;
    if(['fogPenalty','preparation','hailPenalty','armor','senses','exposed'].includes(field.key))return Number.isSafeInteger(value)&&value>=0;
    if(['shots','centimetres'].includes(field.key))return Number.isSafeInteger(value)&&value>0;
    if(/^hit[0-9]+$/.test(field.key))return Number.isSafeInteger(value)&&value>=0;
    if(field.key==='moveColumn')return Number.isSafeInteger(value);
    if(['donorLimit','rounds'].includes(field.key))return Number.isSafeInteger(value)&&value>0;
    if(['combatModifier','tormentModifier','gazeBonus'].includes(field.key))return Number.isSafeInteger(value)&&Math.abs(value)<=100;
    if(['fearTurns','tormentTurns','moveDamage'].includes(field.key))return Number.isSafeInteger(value)&&value>0;
    if(['tranceTurns','tormentLoss','gazeLoss','fisDrain','ehLoss'].includes(field.key))return Number.isSafeInteger(value)&&value>=0;
    if(field.key==='damageDegree')return Number.isSafeInteger(value)&&Math.abs(value)<=5;
    if(['primordialStun','primordialBlind','volleyBonus'].includes(field.key))return Number.isSafeInteger(value)&&value>=0;
    if(['volleyCount','beamCount','initial','excessHours','fleeRounds','spiritDrain'].includes(field.key))return Number.isSafeInteger(value)&&value>=1&&(!['volleyCount','beamCount'].includes(field.key)||value<=100);
    if(field.key.endsWith('Percent'))return value>=0&&value<=100;
    if(['corrosionRounds','drainHours'].includes(field.key))return Number.isSafeInteger(value)&&value>=1;
    return field.value<0||field.key==='bonus'||field.key==='penalty'||value>=0;
  }
  if(typeof field.value==='boolean')return typeof value==='boolean';
  return Object.hasOwn(choices[field.key]??{},value);
}
function solarChoices(){
  return {light:{variantLabel:'Irradiar nos alvos marcados'},self:{variantLabel:'Só o evocador',noRadiance:true}};
}
export function applyDamageEdits(base,changes){
  if(!base)return base;
  const flash=Object.values(base.levels??{}).some(l=>l.primordialStun!=null);
  const decay=Object.values(base.levels??{}).some(l=>l.afterHit?.kind==='decay');
  if(!flash&&!decay&&(!changes||!Object.keys(changes).length))return base;
  const result=structuredClone(base);
  if(decay)result.livingOnly=false;
  if(flash)for(const [n,entry] of Object.entries(result.levels)){
    if(entry.primordialStun!=null)entry.primordialBlind??=primordialRounds[n]??0;
  }
  changes??={};
  for(const field of fields(base)){
    const value=changes[field.path.join('/')];
    if(!field.note&&value!==undefined&&valid(field,value))
      at(result,field.path.slice(0,-1))[field.key]=value;
  }
  for(const level of Object.values(result.levels??{})){
    if(level.solar?.solarRadiance>0&&!level.variants)level.variants=solarChoices();
  }
  if(result.projectiles)for(const level of Object.values(result.levels)){
    if(level.volleyCount==null&&level.volleyBonus==null)continue;
    const count=level.volleyCount??3;
    level.editorVolley={count,bonus:level.volleyBonus??4};
    level.projectiles=false;
    level.maxTargets=Math.min(level.maxTargets??count,count);
  }
  return result;
}
export function cataloguePanel(base,changes={}){
  const groups=new Map(), inputs=[];
  for(const field of fields(base)){
    if(!groups.has(field.section))groups.set(field.section,[]);
    const group=groups.get(field.section);
    if(field.note!==undefined){group.push('<p>'+esc(field.note)+'</p>');continue;}
    const id='rule'+inputs.length, key=field.path.join('/'), value=valid(field,changes[key])?changes[key]:field.value;
    inputs.push({...field,id,initial:value});
    const roar=field.path[0]==='levels'&&field.path.length===3&&base.levels[field.path[1]].zeroEH;
    const options=field.key==='targetMode'?Object.fromEntries(Object.entries(choices.targetMode).filter(([k])=>
      roar?['opposing-area-lowest','targets'].includes(k):k!=='opposing-area-lowest')):choices[field.key];
    const control=typeof value==='number'?'<input required type="number" step="any" name="'+id+'" value="'+value+'">':
      typeof value==='boolean'?'<input type="checkbox" name="'+id+'" '+(value?'checked':'')+'>':
      '<select name="'+id+'">'+Object.entries(options).map(([v,label])=>'<option value="'+v+'" '+(v===value?'selected':'')+'>'+esc(label)+'</option>').join('')+'</select>';
    const label=field.path.at(-2)==='dragonGrip'&&field.key==='limit'?'Limite de peso (kg)':field.path.at(-2)==='deathPronouncement'&&['eh','ef'].includes(field.key)?'Perda de '+field.key.toUpperCase()+' máxima (%)':field.key==='interval'&&field.path.at(-2)==='affliction'?'Intervalo (segundos)':field.path.at(-2)==='frighteningGaze'&&field.key==='includeCaster'?'Incluir o evocador no bônus de ataque':field.path.at(-2)==='secondaryRF'&&field.key==='duration'?'Duração do choque (segundos)':field.key==='vitalFactor'?'Multiplicador da doação':labels[field.key];
    group.push('<label>'+label+control+'</label>');
  }
  const html=[...groups].map(([title,rows])=>'<details><summary>'+esc(title)+'</summary>'+rows.join('')+'</details>').join('');
  return {html:'<fieldset><legend>Configuração da magia · Dano</legend>'+html+'</fieldset>',inputs};
}
export function collectDamageEdits(panel,form){
  const changes={};
  for(const field of panel.inputs){
    const input=form.elements[field.id];
    const next=typeof field.value==='number'?input.valueAsNumber:typeof field.value==='boolean'?input.checked:input.value;
    if(!valid(field,next))throw Error('Confira '+labels[field.key]+'.');
    if(next!==field.initial)changes['flags.'+moduleId+'.damageCatalogueEdits.'+field.path.join('/')]=next;
  }
  for(const field of panel.inputs.filter(f=>f.key==='amountMax'&&f.path.length===3)){
    const min=panel.inputs.find(f=>f.key==='amountMin'&&f.path.length===3&&f.path[1]===field.path[1]);
    if(min&&panel.inputs.some(f=>f.path.includes('weatherField'))){
      const lo=form.elements[min.id].valueAsNumber,hi=form.elements[field.id].valueAsNumber;
      if(!Number.isSafeInteger(lo)||!Number.isSafeInteger(hi)||lo<1||hi<lo)
        throw Error('Confira os raios mínimo e máximo no nível '+field.path[1]+'.');
    }
  }
  for(const field of panel.inputs.filter(f=>f.key==='fairyRays')){
    const same=panel.inputs.filter(f=>f.path[1]===field.path[1]);
    const read=k=>form.elements[same.find(f=>f.key===k)?.id]?.valueAsNumber;
    if(read('fairyRays')>read('maxTargets')*read('rayLimit'))throw Error('Aumente a quantidade de alvos ou de raios por alvo no nível '+field.path[1]+'.');
  }
  return changes;
}
