import {MODULE_ID,edgeDistance} from './core.mjs';
import {calendarNow} from './timers.mjs';

const status='flags.'+MODULE_ID+'.castRequest.status';
const plotKey='plantedSeed';
const stockKey='enchantedSeed';
const esc=value=>foundry.utils.escapeHTML(String(value));
const now=type=>type==='world'?game.time.worldTime:calendarNow(game);
const norm=value=>String(value??'').trim().normalize('NFC').toLocaleLowerCase('pt-BR');
const getPlot=doc=>doc.getFlag(MODULE_ID,plotKey);
const getStock=doc=>doc.getFlag(MODULE_ID,stockKey);

function seedDimensions(scene,point){
  const size=Math.max(24,scene.grid.size*0.75);
  return {x:point.x-size/2,y:point.y-size/2,width:size,height:size};
}

function validPlantPoint(source,point,scene,range){
  return canvas.dimensions?.sceneRect?.contains(point?.x,point?.y)&&
    (range==null||edgeDistance(scene,source,point,{point:true})<=range+0.001);
}

function chooseStock(actor,name,level,quantity){
  const options=actor.items.filter(item=>item.type==='Pertence'&&norm(item.name)===name&&getStock(item)?.level===level);
  if(options.length!==1||Number(options[0].system.quant)<quantity)
    throw Error('Informe o nome exato do lote de sementes, com nível e quantidade correspondentes.');
  return options[0];
}

export async function resolvePlanting({item,c,record,request,source,scene,message,karma,pay}){
  const actor=item.actor,rule=c.magicalPlanting;
  const name=norm(record?.subject),label=String(record?.subject??'').trim();
  const amount=Number(request.amount);
  if(rule.operation==='prepare'||rule.operation==='plant'){
    if(!Number.isInteger(amount)||amount<1||amount>rule.max||!name)throw Error('Confira o lote e a quantidade de sementes.');
  }
  if(rule.operation==='prepare'){
    if(!karma)throw Error('Confirme o Karma do preparo.');
    const stockName='Sementes encantadas · '+label+' · Nível '+c.reviewedLevel;
    const existing=actor.items.find(entry=>norm(entry.name)===norm(stockName)&&getStock(entry)?.level===c.reviewedLevel);
    const price=rule.charge?amount*rule.silver:0,coins=Number(actor.system.dinheiro?.mp);
    if(price&&!(coins>=price))throw Error('Prata insuficiente para encantar o lote.');
    await message.update({[status]:'running'});
    await pay(actor,karma,price?{'system.dinheiro.mp':coins-price}:{});
    if(existing)await existing.update({'system.quant':Number(existing.system.quant)+amount});
    else await actor.createEmbeddedDocuments('Item',[{
      name:stockName,type:'Pertence',img:item.img,
      system:{quant:amount,descricao:'Sementes de Plantio dos Irmãos. Plante na cena pelo poder correspondente, no mesmo nível.'},
      flags:{[MODULE_ID]:{[stockKey]:{label,level:c.reviewedLevel,delay:rule.delay??0}}}
    }]);
    await message.update({[status]:'done',content:'<p>'+amount+' sementes preparadas em <strong>'+esc(stockName)+'</strong>.</p>'});
    return;
  }
  if(rule.operation==='grow'){
    const plot=scene.drawings.get(label),seed=plot&&getPlot(plot);
    if(!seed||seed.caster!==actor.uuid||seed.level!==c.reviewedLevel||seed.growAt!=null||seed.grown||now(seed.clock)>=seed.endsAt)
      throw Error('Informe o código de um plantio seu deste nível, pendente e na cena atual.');
    await growPlot(plot,seed);
    await message.update({[status]:'done',content:'<p>As sementes floresceram ao comando do sacerdote.</p>'});
    return;
  }
  if(!validPlantPoint(source,request.origin,scene,c.scenePointRange))throw Error('Escolha um ponto de plantio dentro da cena e do alcance configurado.');
  const seconds=c.duration*({rounds:15,seconds:1,minutes:60,hours:3600,days:86400,weeks:604800})[c.unit];
  if(!Number.isFinite(seconds)||seconds<=rule.delay*15)throw Error('Confira a duração e as rodadas para florescer no FX.');
  const stock=chooseStock(actor,name,c.reviewedLevel,amount);
  const clock=calendarNow(game)===null?'world':'tagmar',at=now(clock),type=getStock(stock).label;
  const seed={caster:actor.uuid,label:type,level:c.reviewedLevel,amount,clock,endsAt:at+seconds,
    growAt:rule.delay?at+rule.delay*15:null,grown:false,whisper:message.whisper};
  const plot=seedDimensions(scene,request.origin);
  await message.update({[status]:'running'});
  const [drawing]=await scene.createEmbeddedDocuments('Drawing',[{
    x:plot.x,y:plot.y,shape:{type:'e',width:plot.width,height:plot.height},
    text:amount+' × '+type+' · sementes',fontSize:16,fillType:1,fillColor:'#93734b',fillAlpha:0.45,
    strokeColor:'#e8c788',strokeWidth:2,flags:{[MODULE_ID]:{[plotKey]:seed}}
  }]);
  try{await stock.update({'system.quant':Number(stock.system.quant)-amount});}
  catch(error){await drawing.delete();throw error;}
  await message.update({[status]:'done',content:'<p>'+amount+' sementes de '+esc(type)+' plantadas. '+
    (rule.delay?'Florescem após '+rule.delay+' rodadas.':'Florescem ao comando antes do fim do efeito. Código '+esc(drawing.id)+'.')+'</p>'});
}

async function growPlot(drawing,seed){
  await drawing.update({text:seed.amount+' × '+seed.label+' · plantas crescidas',fillColor:'#639555',
    ['flags.'+MODULE_ID+'.'+plotKey+'.grown']:true});
}

export function registerMagicalPlanting(enqueue,primary){
  const advance=()=>{
    if(primary()?.id!==game.user.id)return;
    void enqueue(async()=>{
      for(const scene of game.scenes){
        for(const drawing of scene.drawings){
          const seed=getPlot(drawing);
          if(!seed)continue;
          const at=now(seed.clock);
          if(!Number.isFinite(at))continue;
          if(at>=seed.endsAt){
            await drawing.delete();
            await ChatMessage.create({whisper:seed.whisper,content:'<p>O Plantio dos Irmãos terminou. As plantas de '+esc(seed.label)+' morrem e começam a apodrecer.</p>'});
          }else if(!seed.grown&&Number.isFinite(seed.growAt)&&at>=seed.growAt){
            await growPlot(drawing,seed);
          }
        }
      }
    });
  };
  Hooks.on('updateWorldTime',advance);
  Hooks.on('canvasReady',advance);
}
