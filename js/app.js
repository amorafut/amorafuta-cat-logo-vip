/* Amora Fut Novo Visual — loja. Produção: Supabase (view pública + RPC).
   ?demo=1: demonstração local identificada, sem pedido real. */
'use strict';const C=window.AMORA_CONFIG,K=window.AmoraCore,$=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let products=[],settings=null,cart=JSON.parse(localStorage.getItem('af_cart')||'[]'),
 favs=JSON.parse(localStorage.getItem('af_favs')||'[]'),recent=JSON.parse(localStorage.getItem('af_recent')||'[]'),
 view={name:'home'},lastOrder=null,toastTimer=null,freight=null;
const waLink=msg=>'https://wa.me/'+C.whatsapp+'?text='+encodeURIComponent(msg);
function toast(m){const t=$('#toast');t.textContent=m;t.style.display='block';
 clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.style.display='none',2600);}
function saveCart(){localStorage.setItem('af_cart',JSON.stringify(cart));
 $('#cartCount').textContent=cart.reduce((a,i)=>a+i.qty,0);}
const imgUrl=x=>typeof x==='string'?x:(x&&(x.url||x.src||x.image_url||x.href)||'');
/* Até 3 fotos: principal (image_url) primeiro, depois images, sem repetir. */
const photosOf=p=>{const out=[];const push=u=>{if(u&&!out.includes(u)&&out.length<3)out.push(u);};
 push(p&&p.image_url);(Array.isArray(p&&p.images)?p.images:[]).forEach(x=>push(imgUrl(x)));return out;};
const img=(p,cls)=>p.image_url?`<img class="${cls||''}" src="${esc(p.image_url)}" alt="Camisa ${esc(p.title)}" loading="lazy" onerror="this.outerHTML='<div class=\\'ph ${cls||''}\\' aria-hidden=true>👕</div>'">`
 :`<div class="ph ${cls||''}" aria-hidden="true">👕</div>`;
/* Plus Size (3XL/4XL com acréscimo): preço exibido acompanha o tamanho
   escolhido; sem tamanho escolhido, só mostra o acréscimo se não houver
   tamanho normal em estoque (aí o preço real é o Plus). Padrão automático
   +15 varejo/+10 atacado quando o campo do produto está vazio; 0 no
   painel desliga o acréscimo daquela camisa. */
const onlyPlusInStock=p=>K.SIZES.some(sz=>K.isPlusSize(sz)&&K.stockOf(p,sz)>0)
 &&!K.SIZES.some(sz=>!K.isPlusSize(sz)&&K.stockOf(p,sz)>0);
const displaySize=(p,sel)=>sel||(onlyPlusInStock(p)?'3XL':null);
function plusNote(p,size){const extra=K.plusExtraOf(p,'varejo');
 if(!extra||!K.SIZES.some(sz=>K.isPlusSize(sz)&&K.stockOf(p,sz)>0))return '';
 return K.isPlusSize(size)
  ?`<div class="plusnote">Plus Size ${esc(size)}: já inclui +${K.money(extra)} no varejo</div>`
  :`<div class="plusnote">3XL/4XL (Plus Size): +${K.money(extra)} no varejo</div>`;}
function wLine(p,size){const w=K.unitPrice(p,size,'atacado');
 return w!==null
 ?`<div class="wprice">Atacado a partir de 6 peças: ${K.money(w)} por peça${K.isPlusSize(size)&&K.plusExtraOf(p,'atacado')?' (Plus Size '+esc(size)+')':''}</div>`
 :`<div class="wprice">Atacado a partir de 6 peças — consulte no WhatsApp</div>`;}
const cartItem=(p,size)=>({product_id:p.id,sku:p.sku,title:p.title,club:p.club,type:p.type,size,qty:1,
 retail_price:Number(p.retail_price),wholesale_price:p.wholesale_price,
 plus_retail_extra:p.plus_retail_extra??null,
 plus_wholesale_extra:p.plus_wholesale_extra??null,image_url:p.image_url||''});
const isOut=p=>p.sold_out===true||K.SIZES.every(sz=>K.stockOf(p,sz)<=0);
function card(p){const selSize=cardSize[p.id]||null,showSize=displaySize(p,selSize);
 const sizes=K.SIZES.map(sz=>{const st=K.stockOf(p,sz);
  return `<button data-csize="${esc(p.id)}|${sz}" aria-pressed="${sz===selSize}" ${st<=0?'disabled':''}>${sz}</button>`}).join('');
 const fav=favs.includes(p.id),photos=photosOf(p);
 /* Mais de uma foto (frente/costas): setinhas + bolinhas na miniatura.
    As fotos extras NÃO entram no HTML inicial — só carregam ao passar. */
 const photoNav=photos.length>1?`<button type="button" class="photonav prev" data-photoprev="${esc(p.id)}" aria-label="Foto anterior de ${esc(p.title)}">‹</button><button type="button" class="photonav next" data-photonext="${esc(p.id)}" aria-label="Próxima foto de ${esc(p.title)}">›</button><span class="photodots" aria-hidden="true">${photos.map((u,i)=>`<i class="${i===0?'on':''}"></i>`).join('')}</span>`:'';
 return `<article class="card${isOut(p)?' esgotada':''}">
 <div class="cardmedia${photos.length>1?' hasphotos':''}"><span class="typebadge">${esc(p.type||'')}</span>
 <button class="favheart" data-fav="${esc(p.id)}" aria-pressed="${fav}" aria-label="${fav?'Desfavoritar':'Favoritar'} ${esc(p.title)}">${fav?'♥':'♡'}</button>
 <button class="cardimg" data-open="${esc(p.id)}" aria-label="Abrir ${esc(p.title)}">${img({...p,image_url:photos[0]||p.image_url},'cardphoto')}</button>${photoNav}</div>
 <div class="bd">
 <div class="mut up">${esc(p.club)}${p.category?' · '+esc(p.category):''}</div>
 <h3><button class="cardtitle" data-open="${esc(p.id)}">${esc(p.title)}</button></h3>
 <div class="sizelabel">Tamanho</div>
 <div class="sizes small" role="group" aria-label="Tamanhos de ${esc(p.title)}">${sizes}</div>
 <p class="choose">Escolha um tamanho para adicionar.</p>
 <div class="pricerow"><span>VAREJO</span><strong data-cardprice="${esc(p.id)}">${K.money(K.unitPrice(p,showSize,'varejo')??p.retail_price)}</strong></div><div data-cardw="${esc(p.id)}">${wLine(p,showSize)}${plusNote(p,showSize)}</div>${isOut(p)?'<div class="outbadge">Esgotada</div>':''}
 <div class="cardactions"><button class="btn add" data-cadd="${esc(p.id)}">+ Adicionar</button>
 <button class="btn ghost" data-open="${esc(p.id)}">Detalhes</button></div>
 </div></article>`;}
const cardSize={};
function bindCards(root){root.querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>openDetail(b.dataset.open));
 root.querySelectorAll('[data-csize]').forEach(b=>b.onclick=()=>{const [id,sz]=b.dataset.csize.split('|');cardSize[id]=sz;
  b.parentElement.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x===b?'true':'false'));
  const p=products.find(x=>x.id===id),art=b.closest('.card');if(!p||!art)return;
  const pr=art.querySelector('[data-cardprice]'),wl=art.querySelector('[data-cardw]');
  if(pr)pr.textContent=K.money(K.unitPrice(p,sz,'varejo')??p.retail_price);
  if(wl)wl.innerHTML=wLine(p,sz)+plusNote(p,sz);});
 root.querySelectorAll('[data-cadd]').forEach(b=>b.onclick=()=>{const p=products.find(x=>x.id===b.dataset.cadd);if(!p)return;
  const size=cardSize[p.id];if(!size){toast('Escolha um tamanho na camisa para adicionar.');return;}
  const ex=cart.find(i=>i.product_id===p.id&&i.size===size);
  if(ex)ex.qty++;else cart.push(cartItem(p,size));
  saveCart();toast('Camisa na sacola ✓');});
 /* Passar as fotos na miniatura, sem abrir o detalhe e sem re-renderizar
    o card (tamanho escolhido e sacola ficam intactos). A foto extra só é
    pedida ao servidor neste momento. */
 const showPhoto=(media,p,delta)=>{const photos=photosOf(p);if(photos.length<2)return;
  const cur=+(media.dataset.photoIndex||0);
  const idx=(cur+delta+photos.length)%photos.length;
  media.dataset.photoIndex=idx;
  const im=media.querySelector('img.cardphoto');
  if(im){im.src=photos[idx];im.alt=`Camisa ${p.title} — foto ${idx+1} de ${photos.length}`;}
  media.querySelectorAll('.photodots i').forEach((d,i)=>d.classList.toggle('on',i===idx));};
 root.querySelectorAll('[data-photoprev],[data-photonext]').forEach(b=>b.onclick=e=>{
  e.preventDefault();e.stopPropagation();
  const p=products.find(x=>x.id===(b.dataset.photoprev||b.dataset.photonext));if(!p)return;
  showPhoto(b.closest('.cardmedia'),p,b.dataset.photoprev?-1:1);});
 /* Swipe com o dedo na foto (celular). O CSS põe touch-action:pan-y na
    foto de card com várias fotos: o navegador rola a página na vertical,
    mas o gesto horizontal fica com a gente e troca a foto — a fileira não
    arrasta junto. Card de foto única não tem isso e rola a fileira normal. */
 root.querySelectorAll('.cardmedia.hasphotos').forEach(media=>{
  const p=products.find(x=>x.id===media.querySelector('[data-photonext]').dataset.photonext);
  if(!p)return;let x0=null,swiped=false;
  media.addEventListener('pointerdown',e=>{
   if(e.target.closest('.photonav,.favheart')){x0=null;return;}
   x0=e.clientX;swiped=false;});
  media.addEventListener('pointerup',e=>{if(x0==null)return;
   const dx=e.clientX-x0;x0=null;
   if(Math.abs(dx)>=36){swiped=true;showPhoto(media,p,dx<0?1:-1);}});
  media.addEventListener('pointercancel',()=>{x0=null;});
  /* Depois do swipe, o clique que vem em seguida não abre o detalhe. */
  media.addEventListener('click',e=>{if(swiped){swiped=false;
   e.preventDefault();e.stopPropagation();}},true);});
 root.querySelectorAll('[data-fav]').forEach(b=>b.onclick=()=>{const id=b.dataset.fav;
  favs=favs.includes(id)?favs.filter(x=>x!==id):[...favs,id];
  localStorage.setItem('af_favs',JSON.stringify(favs));render();});}
/* Setinhas do desktop para fileiras/categorias: rolam ~uma tela por clique,
   somem no início/fim e quando o conteúdo cabe inteiro. No celular ficam
   ocultas pelo CSS e a rolagem continua no dedo. */
function setupScroller(scroller,prev,next){
 if(!scroller||!prev||!next)return;
 const update=()=>{const max=scroller.scrollWidth-scroller.clientWidth;
  const cabe=max<=4;
  prev.disabled=cabe||scroller.scrollLeft<=4;
  next.disabled=cabe||scroller.scrollLeft>=max-4;
  prev.classList.toggle('is-hidden',prev.disabled);
  next.classList.toggle('is-hidden',next.disabled);};
 scroller._updateScrollButtons=update;
 if(scroller.dataset.scrollbtns){update();return;}
 scroller.dataset.scrollbtns='1';
 const passo=()=>Math.max(240,Math.round(scroller.clientWidth*.9));
 const comportamento=()=>matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth';
 prev.onclick=()=>scroller.scrollBy({left:-passo(),behavior:comportamento()});
 next.onclick=()=>scroller.scrollBy({left:passo(),behavior:comportamento()});
 scroller.addEventListener('scroll',update,{passive:true});
 window.addEventListener('resize',update);
 if(window.ResizeObserver)new ResizeObserver(update).observe(scroller);
 if(document.fonts&&document.fonts.ready)document.fonts.ready.then(update);
 requestAnimationFrame(update);}
function setupScrollers(root){(root||document).querySelectorAll('.rowwrap').forEach(w=>
 setupScroller(w.querySelector('.row'),w.querySelector('.scrollbtn.prev'),w.querySelector('.scrollbtn.next')));}
let shelfSeq=0;
function shelf(title,list,action){list=[...list].sort((a,b)=>isOut(a)-isOut(b));
 const rowId='fileira-'+(++shelfSeq);
 return list.length?`<section class="shelf"><div class="shelfhead"><h2>${esc(title)}</h2>${action?`<button class="seeall" data-shelf="${esc(action)}">Ver todas</button>`:''}</div>
 <div class="rowwrap"><button class="scrollbtn prev is-hidden" type="button" aria-label="Ver camisas anteriores" aria-controls="${rowId}" disabled>‹</button><div class="row" id="${rowId}">${list.slice(0,8).map(card).join('')}</div><button class="scrollbtn next is-hidden" type="button" aria-label="Ver mais camisas" aria-controls="${rowId}" disabled>›</button></div><p class="drag">Arraste para o lado para ver mais →</p></section>`:'';}
function heroTile(p,big){return `<button class="herotile${big?' big':''}" data-open="${esc(p.id)}" aria-label="Abrir ${esc(p.title)}">
 ${img(p)}<span class="heroinfo"><strong>${esc(p.title)}</strong><em>${K.money(p.retail_price)} no varejo</em></span></button>`;}
function renderHome(){const pub=products.filter(p=>p.published!==false&&!isOut(p));
 /* Hero escolhido no painel (Hero 1/2/3); espaço vazio/inválido ou
    coluna ainda inexistente = automático (destaques primeiro). */
 const hero=K.heroProducts(products,settings&&settings.hero_product_ids);
 const cats=[...new Set(pub.map(p=>p.category).filter(Boolean))];
 const blocks=cats.length?cats.map(c=>({label:c,count:pub.filter(p=>p.category===c).length,kind:'category',value:c}))
  :['Torcedor','Jogador','Retrô'].map(t=>({label:t,count:pub.filter(p=>p.type===t).length,kind:'type',value:t})).filter(b=>b.count);
 $('#app').innerHTML=`
 <section class="hero"><span class="seal">AMORA FUT STREETWEAR</span>
 <h1>NÃO É SÓ CAMISA.<br><span>É O SEU MANTO.</span></h1>
 ${hero.length?`<div class="herogrid">${hero.map((p,i)=>heroTile(p,i===0)).join('')}</div>`:''}
 <p>Escolha a camisa e o tamanho, monte a sacola e feche só com nome, telefone e e-mail. Sem cadastro e sem senha: você recebe um código para acompanhar o pedido.</p>
 <div class="infoboxes">
 <div><strong>Varejo por modelo</strong><span>preço em cada camisa</span></div>
 <div><strong>Atacado 6+ peças</strong><span>pode misturar modelos</span></div>
 <div><strong>Pix na tela</strong><span>com código do pedido</span></div></div>
 <section class="wholesale-banner"><div class="six">6+<small>PEÇAS</small></div><div>
 <strong>ATACADO A PARTIR DE 6 PEÇAS</strong>
 <p>Pode misturar modelos, times, tamanhos e versões. Valor definido aparece embaixo do varejo; sem valor, consulte no WhatsApp.</p>
 <p class="wholesale-plus">Com 15+ peças o preço melhora — e com 30+ melhora ainda mais. Chama no WhatsApp.</p>
 <a href="${waLink('Olá! Quero saber os valores de atacado a partir de 6 peças — e com 15 ou 30 peças, como fica o preço?')}" target="_blank" rel="noopener">Consultar valores →</a></div></section>
 <div class="heroactions"><button class="btn pink" data-home="destaques">Ver destaques</button>
 <button class="btn outline" data-home="catalogo">Abrir catálogo</button></div>
 <div class="checkstrip"><span>✓ ${pub.length} modelos disponíveis</span><span>✓ Tamanhos conforme o estoque</span>
 <span>✓ Atacado a partir de 6 peças</span><span>✓ 15+ e 30+ peças: preço ainda melhor</span><span>✓ Atendimento no WhatsApp</span></div>
 </section>
 ${shelf('Destaques',pub.filter(p=>p.featured),'destaques')}
 <div class="catblocks">${blocks.map(b=>`<button data-block="${b.kind}|${esc(b.value)}"><span>${esc(b.label)}</span><em>${b.count} modelos no catálogo →</em></button>`).join('')}</div>
 ${shelf('Torcedor',pub.filter(p=>p.type==='Torcedor'),'Torcedor')}
 ${shelf('Jogador',pub.filter(p=>p.type==='Jogador'),'Jogador')}
 ${shelf('Retrô',pub.filter(p=>p.type==='Retrô'),'Retrô')}
 ${recent.length?shelf('Vistas recentemente',recent.map(id=>pub.find(p=>p.id===id)).filter(Boolean)):''}`;
 bindCards($('#app'));setupScrollers($('#app'));
 const go=a=>{if(a==='destaques')view={name:'catalog',featured:true};
  else if(a==='catalogo')view={name:'catalog'};else view={name:'catalog',type:a};render();window.scrollTo(0,0);};
 $('#app').querySelectorAll('[data-home]').forEach(b=>b.onclick=()=>go(b.dataset.home));
 $('#app').querySelectorAll('[data-shelf]').forEach(b=>b.onclick=()=>go(b.dataset.shelf));
 $('#app').querySelectorAll('[data-block]').forEach(b=>b.onclick=()=>{const[k,v]=b.dataset.block.split('|');
  view=k==='category'?{name:'catalog',category:v}:{name:'catalog',type:v};render();window.scrollTo(0,0);});}
function filtered(){let l=products.filter(p=>p.published!==false&&!isOut(p));const f=view;
 if(f.club)l=l.filter(p=>p.club===f.club);if(f.type)l=l.filter(p=>p.type===f.type);
 if(f.category)l=l.filter(p=>p.category===f.category);if(f.featured)l=l.filter(p=>p.featured);
 if(f.q){const q=K.norm(f.q);l=l.filter(p=>K.norm([p.club,p.title,p.type,p.season,p.sku].join(' ')).includes(q));}
 if(f.size)l=l.filter(p=>K.stockOf(p,f.size)>0);
 if(f.sort==='menor')l.sort((a,b)=>a.retail_price-b.retail_price);
 if(f.sort==='maior')l.sort((a,b)=>b.retail_price-a.retail_price);
 if(f.sort==='nome')l.sort((a,b)=>a.title.localeCompare(b.title));return l;}
function renderCatalog(){const clubs=[...new Set(products.map(p=>p.club))];
 $('#app').innerHTML=`<h1>${esc(view.club||view.category||view.type||(view.featured?'Destaques':view.q?'Busca: '+view.q:'Catálogo'))}</h1>
 <div class="filters">
 <select id="fClub" aria-label="Clube"><option value="">Todos os clubes</option>${clubs.map(c=>`<option ${view.club===c?'selected':''}>${esc(c)}</option>`).join('')}</select>
 <select id="fType" aria-label="Tipo"><option value="">Todos os tipos</option>${['Torcedor','Jogador','Retrô','Kit treino','Kit infantil'].map(t=>`<option ${view.type===t?'selected':''}>${t}</option>`).join('')}</select>
 <select id="fSize" aria-label="Tamanho disponível"><option value="">Qualquer tamanho</option>${K.SIZES.map(s=>`<option ${view.size===s?'selected':''}>${s}</option>`).join('')}</select>
 <select id="fSort" aria-label="Ordenar"><option value="">Destaques</option>
 <option value="menor" ${view.sort==='menor'?'selected':''}>Menor preço</option>
 <option value="maior" ${view.sort==='maior'?'selected':''}>Maior preço</option>
 <option value="nome" ${view.sort==='nome'?'selected':''}>Nome</option></select></div>
 <div class="grid">${filtered().map(card).join('')||'<p class="notice">Nenhuma camisa encontrada. Tente outra busca ou fale no WhatsApp.</p>'}</div>`;
 bindCards($('#app'));
 const upd=()=>{view={...view,club:$('#fClub').value||undefined,type:$('#fType').value||undefined,size:$('#fSize').value||undefined,sort:$('#fSort').value||undefined};render();};
 ['fClub','fType','fSize','fSort'].forEach(id=>$('#'+id).onchange=upd);}
function openDetail(id){const p=products.find(x=>x.id===id);if(!p)return;const photos=photosOf(p);
 recent=[id,...recent.filter(x=>x!==id)].slice(0,8);localStorage.setItem('af_recent',JSON.stringify(recent));
 let size=null;const d=$('#detail');
 d.innerHTML=`<button class="iconbtn" id="dClose" aria-label="Fechar">✕ Fechar</button>
 <h2>${esc(p.title)}</h2><p class="mut">${esc(p.club)} · ${esc(p.type)}${p.season?' · '+esc(p.season):''}${p.supplier?' · '+esc(p.supplier):''} · ${esc(p.sku||'')}</p>
 ${photos.length?`<img class="zoom" id="dImg" src="${esc(photos[0])}" alt="Camisa ${esc(p.title)} — toque para ampliar">`:'<div class="ph zoom">👕</div>'}
 ${photos.length>1?`<div class="thumbs" role="group" aria-label="Fotos da camisa">${photos.map((u,i)=>
  `<button type="button" data-thumb="${i}" aria-pressed="${i===0}" aria-label="Ver foto ${i+1} de ${photos.length}"><img src="${esc(u)}" alt="" loading="lazy"></button>`).join('')}</div>`:''}
 <div class="price" id="dPrice">${K.money(K.unitPrice(p,displaySize(p,null),'varejo')??p.retail_price)}</div><div id="dWline">${wLine(p,displaySize(p,null))}${plusNote(p,displaySize(p,null))}</div>
 ${p.description?`<p>${esc(p.description)}</p>`:''}
 <h3>Escolha o tamanho (obrigatório)</h3><div class="sizes" role="group" aria-label="Tamanhos">
 ${K.SIZES.map(s=>{const st=K.stockOf(p,s);return `<button data-size="${s}" aria-pressed="false" ${st<=0?'disabled':''}>${s}${st<=0?' (esgotado)':''}</button>`}).join('')}</div>
 <p class="mut">Guia de tamanhos: confira as medidas com a loja no WhatsApp antes de fechar, se tiver dúvida. Não publicamos medidas não conferidas.</p>
 <p class="err" id="dErr"></p>
 <button class="btn" id="dAdd">Adicionar à sacola</button>
 <p><button class="btn ghost" id="dShare">Compartilhar camisa</button></p>`;
 d.showModal();$('#dClose').onclick=()=>d.close();
 const im=$('#dImg');if(im)im.onclick=()=>{im.style.maxHeight=im.style.maxHeight==='90vh'?'60vh':'90vh';};
 d.querySelectorAll('[data-thumb]').forEach(b=>b.onclick=()=>{if(!im)return;
  im.src=photos[+b.dataset.thumb];
  d.querySelectorAll('[data-thumb]').forEach(x=>x.setAttribute('aria-pressed',x===b?'true':'false'));});
 d.querySelectorAll('[data-size]').forEach(b=>b.onclick=()=>{size=b.dataset.size;
  d.querySelectorAll('[data-size]').forEach(x=>x.setAttribute('aria-pressed',x===b?'true':'false'));
  $('#dPrice').textContent=K.money(K.unitPrice(p,size,'varejo')??p.retail_price);
  $('#dWline').innerHTML=wLine(p,size)+plusNote(p,size);});
 $('#dShare').onclick=async()=>{const data={title:p.title,text:`${p.title} — ${K.money(p.retail_price)} na Amora Fut`,url:location.href};
  if(navigator.share)await navigator.share(data).catch(()=>{});
  else{await navigator.clipboard.writeText(data.text+' '+data.url).catch(()=>{});toast('Link copiado.');}};
 $('#dAdd').onclick=()=>{if(!size){$('#dErr').textContent='Escolha um tamanho para continuar.';return;}
  const ex=cart.find(i=>i.product_id===p.id&&i.size===size);
  if(ex)ex.qty++;else cart.push(cartItem(p,size));
  saveCart();d.close();toast('Camisa na sacola ✓');};}
function lineHtml(l,editable,order){return `<div class="line">${l.image_url?`<img src="${esc(l.image_url)}" alt="">`:'<div class="ph">👕</div>'}
 <div style="flex:1"><strong>${esc(l.title)}</strong><div class="mut">${esc(l.type||'')} · Tamanho ${esc(l.size)}${l.plus_extra>0?' · Plus Size':''} · ${l.qty} × ${K.money(l.unit_price)} (${esc(K.appliedLabel(order,l))})</div>
 <strong>${K.money(l.line_total)}</strong></div>
 ${editable?`<div><button class="iconbtn" data-dec="${esc(l.product_id)}|${esc(l.size)}" aria-label="Diminuir">−</button>
 <button class="iconbtn" data-inc="${esc(l.product_id)}|${esc(l.size)}" aria-label="Aumentar">+</button>
 <button class="iconbtn" data-del="${esc(l.product_id)}|${esc(l.size)}" aria-label="Remover">✕</button></div>`:''}</div>`;}
function summaryHtml(pr,ship){const shipPrice=ship?ship.price:0;return `
 ${pr.missing_for_wholesale>0?`<div class="notice">Faltam <strong>${pr.missing_for_wholesale} peça(s)</strong> para o atacado a partir de 6 — pode misturar modelos.<div class="progress"><i style="width:${Math.min(100,pr.qty/6*100)}%"></i></div></div>`:''}
 ${pr.blocked?`<div class="notice warn"><strong>Atacado com valor a confirmar:</strong> falta definir o valor de ${pr.missing.map(m=>esc(m.title)).join(', ')}. O pedido fica “Aguardando confirmação do valor”, o Pix fica bloqueado e a loja confirma o total final no WhatsApp antes de você pagar. Subtotal de referência no varejo: ${K.money(pr.reference_total)} (não pague esse valor).</div>`:''}
 ${pr.type==='atacado'&&!pr.blocked?`<div class="notice ok">Atacado aplicado por modelo. Você economiza ${K.money(pr.savings)} em relação ao varejo.</div>`:''}
 ${ship?`<p>Camisas: ${pr.blocked?'a confirmar':K.money(pr.total)}<br>Frete (${esc(ship.service)}): ${K.money(ship.price)}</p>`:''}
 <p><strong>Total ${pr.blocked?'(a confirmar)':ship?'(com frete)':''}: ${pr.blocked?'—':K.money(pr.total+shipPrice)}</strong><br>
 <span class="mut">${ship?'Frete calculado pelo CEP informado. Preencha os dados de entrega abaixo para a loja gerar sua etiqueta de envio.':'Frete a combinar no WhatsApp — não está incluído neste total e não é grátis.'}</span></p>`;}
function renderCart(){const pr=K.priceCart(cart);
 $('#app').innerHTML=`<h1>Sacola</h1>${cart.length?pr.lines.map(l=>lineHtml(l,true,pr)).join('')+summaryHtml(pr)+
 `<button class="btn" id="goCheckout">Finalizar pedido</button>`:'<p class="notice">Sua sacola está vazia.</p>'}`;
 const op=(attr,fn)=>$('#app').querySelectorAll('['+attr+']').forEach(b=>b.onclick=()=>{const[id,size]=b.getAttribute(attr).split('|');
  const it=cart.find(i=>i.product_id===id&&i.size===size);fn(it);cart=cart.filter(i=>i.qty>0);saveCart();render();});
 op('data-inc',i=>i.qty++);op('data-dec',i=>i.qty--);op('data-del',i=>i.qty=0);
 const g=$('#goCheckout');if(g)g.onclick=()=>{view={name:'checkout'};render();window.scrollTo(0,0);};}
function freightHtml(pr){const f=freight&&freight.qty===pr.qty?freight:null;
 return `<div class="notice" id="freightBox"><h3>Frete</h3>
 <div class="field"><label for="ckCep">Seu CEP</label>
 <div style="display:flex;gap:8px"><input id="ckCep" inputmode="numeric" autocomplete="postal-code"
  placeholder="Ex.: 60000-000" maxlength="9" value="${f?esc(f.cep):''}" style="flex:1">
 <button type="button" class="btn ghost" id="ckFrete" style="width:auto">Calcular frete</button></div></div>
 <div id="freightOut">${f?freightOptionsHtml(f):'<p class="mut">Digite o CEP para ver preço e prazo, ou siga sem calcular e combine no WhatsApp.</p>'}</div>
 <p class="err" id="freightErr"></p></div>`;}
function freightOptionsHtml(f){return f.options.map((o,i)=>`
 <label class="freightopt"><input type="radio" name="ship" value="${i}" ${f.selected===i?'checked':''}>
 <span><strong>${esc(o.transportadora)} ${esc(o.servico)}</strong>
 ${o.prazo_dias?`<span class="mut">· até ${o.prazo_dias} dia(s) úteis</span>`:''}</span>
 <strong>${K.money(o.preco)}</strong></label>`).join('')
 +`<label class="freightopt"><input type="radio" name="ship" value="-1" ${f.selected===-1?'checked':''}>
 <span><strong>Combinar no WhatsApp</strong> <span class="mut">· retirada ou frete a combinar</span></span><strong>—</strong></label>`;}
const selectedShip=pr=>{const f=freight&&freight.qty===pr.qty?freight:null;
 if(!f||f.selected==null||f.selected<0)return null;const o=f.options[f.selected];
 return o?{cep:f.cep.replace(/\D/g,''),service:(o.transportadora+' '+o.servico).trim(),service_id:o.servico_id||K.superfreteServiceId(o.servico),price:o.preco}:null;};

/* Dados de entrega: só quando o cliente escolhe frete calculado
   (a etiqueta SuperFrete é gerada a partir do site). "Combinar no
   WhatsApp"/retirada segue sem endereço completo, como antes.
   ViaCEP é só ajuda: se falhar/sem internet, digita tudo na mão. */
function deliveryHtml(){return `<div class="notice" id="deliveryBox" hidden>
 <h3>Dados de entrega</h3>
 <p class="mut">Para a loja gerar sua etiqueta de envio. Confira com calma: é para este endereço que a camisa vai.</p>
 <div class="field"><label for="dlName">Nome completo de quem vai receber</label>
 <input id="dlName" autocomplete="name" placeholder="Nome e sobrenome"></div>
 <div class="field"><label for="dlDoc">CPF de quem vai receber</label>
 <input id="dlDoc" inputmode="numeric" autocomplete="off" placeholder="000.000.000-00" maxlength="14">
 <span class="mut">A transportadora exige o CPF do destinatário para emitir a etiqueta.</span></div>
 <div class="field"><label for="dlCep">CEP de entrega</label>
 <input id="dlCep" inputmode="numeric" autocomplete="postal-code" placeholder="60000-000" maxlength="9"></div>
 <div class="field"><label for="dlStreet">Rua / avenida</label>
 <input id="dlStreet" autocomplete="address-line1"></div>
 <div style="display:flex;gap:8px">
 <div class="field" style="flex:1"><label for="dlNumber">Número</label>
 <input id="dlNumber" autocomplete="address-line2" placeholder="Ex.: 123 ou S/N"></div>
 <div class="field" style="flex:2"><label for="dlComplement">Complemento (opcional)</label>
 <input id="dlComplement" placeholder="Apto, bloco, ponto de referência…"></div></div>
 <div class="field"><label for="dlDistrict">Bairro</label><input id="dlDistrict"></div>
 <div style="display:flex;gap:8px">
 <div class="field" style="flex:2"><label for="dlCity">Cidade</label><input id="dlCity"></div>
 <div class="field" style="flex:1"><label for="dlState">Estado (UF)</label>
 <select id="dlState"><option value="">UF</option>${K.UFS.map(u=>`<option>${u}</option>`).join('')}</select></div></div>
 <p class="mut" id="dlCepMsg"></p></div>`;}
async function fillByCep(cep){const msg=$('#dlCepMsg');
 try{const r=await fetch('https://viacep.com.br/ws/'+cep+'/json/');
  const d=await r.json().catch(()=>null);
  if(!d||d.erro){if(msg)msg.textContent='CEP não encontrado na busca automática — confira o CEP ou digite o endereço na mão.';return;}
  const set=(id,v)=>{const el=$(id);if(el&&v&&!el.value.trim())el.value=v;};
  set('#dlStreet',d.logradouro);set('#dlDistrict',d.bairro);
  set('#dlCity',d.localidade);if(d.uf)$('#dlState').value=d.uf;
  if(msg)msg.textContent='Endereço preenchido pelo CEP — confira rua, número e bairro.';
 }catch(e){if(msg)msg.textContent='Não deu para buscar o endereço pelo CEP agora — digite na mão, sem problema.';}}
const deliveryValues=()=>({name:$('#dlName').value,document:$('#dlDoc').value,
 cep:$('#dlCep').value,street:$('#dlStreet').value,number:$('#dlNumber').value,
 complement:$('#dlComplement').value,district:$('#dlDistrict').value,
 city:$('#dlCity').value,state:$('#dlState').value});
function renderCheckout(){const pr=K.priceCart(cart);if(!cart.length){view={name:'cart'};return render();}
 if(freight&&freight.qty!==pr.qty)freight=null;
 const ship=selectedShip(pr);
 $('#app').innerHTML=`<h1>Finalizar pedido</h1>${pr.lines.map(l=>lineHtml(l,true,pr)).join('')}
 <div id="ckSummary">${summaryHtml(pr,ship)}</div>${freightHtml(pr)}
 <form id="ck" novalidate>
 <div class="field"><label for="ckName">Seu nome</label><input id="ckName" autocomplete="name" required></div>
 <div class="field"><label for="ckPhone">Telefone / WhatsApp (com DDD)</label><input id="ckPhone" inputmode="tel" autocomplete="tel" placeholder="85 99999-9999" required></div>
 <div class="field"><label for="ckEmail">E-mail</label><input id="ckEmail" type="email" autocomplete="email" required></div>
 ${deliveryHtml()}
 <p class="mut" id="ckPrivacy">Guardamos nome, telefone e e-mail para você acompanhar o pedido. Com frete calculado, guardamos também CPF e endereço de entrega só para gerar a etiqueta de envio.</p>
 <p class="err" id="ckErr"></p>
 <button class="btn" id="ckBtn" type="submit">Confirmar pedido${pr.blocked?'':' — '+K.money(pr.total+(ship?ship.price:0))}</button></form>`;
 const refreshTotals=()=>{const p2=K.priceCart(cart),s2=selectedShip(p2);
  $('#ckSummary').innerHTML=summaryHtml(p2,s2);
  $('#ckBtn').textContent='Confirmar pedido'+(p2.blocked?'':' — '+K.money(p2.total+(s2?s2.price:0)));};
 const toggleDelivery=()=>{const s2=selectedShip(K.priceCart(cart));
   $('#deliveryBox').hidden=!s2;
   if(s2){if(!$('#dlName').value.trim())$('#dlName').value=$('#ckName').value;
    $('#dlCep').value=K.maskCEP(s2.cep);}};
 const bindShip=()=>{$('#app').querySelectorAll('input[name=ship]').forEach(r=>r.onchange=()=>{
   if(freight)freight.selected=Number(r.value);refreshTotals();toggleDelivery();});};
 bindShip();toggleDelivery();
 $('#dlDoc').oninput=e=>{e.target.value=K.maskCPF(e.target.value);};
 $('#dlCep').oninput=e=>{e.target.value=K.maskCEP(e.target.value);};
 $('#dlCep').onblur=e=>{const cep=e.target.value.replace(/\D/g,'');
  if(cep.length===8)fillByCep(cep);};
 $('#ckCep').oninput=e=>{e.target.value=K.maskCEP(e.target.value);};
 $('#ckFrete').onclick=async()=>{const cep=$('#ckCep').value.replace(/\D/g,'');
  $('#freightErr').textContent='';
  if(cep.length!==8)return $('#freightErr').textContent='Informe um CEP válido com 8 dígitos.';
  const btn=$('#ckFrete');btn.disabled=true;btn.textContent='Calculando…';
  try{
   if(C.demo)throw new Error('demonstração');
   const r=await AmoraDB.quoteFreight(cep,pr.qty,pr.blocked?pr.reference_total:pr.total);
   if(!r||!Array.isArray(r.opcoes)||!r.opcoes.length)throw new Error('sem opções');
   freight={cep,qty:pr.qty,options:r.opcoes,selected:0};
   $('#freightOut').innerHTML=freightOptionsHtml(freight);bindShip();refreshTotals();toggleDelivery();fillByCep(cep);
  }catch(e){freight=null;refreshTotals();toggleDelivery();
   $('#freightOut').innerHTML='<p class="mut">Não foi possível calcular o frete agora — sem problema: finalize o pedido e combine o frete no WhatsApp.</p>';}
  btn.disabled=false;btn.textContent='Calcular frete';};
 const op=(attr,fn)=>$('#app').querySelectorAll('['+attr+']').forEach(b=>b.onclick=()=>{const[id,size]=b.getAttribute(attr).split('|');
  const it=cart.find(i=>i.product_id===id&&i.size===size);fn(it);cart=cart.filter(i=>i.qty>0);saveCart();render();});
 op('data-inc',i=>i.qty++);op('data-dec',i=>i.qty--);op('data-del',i=>i.qty=0);
 let sending=false;
 /* Nonce por fechamento: mesma chave em retry/clique duplo deste
    fechamento, chave nova na próxima compra (pedido cancelado ou
    já pago com os mesmos itens não pode ser reutilizado). */
 let ckNonce=Date.now().toString(36)+Math.random().toString(36).slice(2,8);
 $('#ck').onsubmit=async e=>{e.preventDefault();if(sending)return;
  const name=$('#ckName').value.trim(),ph=K.validatePhoneBR($('#ckPhone').value),email=$('#ckEmail').value.trim();
  if(name.length<2)return $('#ckErr').textContent='Informe seu nome.';
  if(!ph.ok)return $('#ckErr').textContent=ph.error;
  if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))return $('#ckErr').textContent='Informe um e-mail válido.';
  const shipNow=selectedShip(K.priceCart(cart));
  let delivery=null;
  if(shipNow){const dv=K.validateDelivery(deliveryValues());
   if(!dv.ok)return $('#ckErr').textContent=dv.error;
   if(dv.payload.cep!==shipNow.cep)
    return $('#ckErr').textContent='O CEP de entrega está diferente do CEP cotado. Calcule o frete de novo com o CEP certo.';
   delivery=dv.payload;}
  sending=true;$('#ckBtn').disabled=true;$('#ckBtn').textContent='Registrando…';
  const payload={customer_name:name,phone:ph.digits,email,
   idempotency_key:K.idempotencyKey(cart,ph.digits,ckNonce)+(shipNow?'-f'+shipNow.price:''),
   items:cart.map(i=>({product_id:i.product_id,size:i.size,qty:i.qty}))};
  if(shipNow){payload.shipping=shipNow;payload.delivery=delivery;}
  try{
   if(C.demo){lastOrder={code:'DEMO-'+Date.now().toString(36).toUpperCase(),type:pr.type,status:pr.status,
     total:pr.total==null?null:pr.total+(shipNow?shipNow.price:0),reference_total:pr.reference_total,
     shipping_price:shipNow?shipNow.price:null,shipping_service:shipNow?shipNow.service:null,
     shipping_cep:shipNow?shipNow.cep:null,shipping_service_id:shipNow?shipNow.service_id:null,
     customer_document:delivery?delivery.document:null,ship_name:delivery?delivery.name:null,
     ship_street:delivery?delivery.street:null,ship_number:delivery?delivery.number:null,
     ship_complement:delivery?delivery.complement:null,ship_district:delivery?delivery.district:null,
     ship_city:delivery?delivery.city:null,ship_state:delivery?delivery.state:null,
     created_at:new Date().toISOString(),lines:pr.lines,
     customer_name:name,phone:ph.digits,email,demo:true};
    const all=JSON.parse(localStorage.getItem('af_demo_orders')||'[]');all.push(lastOrder);
    localStorage.setItem('af_demo_orders',JSON.stringify(all));}
   else{let r=await AmoraDB.createOrder(payload);lastOrder=Array.isArray(r)?r[0]:r;
    /* Chave antiga colidiu com pedido cancelado: gera chave nova e
       cria pedido novo automaticamente, uma vez. */
    if(lastOrder&&lastOrder.status==='cancelado'){
     ckNonce=Date.now().toString(36)+Math.random().toString(36).slice(2,8);
     payload.idempotency_key=K.idempotencyKey(cart,ph.digits,ckNonce)+(shipNow?'-f'+shipNow.price:'');
     r=await AmoraDB.createOrder(payload);lastOrder=Array.isArray(r)?r[0]:r;}
    lastOrder.lines=pr.lines;
    /* Se o banco ainda não grava frete (SQL 008 pendente), o total do Pix
       é o do servidor (sem frete): avisa honesto em vez de prometer. */
    if(shipNow&&Number(lastOrder.shipping_price)!==shipNow.price)lastOrder.shipping_pending=true;
    /* SQL 013 pendente: endereço não gravou — avisa honesto p/ passar no WhatsApp. */
    if(shipNow&&delivery&&!lastOrder.ship_city)lastOrder.delivery_pending=true;}
   cart=[];saveCart();freight=null;view={name:'order'};render();window.scrollTo(0,0);
  }catch(err){$('#ckErr').textContent='Não foi possível registrar: '+err.message+' Tente de novo ou fale no WhatsApp.';
   sending=false;$('#ckBtn').disabled=false;$('#ckBtn').textContent='Confirmar pedido';}};}
function pixHtml(order){const s=settings;
 if(['pagamento_confirmado','em_preparacao','enviado','entregue'].includes(order.status))
  return `<div class="notice"><strong>✓ Pagamento confirmado.</strong> Etapa atual: ${esc(statusLabel(order.status))}. Qualquer dúvida, chama no WhatsApp da loja.</div>`;
 if(order.status==='cancelado')
  return `<div class="notice warn"><strong>Pedido cancelado.</strong> Nenhum pagamento é devido neste pedido.</div>`;
 if(order.status==='aguardando_confirmacao_valor')
  return `<div class="notice warn"><strong>Pix bloqueado por enquanto.</strong> A loja confirma o valor final no WhatsApp; depois disso o Pix é liberado aqui e no acompanhamento.</div>`;
 if(!s||!s.pix_key)return `<div class="notice warn"><strong>Chave Pix a cadastrar pela loja.</strong> Ainda não há Pix configurado — não pague nenhuma chave recebida por outro canal sem confirmar no WhatsApp oficial.<br><button class="btn" disabled>Copiar Pix (indisponível)</button></div>`;
 const amount=K.orderTotal(order);
 if(amount!==null&&amount<=0)return `<div class="notice"><strong>Total zerado pelo desconto da loja.</strong> Não há nada a pagar neste pedido — a loja confirma a etapa no WhatsApp.</div>`;
 const payload=K.pixPayload({key:s.pix_key,name:s.pix_name,city:s.pix_city,amount,txid:order.code});
 if(!payload)return `<div class="notice warn">Pix ainda não configurado por completo pela loja.</div>`;
 return `<div class="notice"><h3>Pagar com Pix — ${K.money(amount)}</h3>
 <p class="mut">Favorecido: ${esc(s.pix_name)} · Confira nome e valor no app do banco antes de confirmar.</p>
 <div id="qr" aria-label="QR Code Pix"></div>
 <div class="field"><label for="pixCode">Pix copia e cola</label><textarea id="pixCode" rows="3" readonly>${esc(payload)}</textarea></div>
 <button class="btn" id="copyPix">Copiar código Pix</button>
 <p class="mut">Se o QR não carregar, use o copia e cola acima — é o mesmo pagamento.</p></div>
 <script>/* QR opcional via biblioteca, se disponível */<\/script>`;}

/* Pagamento: Pix (atual) ou cartão via Mercado Pago (Brick hospedado por
   eles: número do cartão nunca passa pelo nosso código). Sem Public Key
   configurada, mostra só o Pix, como antes. */
function payHtml(order){
 const payable=['aguardando_pagamento','pedido_recebido'].includes(order.status)
  &&K.orderTotal(order)>0&&!order.demo;
 if(!payable||!C.mpPublicKey)return pixHtml(order);
 const amount=K.orderTotal(order);
 return `<div class="notice"><h3>Como você quer pagar? — ${K.money(amount)}</h3>
 <div style="display:flex;gap:8px;margin-bottom:10px">
  <button type="button" class="btn ghost small" id="payTabPix" aria-pressed="true">Pix</button>
  <button type="button" class="btn ghost small" id="payTabCard" aria-pressed="false">Cartão de crédito</button></div>
 <div id="payPix">${pixHtml(order)}</div>
 <div id="payCard" hidden>
  <p class="mut">Parcele no cartão pelo Mercado Pago. Os dados do cartão vão direto para o Mercado Pago, sem passar pela loja.</p>
  <div id="cardBrick"></div><p class="err" id="cardErr"></p><p class="mut" id="cardMsg"></p>
 </div></div>`;}
let brickController=null;
function bindPay(order){
 const tabPix=$('#payTabPix'),tabCard=$('#payTabCard');
 if(!tabPix||!tabCard)return;
 const show=card=>{$('#payPix').hidden=card;$('#payCard').hidden=!card;
  tabPix.setAttribute('aria-pressed',String(!card));
  tabCard.setAttribute('aria-pressed',String(card));
  if(card)mountBrick(order);};
 tabPix.onclick=()=>show(false);
 tabCard.onclick=()=>show(true);}
function mountBrick(order){
 const box=$('#cardBrick');if(!box||box.dataset.mounted)return;
 box.dataset.mounted='1';
 const amount=K.orderTotal(order);
 const start=()=>{try{
   const mp=new MercadoPago(C.mpPublicKey,{locale:'pt-BR'});
   mp.bricks().create('cardPayment','cardBrick',{
    initialization:{amount,payer:{email:order.email||''}},
    customization:{paymentMethods:{maxInstallments:12,types:{included:['credit_card']}},
     visual:{style:{theme:'dark'}}},
    callbacks:{
     onReady:()=>{},
     onError:()=>{$('#cardErr').textContent='Não foi possível carregar o pagamento com cartão. Pague no Pix ou tente de novo.';},
     onSubmit:cardData=>new Promise((resolve,reject)=>{
      AmoraDB.payCard(order.code,order.email,cardData).then(r=>{
       if(r.resultado==='aprovado'){order.status='pagamento_confirmado';
        $('#payCard').innerHTML='<p><strong>✓ Pagamento aprovado!</strong> Pedido confirmado. Acompanhe pelo seu e-mail.</p>';
        toast('Pagamento aprovado ✓');}
       else if(r.resultado==='pendente'){$('#cardMsg').textContent=r.mensagem;}
       else{$('#cardErr').textContent=r.mensagem+' Você também pode pagar no Pix.';}
       resolve();
      }).catch(e=>{$('#cardErr').textContent='Não foi possível pagar agora: '+e.message+' Tente outro cartão ou pague no Pix.';reject();});
     })}}).then(c=>{brickController=c;}).catch(()=>{
      $('#cardErr').textContent='Não foi possível carregar o pagamento com cartão. Pague no Pix.';});
  }catch(e){$('#cardErr').textContent='Pagamento com cartão indisponível agora. Pague no Pix.';}};
 if(window.MercadoPago)start();
 else{const sc=document.createElement('script');sc.src='https://sdk.mercadopago.com/js/v2';
  sc.onload=start;
  sc.onerror=()=>{$('#cardErr').textContent='Não foi possível carregar o Mercado Pago. Pague no Pix.';};
  document.head.appendChild(sc);}}

/* Linhas de valores: só mostra subtotal/desconto quando há desconto. */
function totalsHtml(o){const base=K.orderBase(o),d=K.effectiveDiscount(o),t=K.orderTotal(o);
 if(t===null)return `${K.totalLabel(o)}: <strong>a confirmar no WhatsApp</strong>`;
 if(!d)return `${K.totalLabel(o)}: <strong>${K.money(t)}</strong>`;
 return `Subtotal: ${K.money(base)}<br><span style="color:#2e9e5b">Desconto: − ${K.money(d)}</span><br>${K.totalLabel(o)}: <strong>${K.money(t)}</strong>`;}
/* Entrega/rastreio p/ cliente: só cidade/UF + código (CPF/endereço
   detalhado nunca voltam do servidor nas consultas públicas). */
function deliveryTrackHtml(o){if(!K.shippingOf(o)&&!o.tracking_code)return '';
 const dest=o.ship_city?`Entrega em ${esc(o.ship_city)}${o.ship_state?'/'+esc(o.ship_state):''}`:'';
 const st=o.superfrete_status?K.superfreteStatusLabel(o.superfrete_status):'';
 if(o.tracking_code)return `<div class="notice ok"><strong>📦 Código de rastreio: ${esc(o.tracking_code)}</strong><br>
 ${dest?dest+'<br>':''}${st?esc(st)+'<br>':''}<span class="mut">Acompanhe pelo site da transportadora com esse código.</span></div>`;
 if(dest||st)return `<div class="notice">${dest?'<strong>'+dest+'</strong><br>':''}${st?esc(st):'Etiqueta de envio será gerada pela loja após a confirmação do pagamento.'}</div>`;
 return '';}
async function printCustomerOrder(o){const items=o.lines||o.items||[];
 const total=K.orderTotal(o);
 let area=document.getElementById('printArea');
 if(!area){area=document.createElement('div');area.id='printArea';document.body.appendChild(area);}
 area.className='printing-order';
 area.innerHTML=`<div class="print-order">
  <h1>Amora Fut — Pedido ${esc(o.code)}</h1>
  <p><strong>Etapa:</strong> ${esc(statusLabel(o.status))} · <strong>Tipo:</strong> ${esc(o.type||'')}
  · <strong>Data:</strong> ${new Date(o.created_at).toLocaleString('pt-BR')}</p>
  <p><strong>Cliente:</strong> ${esc(o.customer_name||'')}</p>
  <table><thead><tr><th></th><th>Camisa</th><th>Versão</th><th>Tam.</th><th>Qtd.</th><th>Preço</th><th>Total</th></tr></thead>
  <tbody>${items.map(l=>`<tr><td>${l.image_url?`<img src="${esc(l.image_url)}" alt="">`:''}</td>
   <td>${esc(l.title||'')}${l.sku?`<br><small>${esc(l.sku)}</small>`:''}</td>
   <td>${esc(l.type||'')}</td><td>${esc(l.size||'')}</td><td>${l.qty||1}</td>
   <td>${K.money(l.unit_price)}<br><small>(${esc(K.appliedLabel(o,l))})</small></td><td>${K.money(l.line_total??(l.qty||1)*(l.unit_price||0))}</td></tr>`).join('')}</tbody></table>
  ${K.shippingOf(o)?`<p>Frete (${esc(o.shipping_service)}${o.shipping_cep?' · CEP '+esc(o.shipping_cep):''}): ${K.money(o.shipping_price)}</p>`:''}
  ${K.effectiveDiscount(o)&&total!=null?`<p>Subtotal: ${K.money(K.orderBase(o))}<br>Desconto: − ${K.money(K.effectiveDiscount(o))}</p>`:''}
  <p class="print-total">${K.totalLabel(o)}: <strong>${total!=null?K.money(total):'a confirmar no WhatsApp'}</strong></p>
  ${o.ship_city?`<p><strong>Entrega:</strong> ${esc(o.ship_city)}${o.ship_state?'/'+esc(o.ship_state):''}${o.tracking_code?` · <strong>Rastreio:</strong> ${esc(o.tracking_code)}`:''}</p>`:''}
  <p>${o.ship_city?'Endereço de entrega informado no site.':K.shippingOf(o)?'Endereço completo combinado no WhatsApp da loja.':'Frete/entrega a combinar no WhatsApp da loja.'}</p></div>`;
 document.body.classList.add('printing-order');
 const cleanup=()=>{document.body.classList.remove('printing-order');};
 window.addEventListener('afterprint',cleanup,{once:true});
 /* Espera as miniaturas (com teto) para não sair PDF sem foto. */
 await Promise.race([Promise.all([...area.querySelectorAll('img')].map(i=>i.decode?i.decode().catch(()=>{}):Promise.resolve())),
  new Promise(r=>setTimeout(r,900))]);
 window.print();
 setTimeout(cleanup,1500);}
function renderOrder(){const o=lastOrder;if(!o){view={name:'home'};return render();}
 const msg=`Olá, Amora Fut! Fiz o pedido ${o.code} (${o.type}) pelo site.\n`+
  (o.lines||[]).map(l=>`- ${l.title} (${l.type||''}) tam. ${l.size}: ${l.qty} × ${K.money(l.unit_price)} = ${K.money(l.line_total)}`).join('\n')+
  (K.shippingOf(o)?`\nFrete (${o.shipping_service}): ${K.money(o.shipping_price)}`:'')+
  (K.effectiveDiscount(o)?`\nSubtotal: ${K.money(K.orderBase(o))}\nDesconto: − ${K.money(K.effectiveDiscount(o))}`:'')+
  `\n${K.totalLabel(o)}: ${K.orderTotal(o)!=null?K.money(K.orderTotal(o)):'a confirmar'}\nNome: ${o.customer_name||''}\n`+
  (o.ship_city?'Endereço de entrega informado no site.':K.shippingOf(o)?'Vou passar o endereço completo.':'Quero combinar o frete/entrega.');
 $('#app').innerHTML=`<h1>Pedido registrado ✓</h1>
 ${o.demo?'<p class="notice warn"><strong>Demonstração:</strong> este pedido só existe neste aparelho.</p>':''}
 <div class="notice"><strong>Código: ${esc(o.code)}</strong><br>Tipo: ${esc(o.type)} · Status: ${esc(statusLabel(o.status))}<br>
 Data: ${new Date(o.created_at).toLocaleString('pt-BR')}<br>
 ${K.shippingOf(o)?`Frete (${esc(o.shipping_service)}): ${K.money(o.shipping_price)}<br>`:''}
 ${totalsHtml(o)}</div>
 ${o.shipping_pending?'<p class="notice warn">O frete calculado ainda não entrou neste total — combine o valor do envio no WhatsApp antes de pagar a diferença.</p>':''}
 ${o.delivery_pending?'<p class="notice warn">Seu endereço de entrega ainda não ficou gravado no pedido — passe o endereço completo no WhatsApp da loja para o envio.</p>':''}
 ${deliveryTrackHtml(o)}
 ${(o.lines||[]).map(l=>lineHtml(l,false,o)).join('')}${payHtml(o)}
 <p><a class="btn wa" style="display:block;text-align:center;text-decoration:none" href="${waLink(msg)}" target="_blank" rel="noopener">Continuar no WhatsApp da loja</a></p>
 <p><button type="button" class="btn ghost noprint" id="printOrderBtn">🖨 Imprimir pedido / salvar PDF</button></p>
 <p class="mut">Guarde o código ${esc(o.code)}: acompanhe em “Acompanhar pedido” só com o seu e-mail.</p>`;
 const cp=$('#copyPix');if(cp)cp.onclick=async()=>{try{await navigator.clipboard.writeText($('#pixCode').value);toast('Código Pix copiado ✓');}
  catch(e){$('#pixCode').select();toast('Selecione e copie o código Pix.');}};
 $('#printOrderBtn').onclick=()=>printCustomerOrder(o);
 bindPay(o);
 drawQr(o);}
function drawQr(o){const el=$('#qr'),code=$('#pixCode');if(!el||!code)return;
 const s=document.createElement('script');
 s.src='https://cdn.jsdelivr.net/npm/qrcodejs@1.0.0/qrcode.min.js';
 s.onload=()=>{try{new QRCode(el,{text:code.value,width:220,height:220});}
  catch(e){el.innerHTML='<p class="mut">QR indisponível — use o copia e cola.</p>';}};
 s.onerror=()=>{el.innerHTML='<p class="mut">QR indisponível — use o copia e cola.</p>';};
 document.head.appendChild(s);}
function statusLabel(s){return{pedido_recebido:'Pedido recebido',
 aguardando_pagamento:'Pedido recebido · aguardando pagamento',
 aguardando_confirmacao_valor:'Aguardando confirmação do valor',
 pagamento_confirmado:'Pagamento confirmado',em_preparacao:'Em preparação',
 enviado:'Enviado / pronto para retirada',
 entregue:'Entregue',cancelado:'Cancelado'}[s]||s;}
function renderTrack(){$('#app').innerHTML=`<h1>Acompanhar pedido</h1>
 <p class="mut">Informe o e-mail usado na compra e veja todos os seus pedidos.</p>
 <form id="tr"><div class="field"><label for="trEmail">Seu e-mail</label>
 <input id="trEmail" type="email" required autocomplete="email" placeholder="Ex.: voce@gmail.com"></div>
 <p class="err" id="trErr"></p><button class="btn">Ver meus pedidos</button></form><div id="trOut"></div>`;
 let list=[];
 const pieces=o=>(o.items||o.lines||[]).reduce((a,l)=>a+(Number(l.qty)||1),0);
 const showList=()=>{$('#trOut').innerHTML='<h2>Seus pedidos</h2><p class="mut">Toque num pedido para ver os detalhes.</p>'
  +list.map((o,i)=>`<button type="button" class="ordercard" data-tr="${i}" aria-label="Ver detalhes do pedido ${esc(o.code)}">
   <span class="oc-main"><strong>${esc(o.code)}</strong>
   <span class="mut">${pieces(o)} camisa(s) · ${esc(o.type||'')} · ${new Date(o.created_at).toLocaleDateString('pt-BR')}</span>
   <span class="oc-status">${esc(statusLabel(o.status))}</span></span>
   <span class="oc-side"><strong>${K.orderTotal(o)!=null?K.money(K.orderTotal(o)):'a confirmar'}</strong>
   <span class="mut">${K.shippingOf(o)?'com frete':'sem frete'}${K.effectiveDiscount(o)?' · desconto '+K.money(K.effectiveDiscount(o)):''}</span><span class="oc-arrow" aria-hidden="true">›</span></span></button>`).join('');
  $('#trOut').querySelectorAll('[data-tr]').forEach(b=>b.onclick=()=>showDetail(list[Number(b.dataset.tr)]));};
 const showDetail=o=>{lastOrder={...o,lines:o.items||o.lines||[]};
  $('#trOut').innerHTML=`<p><button type="button" class="btn ghost small" id="trBack">← Voltar aos meus pedidos</button></p>
  <div class="notice"><strong>${esc(o.code)}</strong> · ${esc(o.type)} · ${esc(statusLabel(o.status))}<br>
  Data: ${new Date(o.created_at).toLocaleString('pt-BR')}<br>
  ${K.shippingOf(o)?`Frete (${esc(o.shipping_service)}): ${K.money(o.shipping_price)}<br>`:''}
  ${totalsHtml(o)}</div>
  ${(lastOrder.lines).map(l=>lineHtml({...l,unit_price:l.unit_price,line_total:l.line_total},false,o)).join('')}${deliveryTrackHtml(o)}${payHtml(lastOrder)}
  <p><button type="button" class="btn noprint" id="trPrint">🖨 Imprimir pedido</button></p>`;
  $('#trBack').onclick=showList;
  $('#trPrint').onclick=()=>printCustomerOrder(lastOrder);
  bindPay(lastOrder);
  const cp=$('#copyPix');if(cp)cp.onclick=async()=>{await navigator.clipboard.writeText($('#pixCode').value).catch(()=>{});toast('Código Pix copiado ✓');};
  drawQr(lastOrder);window.scrollTo(0,0);};
 $('#tr').onsubmit=async e=>{e.preventDefault();const email=$('#trEmail').value.trim().toLowerCase();
  $('#trErr').textContent='';$('#trOut').innerHTML='<p class="mut">Buscando seus pedidos…</p>';
  try{
   if(C.demo){list=(JSON.parse(localStorage.getItem('af_demo_orders')||'[]'))
     .filter(x=>(x.email||'').trim().toLowerCase()===email);}
   else{const r=await AmoraDB.trackOrdersByEmail(email);list=Array.isArray(r)?r:[];}
   if(!list.length){$('#trOut').innerHTML='';
    throw new Error('Nenhum pedido encontrado para esse e-mail. Confira a digitação (ex.: gmail.com) e use o mesmo e-mail da compra.');}
   showList();
  }catch(err){$('#trErr').textContent=err.message;}};}
function renderHelp(){$('#app').innerHTML=`<h1>Ajuda</h1>
 <h2>Atacado</h2><p>A partir de 6 peças, misturando modelos, times, tamanhos e versões. O valor varia por modelo: definido, aparece na camisa; sem valor, consulte no WhatsApp e o Pix só libera após a confirmação do total. Com 15+ peças o preço melhora — e com 30+ melhora ainda mais.</p>
 <h2>Tamanhos</h2><p>P, M, G, GG, 2XL, 3XL e 4XL conforme estoque de cada modelo. Os tamanhos 3XL/4XL (Plus Size) têm acréscimo no preço — o valor aparece na camisa ao escolher o tamanho, antes de fechar. Sem medidas conferidas publicadas — tire a dúvida no WhatsApp antes de fechar.</p>
 <h2>Entrega e frete</h2><p>No fechamento você pode digitar seu CEP e ver as opções de envio com preço e prazo estimado, somando o frete no total. Escolhendo uma opção de frete, você preenche nome completo, CPF e endereço de entrega no fechamento e a loja gera a etiqueta de envio pelo site; o código de rastreio aparece em “Acompanhar pedido”. Se preferir, finalize sem calcular e combine entrega/retirada no WhatsApp, sem preencher endereço.</p>
 <h2>Pagamento</h2><p>Pix na tela do pedido ou cartão de crédito parcelado pelo Mercado Pago, quando a loja tiver ativado. No Pix, confira favorecido e valor no app do banco. Os dados do cartão vão direto para o Mercado Pago, sem passar pela loja.</p>
 <h2>Trocas</h2><p>Fale no WhatsApp da loja para combinar; não há regra automática publicada aqui.</p>
 <p><a href="${waLink('Olá! Preciso de ajuda com um pedido/camisa.')}" target="_blank" rel="noopener">Falar no WhatsApp ${C.whatsappDisplay}</a></p>`;}
function renderFavs(){const l=products.filter(p=>favs.includes(p.id));
 $('#app').innerHTML=`<h1>Favoritos</h1><div class="grid">${l.map(card).join('')||'<p class="notice">Nenhuma camisa favoritada ainda.</p>'}</div>`;bindCards($('#app'));}
function render(){if(location.hash)history.replaceState(null,'',location.pathname+location.search);document.body.classList.toggle('is-checkout',view.name==='checkout');
 ({home:renderHome,catalog:renderCatalog,cart:renderCart,checkout:renderCheckout,
 order:renderOrder,track:renderTrack,help:renderHelp,favs:renderFavs}[view.name]||renderHome)();}
async function load(){
 $('#waFoot').href=waLink('Olá, Amora Fut!');$('#waBar').href=waLink('Olá, Amora Fut!');
 $('#waFloat').href=waLink('Olá! Vim pelo site da Amora Fut e quero saber mais sobre as camisas.');
 if(C.demo)$('#demoBar').hidden=false;
 try{
  if(C.demo){const d=await(await fetch('data/catalogo-demo.json')).json();products=d.products;
   settings=JSON.parse(localStorage.getItem('af_demo_settings')||'null');}
  else{[products,settings]=await Promise.all([AmoraDB.publicProducts(),AmoraDB.publicSettings().catch(()=>null)]);}
 }catch(e){$('#app').innerHTML=`<p class="notice warn">Não foi possível carregar o catálogo agora. Tente de novo ou fale no <a href="${waLink('Olá! O site não carregou o catálogo.')}">WhatsApp</a>.</p>`;return;}
 /* Sacola guardada no aparelho: preço/acréscimo seguem o catálogo atual
    (o servidor recalcula igual), sem mudar itens/tamanhos/quantidades. */
 cart.forEach(i=>{const p=products.find(x=>x.id===i.product_id);if(!p)return;
  i.retail_price=Number(p.retail_price);i.wholesale_price=p.wholesale_price;
  i.plus_retail_extra=p.plus_retail_extra??null;
  i.plus_wholesale_extra=p.plus_wholesale_extra??null;});
 const avail=products.filter(p=>p.published!==false&&!isOut(p));
 const navCats=[...new Set(avail.map(p=>p.category).filter(Boolean))];
 const cats=[['Início','home'],['Destaques','destaques'],
  ...['Torcedor','Jogador','Retrô'].map(t=>[`${t} ${avail.filter(p=>p.type===t).length}`,'type|'+t]),
  ...navCats.map(c=>[`${c} ${avail.filter(p=>p.category===c).length}`,'category|'+c]),
  ['Atacado 6+','help'],['Ajuda','help'],['Área da loja','admin']];
 const paintNav=()=>{$('#catNav').innerHTML=cats.map(([label,act])=>{
   const active=(act==='home'&&view.name==='home')||(act==='destaques'&&view.featured)
    ||(act.startsWith('type|')&&view.type===act.slice(5))
    ||(act.startsWith('category|')&&view.category===act.slice(9));
   return `<button data-cat="${esc(act)}" class="${active?'active':''}">${esc(label)}</button>`}).join('');
  $('#catNav').querySelectorAll('[data-cat]').forEach(b=>b.onclick=()=>{const c=b.dataset.cat;
   if(c==='home')view={name:'home'};else if(c==='track')view={name:'track'};
   else if(c==='help')view={name:'help'};else if(c==='destaques')view={name:'catalog',featured:true};
   else if(c==='admin'){location.href='admin/'+(C.demo?'?demo=1':'');return;}
   else if(c.startsWith('category|'))view={name:'catalog',category:c.slice(9)};
   else view={name:'catalog',type:c.slice(5)};render();window.scrollTo(0,0);});
  if($('#catNav')._updateScrollButtons)$('#catNav')._updateScrollButtons();};
 paintNav();setupScroller($('#catNav'),$('#catPrev'),$('#catNext'));
 const _render=render;render=function(){_render();paintNav();};
 saveCart();
 const h=location.hash.replace('#','');
 if(h==='acompanhar')view={name:'track'};else if(h==='ajuda')view={name:'help'};
 render();}
$('#searchForm').onsubmit=e=>{e.preventDefault();view={name:'catalog',q:$('#q').value.trim()};render();};
$('#cartFloat').onclick=()=>{view={name:'cart'};render();window.scrollTo(0,0);};
$('#trackBtn').onclick=()=>{view={name:'track'};render();window.scrollTo(0,0);};
document.querySelector('.logo').onclick=e=>{e.preventDefault();view={name:'home'};render();window.scrollTo(0,0);};
$('#favBtn').onclick=()=>{view={name:'favs'};render();};
document.querySelectorAll('.bottombar [data-go]').forEach(b=>b.onclick=()=>{const g=b.dataset.go;
 if(g==='inicio')view={name:'home'};if(g==='favoritos')view={name:'favs'};if(g==='sacola')view={name:'cart'};
 if(g==='buscar'){$('#q').focus();return;}render();window.scrollTo(0,0);});
window.addEventListener('hashchange',()=>{const h=location.hash.replace('#','');if(h==='ajuda')view={name:'help'};else if(h==='acompanhar')view={name:'track'};else if(h==='inicio'||h==='main')view={name:'home'};else return;render();window.scrollTo(0,0);});
window.addEventListener('beforeunload',e=>{if(cart.length&&view.name==='checkout'){e.preventDefault();}});
load();
