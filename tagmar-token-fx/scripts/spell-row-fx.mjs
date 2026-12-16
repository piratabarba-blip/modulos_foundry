export function addSpellRowFx(sheet,html,openEditor) {
  const actor=sheet.actor;
  if(!actor?.isOwner || sheet.isEditable===false)return;
  const root=html[0]??html;
  for(const row of root.querySelectorAll('.tab[data-tab="magia"] tr.item[data-item-id]')){
    const item=actor.items.get(row.dataset.itemId);
    const edit=row.querySelector('.item-controls .item-edit');
    if(item?.type!=='Magia'||!item.isOwner||!edit)continue;
    if(!row.querySelector('[data-spell-chat]')){
      const chat=document.createElement('button');
      chat.type='button';
      chat.dataset.spellChat='';
      chat.title='Mostrar '+item.name+' no chat';
      chat.setAttribute('aria-label',chat.title);
      chat.innerHTML='<i class="fas fa-comment" aria-hidden="true"></i>';
      chat.style.cssText='display:inline-flex;align-items:center;justify-content:center;width:1.5em;height:1.5em;min-height:0;padding:0;vertical-align:middle';
      chat.addEventListener('click',async event=>{
        event.preventDefault();
        event.stopPropagation();
        if(chat.disabled)return;
        chat.disabled=true;
        try{
          const {itemCard}=await import('./casts.mjs');
          await ChatMessage.create({
            speaker:ChatMessage.getSpeaker({actor,token:sheet.token}),
            content:await itemCard(item,{descriptionOnly:true})
          });
        }catch(error){ui.notifications.error('Não foi possível mostrar a magia no chat: '+error.message)}
        finally{chat.disabled=false}
      });
      edit.parentElement.prepend(chat);
    }
    if(row.querySelector('[data-spell-row-fx]'))continue;
    const link=document.createElement('button');
    link.type='button';
    link.dataset.spellRowFx='';
    link.textContent='FX';
    link.title='Editar FX de '+item.name;
    link.setAttribute('aria-label',link.title);
    link.style.cssText='display:inline-flex;width:auto;height:auto;min-height:0;padding:0 3px;line-height:1.2;font:inherit;font-weight:bold';
    link.addEventListener('click',event=>{
      event.preventDefault();
      event.stopPropagation();
      openEditor(item);
    });
    row.querySelector('[data-spell-chat]').after(link);
  }
}
