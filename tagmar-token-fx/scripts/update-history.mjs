// One private, durable transaction log per GM, world and browser. No player settings are written.
export async function updateHistory(database,key,write){
  return new Promise((resolve,reject)=>{
    const open=indexedDB.open(database,1);
    open.onupgradeneeded=()=>open.result.createObjectStore('batches');
    open.onerror=()=>reject(Error('Não foi possível abrir o histórico de segurança neste navegador.'));
    open.onsuccess=()=>{
      const db=open.result,tx=db.transaction('batches',write?'readwrite':'readonly'),store=tx.objectStore('batches');
      const req=store.get(key);let value,error;
      req.onsuccess=()=>{
        try{
          const list=req.result??[];
          if(write){write(list);store.put(list,key)}
          value=list;
        }catch(e){error=e;tx.abort()}
      };
      tx.oncomplete=()=>{db.close();resolve(value)};
      tx.onabort=()=>{db.close();reject(error??Error('Não foi possível guardar o histórico. Confira o espaço do navegador.'))};
    };
  });
}
