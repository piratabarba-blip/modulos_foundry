const help = {
  timing: {
    cast: 'Resolve o dano assim que a evocação termina. A opção “Como se resolve?” define se há rolagem.',
    enter: 'A entrada de um alvo na área da magia é o momento de resolver o dano.',
    stay: 'O alvo que continua dentro da área pode sofrer dano novamente. Use o intervalo em rodadas para definir a frequência.',
    leave: 'Resolve o dano quando o alvo cruza o limite da área para fora.',
    roundStart: 'Resolve o dano na abertura da rodada. O intervalo define a cada quantas rodadas ele se repete.',
    roundEnd: 'Resolve o dano no encerramento da rodada. O intervalo define a cada quantas rodadas ele se repete.',
    touch: 'O contato com o alvo desencadeia o dano da magia.',
    trigger: 'O dano acontece quando a condição da armadilha ou da marca é satisfeita.',
    receive: 'O dano recebido funciona como gatilho para a reação da magia.',
    activate: 'O efeito fica preparado. O dano é resolvido quando ele é ativado.',
    delayed: 'A evocação inicia a espera. Informe quantas rodadas devem passar antes de resolver o dano.',
    end: 'O dano acontece no encerramento do efeito, por exemplo quando a duração da magia acaba.'
  },
  mode: {
    single: 'Escolha um único alvo para receber o efeito.', multiple: 'Marque os alvos que podem receber o efeito. Você pode definir um máximo de alvos.',
    projectiles: 'Distribua os projéteis entre os alvos. Configure a quantidade e o bônus por concentrar projéteis no mesmo alvo.',
    area: 'Marque o centro da explosão no mapa. O raio do nível escolhido define a área atingida.',
    direction: 'Escolha uma direção e configure o formato da área, como linha ou cone.',
    aroundCaster: 'Use o evocador como centro. O raio define até onde o efeito alcança.',
    zone: 'Delimite uma região onde a magia continua ativa. Escolha quando quem atravessa ou permanece nela recebe dano.',
    trap: 'Prepare uma barreira ou armadilha e descreva a condição que a aciona.',
    apply: 'Aplique à vítima um efeito com uma condição para causar dano.', sustain: 'Mantenha o efeito ligado à vítima e configure quando o dano acontece.',
    touch: 'Escolha a forma de contato que leva o efeito até a vítima.', prepare: 'Descreva o que fica preparado para ser ativado depois.',
    react: 'Associe o dano a uma marca ou reação e indique o que a desencadeia.', variant: 'Descreva a condição em que a variante escolhida causa dano.',
    creature: 'Configure o dano produzido por um poder da criatura e a condição de uso.'
  },
  resolution: {none:'Aplica o dano sem teste de ataque ou resistência.',attack:'Faz um teste de ataque separado para cada alvo.',rm:'Cada alvo testa sua Resistência à Magia. A falha permite aplicar o dano.'},
  visualTime: {animation:'Reproduz a animação breve uma vez.',calendar:'Mantém o visual vinculado à duração do efeito da magia.'},
  family: {damage:'Configure como a magia atinge os alvos e quanto dano cada nível causa.',defense:'Configure as proteções que a magia concede.',absorption:'Configure quanto dano a proteção pode absorver.',healing:'Configure a recuperação de recursos e a restauração do alvo.',enchantment:'Configure alterações em criaturas, objetos ou equipamentos.',control:'Agrupa efeitos que influenciam as ações do alvo.',summoning:'Agrupa efeitos que invocam criaturas ou criam algo.',transformation:'Agrupa mudanças de forma ou de características.',movement:'Agrupa efeitos de deslocamento e transporte.',perception:'Agrupa sentidos, comunicação e ilusões.'},
  detail_shape: {cone:'A área se abre a partir da origem na direção escolhida.',line:'A área segue na direção escolhida com o comprimento e a largura configurados.'},
  detail_contact: {touch:'O efeito depende de tocar o alvo.',strike:'O efeito é transmitido por um golpe.',drain:'O contato serve para drenar o alvo.'}
};

let nextHelpId = 0;
export function bindSpellChoiceHelp(root) {
  let close;
  const supported = select => select instanceof HTMLSelectElement &&
    (Object.hasOwn(help, select.name) || select.name === 'element') && !select.matches(':disabled');
  function open(select) {
    close?.();
    const doc = select.ownerDocument;
    const options = Array.from(select.options).filter(o => !o.hidden && !o.disabled);
    if (!options.length) return;
    const menu = doc.createElement('div');
    const note = doc.createElement('div');
    for (const el of [menu, note]) {
      el.setAttribute('popover', 'manual');
      el.style.cssText = 'position:fixed;inset:auto;margin:0;box-sizing:border-box;padding:6px;color-scheme:dark;background:var(--color-cool-5,#0b0a13);color:var(--color-light-2,#ece6da);border:1px solid var(--color-dark-3,#444);border-radius:5px;font:14px/1.4 sans-serif;';
      root.append(el);
      el.showPopover();
    }
    menu.setAttribute('role','listbox');
    menu.setAttribute('aria-label',select.labels?.[0]?.firstChild?.textContent?.trim() || 'Opções');
    menu.tabIndex = -1;
    note.id = 'fx-help-' + (++nextHelpId);
    note.setAttribute('role','tooltip');
    menu.setAttribute('aria-describedby', note.id);
    const box = select.getBoundingClientRect();
    const edge = root.getBoundingClientRect();
    const w = doc.documentElement.clientWidth, h = doc.documentElement.clientHeight;
    const width = Math.min(box.width,w-16);
    const left = Math.max(8, Math.min(box.left,w-width-8));
    const right = Math.max(left + width,edge.right) + 8;
    const side = w-right >= 190 ? 'right' : left >= 210 ? 'left' : 'below';
    note.style.width = (side === 'right' ? Math.min(260,w-right-8) : side === 'left' ? Math.min(260,left-16) : width)+'px';
    const maxHeight = Math.max(75,Math.min(380,h-(side==='below'?140:16)));
    Object.assign(menu.style,{width:width+'px',left:left+'px',maxHeight:maxHeight+'px',overflowY:'auto'});
    let index = Math.max(0,options.indexOf(select.selectedOptions[0]));
    function highlight(i, scroll) {
      index=i;
      const opt=options[i], row=menu.children[i];
      for(const el of menu.children) el.style.background = el===row?'var(--color-cool-4,#282634)':'transparent';
      menu.setAttribute('aria-activedescendant',row.id);
      note.textContent = help[select.name]?.[opt.value] || (select.name==='element' && opt.value
        ? 'Classifica o dano como '+opt.text+'. Essa classificação identifica as proteções específicas aplicáveis.'
        : 'Passe pelas opções para consultar cada uma. Clique ou pressione Enter para escolher.');
      if(scroll) row.scrollIntoView({block:'nearest'});
      const b=menu.getBoundingClientRect(), r=row.getBoundingClientRect();
      note.style.left=(side==='right'?right:side==='left'?left-note.offsetWidth-8:left)+'px';
      note.style.top=Math.max(8,Math.min(side==='below'?b.bottom+4:r.top,h-note.offsetHeight-8))+'px';
    }
    function choose(i) {
      const value=options[i].value;
      close(true);
      if(select.value!==value) {select.value=value;select.dispatchEvent(new Event('change',{bubbles:true}));}
    }
    options.forEach((opt,i)=>{
      const row=doc.createElement('div');
      row.setAttribute('role','option');row.setAttribute('aria-selected',String(opt.selected));
      row.id=note.id+'-'+i;row.textContent=opt.text;
      row.style.cssText='padding:4px 8px;cursor:pointer;border-radius:3px;';
      row.onpointerenter=()=>highlight(i,false);row.onclick=()=>choose(i);
      menu.append(row);
    });
    const height=menu.offsetHeight;
    const limit=h-height-(side==='below'?128:8);
    menu.style.top=Math.max(8,Math.min(box.bottom+2<=limit?box.bottom+2:box.top-height,limit))+'px';
    const events=new AbortController();
    const on=(obj,type,fn,capture=false)=>obj.addEventListener(type,fn,{capture,signal:events.signal});
    close=(restore=false)=>{
      events.abort();menu.remove();note.remove();close=null;
      if(restore && select.isConnected) select.focus({preventScroll:true});
    };
    on(doc,'pointerdown',e=>{if(!menu.contains(e.target)&&e.target!==select)close();},true);
    on(doc,'scroll',e=>{if(e.target!==menu && !menu.contains(e.target))close();},true);
    on(window,'resize',()=>close());
    on(menu,'keydown',e=>{
      if(e.key==='Tab'){close(true);return;}
      e.preventDefault();e.stopPropagation();
      if(e.key==='Escape')close(true);
      else if(e.key==='Enter'||e.key===' ')choose(index);
      else if(e.key==='Home')highlight(0,true);
      else if(e.key==='End')highlight(options.length-1,true);
      else if(e.key==='ArrowDown'||e.key==='ArrowUp')highlight(Math.max(0,Math.min(options.length-1,index+(e.key==='ArrowDown'?1:-1))),true);
      else if(e.key.length===1){const i=options.findIndex(o=>o.text.toLocaleLowerCase().startsWith(e.key.toLocaleLowerCase()));if(i>=0)highlight(i,true);}
    });
    on(root.closest('dialog')||root,'close',()=>close());
    menu.focus({preventScroll:true});highlight(index,true);
  }
  root.addEventListener('mousedown', e=>{
    if(e.button!==0 || !supported(e.target))return;
    e.preventDefault();open(e.target);
  });
  root.addEventListener('keydown',e=>{
    if(supported(e.target)&&['Enter',' ','ArrowDown','ArrowUp','F4'].includes(e.key)){
      e.preventDefault();e.stopPropagation();open(e.target);
    }
  });
}
