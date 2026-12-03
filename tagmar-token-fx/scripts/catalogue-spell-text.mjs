const entities={nbsp:' ',amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",ndash:'–',mdash:'—'};
function textOf(raw) {
  return String(raw??'')
    .replace(/<\/?(?:p|li|br|div|h[1-6]|ul|ol)\b[^>]*>/gi,'\n')
    .replace(/<[^>]*>/g,'')
    .replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi,(match,key)=>{
      if(key[0]!=='#')return entities[key.toLowerCase()]??match;
      const code=key[1]?.toLowerCase()==='x'?parseInt(key.slice(2),16):Number(key.slice(1));
      return code>0&&code<=0x10ffff?String.fromCodePoint(code):match;
    })
    .normalize('NFC').split(/\r?\n/).map(line=>line.replace(/\s+/gu,' ').trim()).filter(Boolean);
}
function spellFingerprint(text) {
  const content=textOf(text).join(' ');
  let hash=0xcbf29ce484222325n;
  for(let index=0;index<content.length;index++)hash=BigInt.asUintN(64,(hash^BigInt(content.charCodeAt(index)))*0x100000001b3n);
  return content.length+':'+hash.toString(16);
}
export {textOf,spellFingerprint};

export function spellRuleName(name) {
  const key=String(name??'').trim().normalize('NFC').toLocaleLowerCase('pt-BR');
  if(!/\(cr\)$/.test(key))return key;
  const base=key.replace(/\s*\(cr\)$/,'').trim();
  return base==='curas heróicas'?'curas heroicas':base;
}

// Edições de personagem das magias com homônimos no catálogo.
const reducedCostEditions={
  "aprimorar habilidades": "1864:3da9f5d132edecdc",
  "habilidade animal": "1205:b6b08b7984737957",
  "intuição": "1535:925f9945b1903ebb",
  "invisibilidade": "918:b0de1e72a544e2cc",
  "poção da restauração": "4706:8172c148113eb9cb",
  "quebra de encantos": "3563:f112afa1d5ca5cf1",
  "resistência": "1586:6d8bf1858f0c51c8"
};
export function reducedCostEntry(name,editions) {
  if(!editions||!/\(cr\)\s*$/i.test(name))return undefined;
  const preferred=editions[reducedCostEditions[spellRuleName(name)]];
  const keys=Object.keys(editions);
  return preferred??(keys.length===1?editions[keys[0]]:undefined);
}
