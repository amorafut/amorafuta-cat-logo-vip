/* Área da loja — login real Supabase Auth; ?demo=1 = demonstração local identificada.
   Escrita real protegida por RLS (só dono). Pix nunca inteiro no dashboard.
   Tabela real: amora_products. Atacado definido = wholesale_defined_price
   (começa NULL); o wholesale_price legado é calculado pelo painel antigo e
   NUNCA é lido nem gravado aqui como atacado definido. */
'use strict';const C=window.AMORA_CONFIG,K=window.AmoraCore,$=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let refreshToken=sessionStorage.getItem('af_admin_refresh')||null;
let token=sessionStorage.getItem('af_admin_token')||null,products=[],orders=[],settings=null,tab='dash',dirty=false;
let pFilters={q:'',st:'',ty:'',ct:''},listScrollY=0,closeProductModal=null; /* busca/filtros e posição da lista sobrevivem ao salvar */
let oFilters={q:'',st:'',ty:''},orderScrollY=0; /* idem na lista de pedidos (modal de gerenciar/venda manual) */
function toast(m){const t=$('#toast');t.textContent=m;t.style.display='block';setTimeout(()=>t.style.display='none',2600);}
/* Altura do topo fixo, para a barra "Novo produto" grudar logo abaixo dele. */
function updateTopOffset(){const h=$('#topbar');
 document.documentElement.style.setProperty('--topH',(h&&!h.hidden?h.offsetHeight:0)+'px');}
window.addEventListener('resize',updateTopOffset);
/* Depois de salvar: destaca o card na lista; se o filtro escondeu, avisa. */
function highlightSavedProduct(ref){if(!ref)return;
 const card=[...document.querySelectorAll('[data-pcard]')]
  .find(c=>c.dataset.pcard===String(ref.id)||c.dataset.psku===ref.sku);
 if(!card){toast('Produto salvo ✓ Ele não aparece agora por causa da busca/filtro — limpe o filtro para ver.');return;}
 card.classList.add('just-saved');const r=card.getBoundingClientRect();
 if(r.bottom<0||r.top>window.innerHeight)card.scrollIntoView({behavior:'smooth',block:'center'});
 setTimeout(()=>card.classList.remove('just-saved'),2800);}
/* Fecha a janela de pedido/venda manual sem confirmar (após salvar) e
   devolve a lista na mesma posição; busca/filtros vivem em oFilters. */
function finishOrderModal(){dirty=false;closeProductModal=null;
 document.body.classList.remove('modal-lock');const f=$('#oForm');if(f)f.innerHTML='';}
function highlightSavedOrder(id){if(id==null)return;
 const card=[...document.querySelectorAll('[data-ocard]')]
  .find(c=>c.dataset.ocard===String(id));
 if(!card)return;card.classList.add('just-saved');
 setTimeout(()=>card.classList.remove('just-saved'),2800);}
const firstImage=imgs=>{const x=Array.isArray(imgs)?imgs[0]:null;
 return typeof x==='string'?x:(x&&(x.url||x.src||x.image_url||x.href)||'');};
const SUPPLIERS=['Nike','Adidas','Puma','New Balance','Umbro','Mizuno','Kappa','Fila','Penalty','Topper','Olympikus','Macron','Joma','Lotto','Volt Sport','Reebok','Under Armour','Castore','Hummel','Erreà','Outro'];
const CATEGORIES=['Brasileiras','Internacionais','Seleções'];
const imgUrl=x=>typeof x==='string'?x:(x&&(x.url||x.src||x.image_url||x.href)||'');
/* Até 3 fotos: principal (image_url) primeiro, depois images, sem repetir. */
const imageList=p=>{const out=[];const push=u=>{if(u&&!out.includes(u)&&out.length<3)out.push(u);};
 push(p&&p.image_url);(Array.isArray(p&&p.images)?p.images:[]).forEach(x=>push(imgUrl(x)));return out;};
const optionsHtml=(list,current,emptyLabel)=>{const extra=current&&!list.includes(current)?[current]:[];
 return (emptyLabel?`<option value="">${emptyLabel}</option>`:'')+
 [...extra,...list].map(v=>`<option value="${esc(v)}" ${v===current?'selected':''}>${esc(v)}</option>`).join('');};
const newProductId=()=>'af-'+(crypto.randomUUID?crypto.randomUUID()
 :Date.now().toString(36)+Math.random().toString(36).slice(2,10));
const maskPix=k=>!k?'não cadastrada':(k.length<=6?'•••':k.slice(0,3)+'•••'+k.slice(-3));
async function loadAll(){
 if(C.demo){products=JSON.parse(localStorage.getItem('af_demo_products')||'null');
  if(!products){const d=await(await fetch('../data/catalogo-demo.json')).json();products=d.products;}
  orders=JSON.parse(localStorage.getItem('af_demo_orders')||'[]');
  settings=JSON.parse(localStorage.getItem('af_demo_settings')||'null')||{pix_key:'',pix_name:'',pix_city:'',whatsapp:C.whatsapp};}
 else{const [rows,ords,items]=await Promise.all([
   AmoraDB.adminList(token,'amora_products','&order=sku.asc'),
   AmoraDB.adminList(token,'orders','&order=created_at.desc&limit=200'),
   AmoraDB.adminList(token,'order_items','&limit=2000').catch(()=>[])]);
  /* itens ficam em order_items: anexa a cada pedido (lista, separação e impressão) */
  const byOrder={};(items||[]).forEach(i=>{(byOrder[i.order_id]=byOrder[i.order_id]||[]).push(i);});
  orders=ords.map(o=>({...o,items:byOrder[o.id]||o.items||[]}));
  products=rows.map(r=>({...r,club:r.club||r.team||'',title:r.title||r.name||'',
   type:r.type||r.version||'Torcedor',
   wholesale_price:r.wholesale_defined_price??null,
   plus_retail_extra:r.plus_retail_extra??null,plus_wholesale_extra:r.plus_wholesale_extra??null,
   image_url:r.image_url||firstImage(r.images),images:imageList(r)}));
  const s=await AmoraDB.adminList(token,'store_settings','&limit=1');settings=s[0]||{id:1};}
 heroDraft=null;$('#login').hidden=true;$('#panel').hidden=false;$('#tabs').hidden=false;$('#logout').hidden=false;$('#refreshBtn').hidden=false;$('#topbar').hidden=false;render();updateTopOffset();}
function saveDemo(){if(!C.demo)return;localStorage.setItem('af_demo_products',JSON.stringify(products));
 localStorage.setItem('af_demo_orders',JSON.stringify(orders));
 localStorage.setItem('af_demo_settings',JSON.stringify(settings));}
/* ---- Etiquetas: entradas de estoque, emissão e conferência ---- */
let stockEntries=[],entriesNote='',labelFilter='7d',checkedByOrder={};
const QUEUE_KEY='af_label_queue',DEMO_ENTRIES_KEY='af_demo_stock_entries';
const readQueue=()=>{try{return JSON.parse(localStorage.getItem(QUEUE_KEY)||'[]');}catch(e){return[];}};
const writeQueue=q=>localStorage.setItem(QUEUE_KEY,JSON.stringify(q));
/* Grava as adições de um salvamento. Nunca quebra o salvamento do produto:
   sem a tabela (SQL 004 ainda não rodado) a entrada fica em fila neste
   aparelho e a aba Etiquetas avisa + tenta sincronizar depois. */
async function recordStockEntries(prod,prevStock){
 const adds=K.stockAdditions(prevStock,prod.stock);if(!adds.length)return 0;
 const batch='lote-'+Date.now().toString(36),now=new Date().toISOString();
 const rows=adds.map(a=>({id:'se-'+(crypto.randomUUID?crypto.randomUUID():Date.now().toString(36)+Math.random().toString(36).slice(2,10)),
  batch_id:batch,product_id:prod.id||null,sku:prod.sku,club:prod.club,title:prod.title,
  season:prod.season||'',type:prod.type,size:a.size,qty:a.qty,created_at:now}));
 const total=adds.reduce((x,a)=>x+a.qty,0);
 if(C.demo){const cur=JSON.parse(localStorage.getItem(DEMO_ENTRIES_KEY)||'[]');
  localStorage.setItem(DEMO_ENTRIES_KEY,JSON.stringify([...rows,...cur]));return total;}
 try{await AmoraDB.adminUpsert(token,'stock_entries',rows);}
 catch(err){writeQueue([...rows,...readQueue()]);
  toast('Produto salvo ✓ Entradas guardadas neste aparelho — rode o arquivo 004 no Supabase para valer entre aparelhos.');}
 return total;}
async function syncLabelQueue(){const q=readQueue();if(!q.length||C.demo)return;
 try{await AmoraDB.adminUpsert(token,'stock_entries',q);writeQueue([]);}catch(e){/* segue na fila */}}
async function loadStockEntries(){entriesNote='';
 if(C.demo){stockEntries=JSON.parse(localStorage.getItem(DEMO_ENTRIES_KEY)||'[]');return;}
 await syncLabelQueue();
 try{stockEntries=await AmoraDB.adminList(token,'stock_entries','&order=created_at.desc&limit=500');}
 catch(err){stockEntries=[];
  entriesNote='Falta rodar o arquivo 004 no Supabase para as entradas valerem entre aparelhos. '+
   'Enquanto isso, o que você lançar fica guardado neste aparelho e sincroniza sozinho depois.';}
 const q=readQueue();
 if(q.length){stockEntries=[...q.map(r=>({...r,pending:true})),...stockEntries];
  if(!entriesNote)entriesNote=q.length+' entrada(s) aguardando sincronização neste aparelho.';}}
const entryWhen=r=>new Date(r.created_at);
function entryInFilter(r){if(labelFilter==='all')return true;
 const d=entryWhen(r),now=new Date();
 if(labelFilter==='today')return d.toDateString()===now.toDateString();
 return now-d<=7*24*3600*1000;}
/* Código de barras Code 128 em SVG (fundo branco, zonas de silêncio). */
function barcodeSvg(code){const bits=K.code128Modules(code),quiet=10;
 let x=quiet,rects='';
 for(let i=0;i<bits.length;i++){if(bits[i]==='1'){let w=1;while(bits[i+w]==='1')w++;
   rects+=`<rect x="${x}" y="0" width="${w}" height="40"/>`;x+=w;i+=w-1;}else x++;}
 return `<svg class="barcode" viewBox="0 0 ${bits.length+quiet*2} 40" preserveAspectRatio="none" role="img" aria-label="Código de barras ${esc(code)}"><rect width="100%" height="100%" fill="#fff"/><g fill="#000">${rects}</g></svg>`;}
/* Etiqueta premium Amora Fut: faixa preta/magenta, código grande sobre
   branco (leitura primeiro), tamanho em destaque. */
function labelHtml(l,wMm,hMm){const code=K.labelCode(l.sku,l.size);
 const linhaTitulo=[l.title||l.club,l.season].filter(Boolean).join(' ');
 return `<div class="label" style="width:${wMm}mm;height:${hMm}mm">
  <div class="label-top"><span class="label-af">AF</span><span class="label-brand">AMORA FUT</span>
  <span class="label-size">${esc(l.size)}</span></div>
  ${barcodeSvg(code)}
  <div class="label-code">${esc(code)}</div>
  <div class="label-club" style="font-size:${K.labelTitleFontMm(linhaTitulo,wMm)}mm">${esc(linhaTitulo)}</div>
  <div class="label-foot"><span class="label-sub">${esc(l.type||'')}</span></div></div>`;}
function printLabels(lines){const labels=K.expandLabels(lines);
 if(!labels.length){toast('Selecione ao menos uma etiqueta.');return;}
 const wMm=Math.min(100,Math.max(30,parseFloat(localStorage.getItem('af_label_w'))||50));
 const hMm=Math.min(80,Math.max(20,parseFloat(localStorage.getItem('af_label_h'))||30));
 let area=$('#printArea');
 if(!area){area=document.createElement('div');area.id='printArea';document.body.appendChild(area);}
 area.className='printing-labels';area.innerHTML=labels.map(l=>labelHtml(l,wMm,hMm)).join('');
 toast(labels.length+' etiqueta(s) prontas para imprimir.');
 setTimeout(()=>window.print(),60);}
async function renderLabels(){$('#tabOut').innerHTML=`<h1 class="page">Etiquetas</h1>
 <p class="sub">Carregando entradas de estoque…</p>`;
 await loadStockEntries();
 const rows=stockEntries.filter(entryInFilter);
 const groups=[];const byBatch={};
 for(const r of rows){const key=r.batch_id||r.created_at;
  if(!byBatch[key]){byBatch[key]={key,when:entryWhen(r),rows:[]};groups.push(byBatch[key]);}
  byBatch[key].rows.push(r);}
 const wMm=localStorage.getItem('af_label_w')||50,hMm=localStorage.getItem('af_label_h')||30;
 /* Todas do estoque: publicado ou rascunho (peça física), zerado fora. */
 const stockGroups=K.stockLabelGroups(products);
 const stockLabelTotal=stockGroups.reduce((a,g)=>a+g.total,0);
 $('#tabOut').innerHTML=`<h1 class="page">Etiquetas</h1>
 <p class="sub">Quer etiquetar tudo que já está na loja? Comece pela primeira seção: todos os itens com estoque, de uma vez.</p>
 ${entriesNote?`<p class="notice warn">${esc(entriesNote)}</p>`:''}
 ${C.demo?'<p class="notice warn">Demonstração: entradas só neste aparelho.</p>':''}
 <div class="card highlight"><h2>Reetiquetar todos os itens com estoque</h2>
 <p class="mut">Todas as etiquetas disponíveis agora, uma por peça em estoque — sem precisar ir item por item e sem depender de lançamento recente. Só entra quem tem estoque; produto sem estoque fica fora e rascunho entra com selo, desmarque se não quiser.</p>
 <p><strong>${stockGroups.length} produto(s) com estoque · ${stockLabelTotal} etiqueta(s)</strong></p>
 <div class="field"><label>Tamanho da etiqueta (mm)</label>
  <div class="stockgrid"><label>Largura <input id="labelW" type="number" min="30" max="100" value="${esc(wMm)}"></label>
  <label>Altura <input id="labelH" type="number" min="20" max="80" value="${esc(hMm)}"></label></div>
  <span class="mut">Padrão 50×30. Imprime em folha A4 em grade; em impressora térmica, ajuste aqui e escolha o papel dela na janela de impressão.</span></div>
 ${stockGroups.length?`<label class="check"><input type="checkbox" id="stockLabelAll" checked> Selecionar todos os produtos com estoque</label>
 <div id="stockLabelList">${stockGroups.map(g=>`<label class="check labelrow">
  <input type="checkbox" class="stockLabelPick" data-id="${esc(g.product_id)}" checked>
  <span><strong>${esc(g.club||g.title)}</strong> · ${esc(g.title)}${g.season?' · '+esc(g.season):''} · ${esc(g.type||'')}
  <span class="sku">${esc(g.sku)}</span>${g.published?'':' <span class="badge draft">Rascunho</span>'}<br>
  <span class="mut">${g.sizes.map(s=>esc(s.size)+' × '+s.qty).join(' · ')} — ${g.total} etiqueta(s)</span></span></label>`).join('')}</div>`
 :'<div class="empty"><h3>Nenhum produto com estoque</h3><p class="mut">Quando houver peças em estoque, elas aparecem aqui para etiquetar todas de uma vez.</p></div>'}
 <div class="rowbtns"><strong id="stockLabelTotal"></strong></div>
 <p><button class="btn big" id="printAllStock" ${stockGroups.length?'':'disabled'}>Imprimir todas as etiquetas</button></p></div>
 <div class="card"><h2>Lançamentos recentes</h2>
 <p class="mut">Só as peças que entraram no estoque nos últimos salvamentos. Marque os lançamentos e imprima — sem digitar quantidade por time.</p>
 <div class="filters">
 <div class="field"><label>Mostrar lançamentos</label><select id="labelFilter">
  <option value="today" ${labelFilter==='today'?'selected':''}>Hoje</option>
  <option value="7d" ${labelFilter==='7d'?'selected':''}>Últimos 7 dias</option>
  <option value="all" ${labelFilter==='all'?'selected':''}>Todos</option></select></div>
 </div>
 <label class="check"><input type="checkbox" id="labelAll" checked> Selecionar todas as entradas mostradas</label>
 <div id="labelGroups">${groups.map(g=>`<div class="labelgroup">
   <h3>Lançamento de ${g.when.toLocaleDateString('pt-BR')} às ${g.when.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})}
   <span class="mut">· ${g.rows.reduce((a,r)=>a+r.qty,0)} peça(s)</span></h3>
   ${g.rows.map(r=>`<label class="check labelrow">
    <input type="checkbox" class="labelPick" data-id="${esc(r.id)}" checked>
    <span><strong>${esc(r.club||r.title)}</strong> · ${esc(r.title)}${r.season?' · '+esc(r.season):''} · ${esc(r.type||'')}
    — tam. <strong>${esc(r.size)}</strong> × ${r.qty} <span class="sku">${esc(K.labelCode(r.sku,r.size))}</span>
    ${r.pending?'<span class="badge draft">neste aparelho</span>':''}</span></label>`).join('')}
  </div>`).join('')||'<div class="empty"><h3>Nenhuma entrada neste período</h3><p class="mut">Ao salvar um produto aumentando o estoque, as peças novas aparecem aqui para etiquetar.</p></div>'}
 </div>
 <div class="rowbtns"><strong id="labelTotal"></strong><span class="sp"></span>
 <button class="btn" id="printPicked">Imprimir etiquetas dos lançamentos</button></div></div>
 <div class="card"><h2>Reetiquetar um item específico</h2>
 <p class="mut">Para uma peça só que já estava na loja: escolha o item e as quantidades já vêm do estoque.</p>
 <div class="field"><label>Produto</label><select id="relabelProduct">
  ${products.map(p=>`<option value="${esc(p.id)}">${esc(p.sku)} · ${esc(p.club)} · ${esc(p.title)}</option>`).join('')}
 </select></div>
 <div class="stockgrid" id="relabelSizes"></div>
 <p><button class="btn navy" id="printRelabel">Imprimir etiquetas deste item</button></p></div>`;
 const byId=Object.fromEntries(rows.map(r=>[r.id,r]));
 const picks=()=>[...document.querySelectorAll('.labelPick')];
 const refreshTotal=()=>{const sel=picks().filter(c=>c.checked);
  $('#labelTotal').textContent=sel.reduce((a,c)=>a+(byId[c.dataset.id]?.qty||0),0)+' etiqueta(s) selecionadas';
  $('#labelAll').checked=picks().length>0&&sel.length===picks().length;};
 picks().forEach(c=>c.onchange=refreshTotal);refreshTotal();
 $('#labelAll').onchange=e=>{picks().forEach(c=>c.checked=e.target.checked);refreshTotal();};
 $('#labelFilter').onchange=e=>{labelFilter=e.target.value;renderLabels();};
 const saveSize=()=>{localStorage.setItem('af_label_w',$('#labelW').value);
  localStorage.setItem('af_label_h',$('#labelH').value);};
 $('#labelW').onchange=saveSize;$('#labelH').onchange=saveSize;
 $('#printPicked').onclick=()=>{saveSize();
  printLabels(picks().filter(c=>c.checked).map(c=>byId[c.dataset.id]).filter(Boolean));};
 /* Todas do estoque: total/folhas ao vivo; etiquetas só geram ao imprimir. */
 const stockById=Object.fromEntries(stockGroups.map(g=>[String(g.product_id),g]));
 const stockPicks=()=>[...document.querySelectorAll('.stockLabelPick')];
 const refreshStockTotal=()=>{const sel=stockPicks().filter(c=>c.checked);
  const total=sel.reduce((a,c)=>a+(stockById[c.dataset.id]?.total||0),0);
  const perSheet=K.labelsPerA4Sheet(parseFloat($('#labelW').value)||50,parseFloat($('#labelH').value)||30);
  const folhas=total?Math.ceil(total/perSheet):0;
  $('#stockLabelTotal').textContent=sel.length+' produto(s) selecionado(s) · '+total+' etiqueta(s)'+
   (total?' · aprox. '+folhas+' folha(s) A4 neste tamanho':'');
  $('#printAllStock').textContent=total
   ?'Imprimir todas as etiquetas — '+sel.length+' produto(s) · '+total+' etiqueta(s) · aprox. '+folhas+' folha(s)'
   :'Imprimir todas as etiquetas';
  const all=$('#stockLabelAll');if(all)all.checked=stockPicks().length>0&&sel.length===stockPicks().length;
  $('#printAllStock').disabled=!total;};
 stockPicks().forEach(c=>c.onchange=refreshStockTotal);
 if($('#stockLabelAll'))$('#stockLabelAll').onchange=e=>{
  stockPicks().forEach(c=>c.checked=e.target.checked);refreshStockTotal();};
 $('#labelW').onchange=()=>{saveSize();refreshStockTotal();};
 $('#labelH').onchange=()=>{saveSize();refreshStockTotal();};
 refreshStockTotal();
 $('#printAllStock').onclick=()=>{saveSize();
  const lines=stockPicks().filter(c=>c.checked).map(c=>stockById[c.dataset.id]).filter(Boolean)
   .flatMap(g=>g.sizes.map(s=>({sku:g.sku,club:g.club,title:g.title,season:g.season,
    type:g.type,size:s.size,qty:s.qty})));
  printLabels(lines);};
 const relabelSizes=()=>{const p=products.find(x=>String(x.id)===$('#relabelProduct').value);
  $('#relabelSizes').innerHTML=p?K.SIZES.map(s=>
   `<label>${s} <input type="number" min="0" step="1" data-relabel="${s}" value="${K.stockOf(p,s)}"></label>`).join(''):'';};
 if(products.length){relabelSizes();$('#relabelProduct').onchange=relabelSizes;}
 $('#printRelabel').onclick=()=>{saveSize();
  const p=products.find(x=>String(x.id)===$('#relabelProduct').value);if(!p)return;
  printLabels(K.SIZES.map(s=>({sku:p.sku,club:p.club,title:p.title,season:p.season,type:p.type,
   size:s,qty:Math.max(0,parseInt(document.querySelector(`[data-relabel="${s}"]`).value)||0)}))
   .filter(l=>l.qty>0));};}
function render(){$('#tabs').querySelectorAll('[data-tab]').forEach(b=>
  b.classList.toggle('active',b.dataset.tab===tab));
 ({dash:renderDash,products:renderProducts,hero:renderHero,orders:renderOrders,labels:renderLabels,pix:renderPix,settings:renderSettings}[tab])();}
const stockTotal=p=>K.SIZES.reduce((a,sz)=>a+K.stockOf(p,sz),0);
const stockSummary=p=>K.SIZES.filter(sz=>K.stockOf(p,sz)>0)
 .map(sz=>sz+': '+K.stockOf(p,sz)).join(' · ')||'sem estoque';
const goTab=t=>{tab=t;render();};
function renderDash(){const d=K.dashboard(orders);
 const today=new Date().toDateString();
 const confirmed=orders.filter(o=>CONFIRMED_STATUSES.includes(o.status));
 const pieces=confirmed.reduce((a,o)=>a+(o.items||o.lines||[]).reduce((x,l)=>x+(l.qty||0),0),0);
 const pub=products.filter(p=>p.published);
 const piecesInStock=products.reduce((a,p)=>a+stockTotal(p),0);
 const modelsInStock=products.filter(p=>stockTotal(p)>0).length;
 const stat=(lbl,num,hint,cls)=>`<div class="stat ${cls||''}"><div class="lbl">${lbl}</div>
  <div class="num ${cls==='pinknum'?'pink':''}">${num}</div><div class="hint">${hint}</div></div>`;
 $('#tabOut').innerHTML=`<h1 class="page">Dashboard</h1>
 <p class="sub">${new Date().toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long'})} · números reais da loja, sem venda inventada.</p>
 <button class="action" id="dashNew"><strong>+ Cadastrar produto</strong><span>Foto única e SKU automático</span></button>
 <button class="action" id="dashSale"><strong>Registrar venda</strong><span>Venda do WhatsApp ou pessoal</span></button>
 <button class="action" id="dashPix"><strong>Pix da loja</strong><span>${settings&&settings.pix_key?'Cadastrado: '+esc(maskPix(settings.pix_key)):'Ainda não cadastrado'}</span></button>
 <div class="grid2">
 <div class="stat hero"><div class="lbl">Faturamento confirmado</div>
 <div class="num">${K.money(d.revenue)}</div><div class="hint">só pagamento confirmado</div></div>
 ${stat('Pedidos de hoje',orders.filter(o=>new Date(o.created_at).toDateString()===today).length,'pedidos recebidos hoje')}
 ${stat('Aguardando pagamento',d.pending_orders,'pedidos pendentes','pinknum')}
 ${stat('Peças vendidas',pieces,'em vendas confirmadas')}
 ${stat('Ticket médio',d.confirmed_orders?K.money(d.revenue/d.confirmed_orders):K.money(0),d.confirmed_orders+' vendas confirmadas')}
 ${stat('Produtos cadastrados',products.length,pub.length+' publicados · '+(products.length-pub.length)+' em rascunho')}
 ${stat('Camisas em estoque',piecesInStock,'peças em '+modelsInStock+' modelo(s) com estoque')}
 ${stat('Estoque baixo',pub.filter(p=>stockTotal(p)>0&&stockTotal(p)<=2).length,'publicados com até 2 peças','pinknum')}
 ${stat('Esgotados',pub.filter(p=>stockTotal(p)<=0).length,'publicados sem estoque (ocultos na loja)')}
 </div>
 <p class="notice">Contagem honesta: só pagamento confirmado/em preparação/enviado/entregue, sem dupla contagem; pedido aguardando confirmação de valor não entra até o total final ser salvo e o pagamento confirmado.<br>
 Pix cadastrada: <strong>${esc(maskPix(settings&&settings.pix_key))}</strong> (chave inteira só na aba Pix).</p>`;
 $('#dashNew').onclick=()=>{goTab('products');$('#newP').click();};
 $('#dashSale').onclick=()=>{goTab('orders');$('#manual').click();};
 $('#dashPix').onclick=()=>goTab('pix');}
function renderProducts(){const cats=[...new Set(products.map(p=>p.category).filter(Boolean))].sort();
 const types=[...new Set(products.map(p=>p.type).filter(Boolean))].sort();
 $('#tabOut').innerHTML=`<h1 class="page">Produtos</h1>
 <p class="sub">${products.length} cadastrados · ${products.filter(p=>p.published).length} publicados na loja. SKU em sequência, uma foto por produto.</p>
 <div class="newbar"><span class="hint">Cadastrar camisa nova, sem rolar a lista toda</span>
 <button class="btn" id="newP">+ Novo produto (SKU ${K.nextSku(products)})</button></div>
 <div class="card"><div class="filters">
 <div class="field full"><label>Buscar</label>
 <input id="pSearch" type="search" placeholder="SKU, clube, modelo…" aria-label="Buscar produto" value="${esc(pFilters.q)}"></div>
 <div class="field"><label>Status</label><select id="pStatus">
 <option value="">Todos</option><option value="pub" ${pFilters.st==='pub'?'selected':''}>Publicados</option><option value="draft" ${pFilters.st==='draft'?'selected':''}>Rascunhos</option></select></div>
 <div class="field"><label>Tipo / versão</label><select id="pType"><option value="">Todas</option>
 ${types.map(t=>`<option ${pFilters.ty===t?'selected':''}>${esc(t)}</option>`).join('')}</select></div>
 <div class="field"><label>Categoria</label><select id="pCat"><option value="">Todas</option>
 ${cats.map(c=>`<option ${pFilters.ct===c?'selected':''}>${esc(c)}</option>`).join('')}</select></div>
 </div></div><p class="mut" id="pCount"></p><div id="pList"></div><div id="pForm"></div>`;
 const list=()=>{pFilters={q:$('#pSearch').value,st:$('#pStatus').value,
   ty:$('#pType').value,ct:$('#pCat').value};
  const q=K.norm(pFilters.q),st=pFilters.st,ty=pFilters.ty,ct=pFilters.ct;
  const found=products.filter(p=>(!q||K.norm([p.club,p.title,p.sku].join(' ')).includes(q))
   &&(!st||(st==='pub')===!!p.published)&&(!ty||p.type===ty)&&(!ct||p.category===ct));
  $('#pCount').textContent=found.length+' produtos encontrados';
  $('#pList').innerHTML=found.map(p=>`<div class="pcard" data-pcard="${esc(p.id)}" data-psku="${esc(p.sku)}">
   ${p.image_url?`<img src="${esc(p.image_url)}" alt="">`:'<div class="ph">👕</div>'}
   <div class="info"><span class="sku">${esc(p.sku)}</span>
   <span class="badge ${p.published?'':'draft'}">${p.published?'Publicado':'Rascunho'}</span>
   ${p.featured?'<span class="badge feat">Destaque</span>':''}
   ${K.hasPlusExtra(p)&&(K.stockOf(p,'3XL')>0||K.stockOf(p,'4XL')>0)?'<span class="badge plus">Plus Size 3XL/4XL</span>':''}
   <h3>${esc(p.title)}</h3>
   <div class="mut">${esc(p.club)} · ${esc(p.type)} · ${esc(p.category||'')}${p.season?' · '+esc(p.season):''}</div>
   <div><span class="price">${K.money(p.retail_price)}</span> <span class="mut">varejo ·
   atacado ${p.wholesale_price!=null?K.money(p.wholesale_price)+' por peça':'a definir — loja mostra “consulte no WhatsApp”'}${K.hasPlusExtra(p)?' · 3XL/4XL:'+(K.plusExtraOf(p,'varejo')?' +'+K.money(K.plusExtraOf(p,'varejo'))+' varejo':'')+(K.plusExtraOf(p,'atacado')?' / +'+K.money(K.plusExtraOf(p,'atacado'))+' atacado':''):''}</span></div>
   <div class="mut">Estoque: ${stockTotal(p)} (${stockSummary(p)})</div>
   <div class="pactions"><button class="btn navy small" data-edit="${esc(p.id)}">Editar</button>
   <button class="btn ghost small" data-dup="${esc(p.id)}">Duplicar</button>
   <button class="btn ghost small" data-toggle="${esc(p.id)}">${p.published?'Despublicar':'Publicar'}</button>
   <button class="btn danger small" data-del="${esc(p.id)}">Excluir</button></div>
   </div></div>`).join('')||'<div class="empty"><h3>Nenhum produto encontrado</h3><p class="mut">Tente outra busca ou cadastre um produto novo.</p></div>';
  $('#pList').querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>editProduct(products.find(p=>String(p.id)===b.dataset.edit)));
  $('#pList').querySelectorAll('[data-dup]').forEach(b=>b.onclick=()=>{const p=products.find(x=>String(x.id)===b.dataset.dup);
   editProduct({...p,id:'',sku:K.nextSku(products),title:p.title+' (cópia)',published:false});});
  $('#pList').querySelectorAll('[data-toggle]').forEach(b=>b.onclick=async()=>{
   const p=products.find(x=>String(x.id)===b.dataset.toggle);
   try{if(C.demo){p.published=!p.published;saveDemo();render();}
    else{await AmoraDB.adminPatch(token,'amora_products','id=eq.'+encodeURIComponent(p.id),
     {published:!p.published,updated_at:new Date().toISOString()});
     toast(p.published?'Produto despublicado.':'Produto publicado ✓');await loadAll();}}
   catch(err){toast('Não consegui: '+err.message);}});
  $('#pList').querySelectorAll('[data-del]').forEach(b=>b.onclick=async()=>{
   const p=products.find(x=>String(x.id)===b.dataset.del);
   if(!confirm('Excluir '+p.title+'? Essa ação não tem volta.'))return;
   try{if(C.demo){products=products.filter(x=>x.id!==p.id);saveDemo();}
    else await AmoraDB.adminDelete(token,'amora_products','id=eq.'+encodeURIComponent(p.id));
    dirty=false;toast('Produto excluído.');await loadAll();}
   catch(err){toast('Não consegui excluir: '+err.message);}});};
 ['pSearch','pStatus','pType','pCat'].forEach(id=>$('#'+id).oninput=list);list();updateTopOffset();
 $('#newP').onclick=()=>editProduct({id:'',sku:K.nextSku(products),club:'',title:'',season:'',supplier:'',
  category:'Brasileiras',type:'Torcedor',retail_price:95,wholesale_price:null,plus_retail_extra:null,plus_wholesale_extra:null,featured:false,published:false,
  image_url:'',images:[],description:'',stock:{P:0,M:0,G:0,GG:0,'2XL':0,'3XL':0,'4XL':0}});}
function editProduct(p){dirty=false;listScrollY=window.scrollY;
 const st=K.normalizeStock(p.stock);const photos=imageList(p);
 $('#pForm').innerHTML=`<div class="modal-backdrop" id="pModal"><div class="modal-box" role="dialog" aria-modal="true" aria-label="${p.id?'Editar produto':'Novo produto'} ${esc(p.sku)}">
 <div class="modal-head"><h2>${p.id?'Editar':'Novo produto'} — ${esc(p.sku)}</h2>
 <button class="modal-x" type="button" id="closeP" aria-label="Fechar sem salvar">✕</button></div>
 <form id="pf"><div class="modal-body">
 <div class="field"><label>SKU (preenchido automaticamente)</label>
 <input name="sku" value="${esc(p.sku)}" readonly>
 <span class="mut">${p.id?'Código desta peça.':'É o próximo número depois da última peça. Se cancelar sem salvar, esse número não é gasto e volta no próximo cadastro.'}</span></div>
 ${[1,2,3].map(i=>`<div class="field photoslot"><label>Foto ${i}${i===1?' (principal)':''}</label>
 <input type="file" id="photoFile${i}" accept="image/*">
 <p class="mut" id="photoMsg${i}">Toque para escolher a foto do celular (1080×1350). Ela sobe sozinha.</p>
 <label>Endereço da foto ${i} (preenche sozinho ao enviar) <input name="image_${i}" value="${esc(photos[i-1]||'')}"></label>
 <div id="prev${i}">${photos[i-1]?`<img class="zoom" src="${esc(photos[i-1])}" alt="Prévia da foto ${i}">`:''}</div>
 ${i>1?`<p><button class="btn ghost small" type="button" id="removePhoto${i}">Remover foto ${i}</button></p>`:''}</div>`).join('')}
 ${[['club','Clube',p.club],['title','Título',p.title],['season','Temporada',p.season||'']]
   .map(([n,l,v])=>`<div class="field"><label>${l}</label><input name="${n}" value="${esc(v)}"></div>`).join('')}
 <div class="field"><label>Fornecedor</label><select name="supplier" id="psupplier">
 ${optionsHtml(SUPPLIERS,p.supplier||'','Selecione')}</select>
 <div id="supplierOtherWrap" ${p.supplier==='Outro'?'':'hidden'}><label>Qual fornecedor?</label>
 <input name="supplier_other" value=""></div></div>
 <div class="field"><label>Categoria</label><select name="category" id="pcategory">
 ${optionsHtml(CATEGORIES,p.category||'Brasileiras')}</select></div>
 <div class="field"><label>Tipo / versão</label><select name="type" id="ptype">
 ${['Torcedor','Jogador','Retrô','Kit treino','Kit infantil'].map(t=>`<option ${p.type===t?'selected':''}>${t}</option>`).join('')}</select></div>
 <div class="field"><label>Varejo (R$)</label><input name="retail_price" inputmode="decimal" value="${p.retail_price??''}">
 <span class="mut">Sugestão: Torcedor 95 · Jogador 115 · Retrô 140. Aceita vírgula (ex.: 95,00).</span></div>
 <div class="field"><label>Atacado por peça (R$, vazio = consulte no WhatsApp)</label><input name="wholesale_price" inputmode="decimal" value="${p.wholesale_price??''}"></div>
 <div class="field"><label>Acréscimo 3XL/4XL no varejo (R$, opcional)</label><input name="plus_retail_extra" inputmode="decimal" value="${p.plus_retail_extra??''}" placeholder="Padrão: 15">
 <span class="mut">Plus Size: vazio = padrão +R$ 15 no varejo; 0 = sem acréscimo. Preencha outro valor só se esta camisa for diferente. Na loja o preço sobe ao escolher 3XL/4XL.</span></div>
 <div class="field"><label>Acréscimo 3XL/4XL no atacado (R$, opcional)</label><input name="plus_wholesale_extra" inputmode="decimal" value="${p.plus_wholesale_extra??''}" placeholder="Padrão: 10">
 <span class="mut">Vazio = padrão +R$ 10 no atacado; 0 = sem acréscimo. Sem valor de atacado definido, a loja continua mostrando “consulte no WhatsApp”.</span></div>
 <fieldset><legend>Estoque por tamanho</legend><div class="stockgrid">${K.SIZES.map(s=>
  `<label>${s} <input name="stock_${s}" type="number" min="0" step="1" value="${st[s]||0}"></label>`).join('')}</div></fieldset>
 <div class="field"><label>Descrição</label><textarea name="description" rows="3">${esc(p.description||'')}</textarea></div>
 <label class="check"><input type="checkbox" name="featured" ${p.featured?'checked':''}> Destaque</label>
 <label class="check"><input type="checkbox" name="published" ${p.published?'checked':''}> Publicado (desmarcar = rascunho/despublicar)</label>
 </div><div class="modal-foot"><p class="err" id="pfErr"></p>
 <div class="modal-actions"><button class="btn" type="submit" id="saveP">Salvar produto</button>
 <button class="btn ghost" type="button" id="cancelP">Cancelar</button>
 ${p.id?'<button class="btn danger" type="button" id="delP">Excluir</button>':''}</div></div></form></div></div>`;
 document.body.classList.add('modal-lock');
 const closeForm=(force,msg)=>{if(!force&&dirty&&!confirm('Há alterações não salvas. Fechar sem salvar?'))return false;
  dirty=false;closeProductModal=null;document.body.classList.remove('modal-lock');
  $('#pForm').innerHTML='';window.scrollTo(0,listScrollY);if(msg)toast(msg);return true;};
 closeProductModal=()=>closeForm(false);
 const cancelMsg=p.id?'Edição cancelada — nada foi alterado.'
  :'Cadastro cancelado — o SKU '+p.sku+' continua livre.';
 $('#closeP').onclick=()=>closeForm(false);
 $('#cancelP').onclick=()=>closeForm(false,cancelMsg);
 $('#pModal').onclick=e=>{if(e.target.id==='pModal')closeForm(false);};
 const firstField=$('#pf [name=club]');if(firstField&&window.innerWidth>700)firstField.focus();
 const form=$('#pf');form.oninput=()=>dirty=true;
 [1,2,3].forEach(i=>{const input=form['image_'+i],prev=$('#prev'+i),msg=$('#photoMsg'+i);
  input.oninput=e=>{prev.innerHTML=e.target.value?`<img class="zoom" src="${esc(e.target.value)}" alt="Prévia da foto ${i}">`:'';};
  const rm=$('#removePhoto'+i);if(rm)rm.onclick=()=>{input.value='';prev.innerHTML='';dirty=true;
   msg.textContent='Foto '+i+' removida. Salve o produto para valer.';};
  const pf=$('#photoFile'+i);pf.onchange=async()=>{const file=pf.files&&pf.files[0];if(!file)return;
   msg.textContent='Enviando foto '+i+'…';
   try{if(C.demo)throw new Error('Envio de foto só no painel real, fora da demonstração.');
    const ext=(file.name.split('.').pop()||'jpg').toLowerCase().replace(/[^a-z0-9]/g,'')||'jpg';
    const path=(p.sku||'produto').toLowerCase()+'-'+i+'-'+Date.now()+'.'+ext;
    const url=await AmoraDB.uploadPhoto(token,file,path);
    input.value=url;dirty=true;
    prev.innerHTML=`<img class="zoom" src="${esc(url)}" alt="Prévia da foto ${i}">`;
    msg.textContent='Foto '+i+' enviada ✓ Agora é só salvar o produto.';
   }catch(err){msg.textContent='Não consegui enviar: '+err.message;}};});
 $('#psupplier').onchange=e=>{$('#supplierOtherWrap').hidden=e.target.value!=='Outro';};
 $('#ptype').onchange=e=>{const sug=K.RETAIL_SUGGESTION[e.target.value];
  if(sug&&confirm('Usar varejo sugerido de '+K.money(sug)+' para '+e.target.value+'?'))form.retail_price.value=sug;};
 const del=$('#delP');if(del)del.onclick=async()=>{if(!confirm('Excluir '+p.title+'? Essa ação não tem volta.'))return;
  if(C.demo){products=products.filter(x=>x.id!==p.id);saveDemo();}
  else await AmoraDB.adminDelete(token,'amora_products','id=eq.'+encodeURIComponent(p.id));
  dirty=false;closeProductModal=null;document.body.classList.remove('modal-lock');
  toast('Produto excluído.');await loadAll();window.scrollTo(0,listScrollY);};
 form.onsubmit=async e=>{e.preventDefault();const f=new FormData(form);let savedRef=null;
  const saveBtn=$('#saveP');saveBtn.disabled=true;saveBtn.textContent='Salvando…';
  const prevStock=p.id?p.stock:{};
  const images=[1,2,3].map(i=>(f.get('image_'+i)||'').trim()).filter(Boolean);
  const row={sku:p.sku,club:f.get('club').trim(),title:f.get('title').trim()||f.get('club').trim(),
   season:f.get('season').trim(),
   supplier:f.get('supplier')==='Outro'?(f.get('supplier_other')||'').trim():f.get('supplier'),
   category:f.get('category'),
   type:f.get('type'),retail_price:K.parsePrice(f.get('retail_price')),
   wholesale_price:K.parsePrice(f.get('wholesale_price')),
   plus_retail_extra:K.parsePrice(f.get('plus_retail_extra')),
   plus_wholesale_extra:K.parsePrice(f.get('plus_wholesale_extra')),image_url:images[0]||'',images,
   description:f.get('description').trim(),featured:!!f.get('featured'),published:!!f.get('published'),
   stock:Object.fromEntries(K.SIZES.map(s=>[s,Math.max(0,parseInt(f.get('stock_'+s))||0)]))};
  const errs=K.validateProduct(row);if(errs.length){saveBtn.disabled=false;saveBtn.textContent='Salvar produto';return $('#pfErr').textContent=errs.join(' ');}
  try{if(C.demo){let savedId=p.id;
    if(p.id)Object.assign(products.find(x=>x.id===p.id),row);
    else{savedId='demo-'+Date.now();products.push({...row,id:savedId});}
    saveDemo();savedRef={id:savedId,sku:row.sku};await recordStockEntries({...row,id:savedId},prevStock);}
   else{const dbRow={sku:row.sku,club:row.club,title:row.title,season:row.season,
     supplier:row.supplier,category:row.category,type:row.type,
     retail_price:row.retail_price,wholesale_defined_price:row.wholesale_price,
     plus_retail_extra:row.plus_retail_extra,plus_wholesale_extra:row.plus_wholesale_extra,
     image_url:row.image_url,images:row.images,
     description:row.description,featured:row.featured,published:row.published,stock:row.stock,
     name:row.title,team:row.club,version:row.type,price:row.retail_price,
     updated_at:new Date().toISOString()};
    if(!p.id){const fresh=await AmoraDB.adminList(token,'amora_products','&order=sku.asc');
     const taken=new Set(fresh.map(x=>x.sku));
     if(taken.has(dbRow.sku))dbRow.sku=K.nextSku(fresh);}
    dbRow.id=p.id||newProductId(); /* id TEXT único; banco também tem default af-<uuid> */
    try{await AmoraDB.adminUpsert(token,'amora_products',dbRow);}
    catch(err){/* SQL 016 ainda não rodado: salva o resto e avisa que o acréscimo não gravou */
     if(!/plus_(retail|wholesale)_extra|schema cache/i.test(err.message))throw err;
     const semPlus={...dbRow};delete semPlus.plus_retail_extra;delete semPlus.plus_wholesale_extra;
     await AmoraDB.adminUpsert(token,'amora_products',semPlus);
     setTimeout(()=>toast('Produto salvo, mas o acréscimo 3XL/4XL NÃO gravou: falta rodar o SQL 016 no Supabase.'),2800);}
    savedRef={id:dbRow.id,sku:dbRow.sku};await recordStockEntries({...row,sku:dbRow.sku,id:dbRow.id},prevStock);}
   dirty=false;closeProductModal=null;document.body.classList.remove('modal-lock');
   toast('Produto salvo ✓ A vitrine reflete ao recarregar.');await loadAll();
   window.scrollTo(0,listScrollY);highlightSavedProduct(savedRef);}
  catch(err){saveBtn.disabled=false;saveBtn.textContent='Salvar produto';
   $('#pfErr').textContent=err.message;}};}
const CONFIRMED_STATUSES=['pagamento_confirmado','em_preparacao','enviado','entregue'];
function statusLabel(s){return{pedido_recebido:'Pedido recebido',
 aguardando_pagamento:'Pedido recebido · aguardando pagamento',
 aguardando_confirmacao_valor:'Aguardando confirmação do valor',pagamento_confirmado:'Pagamento confirmado',
 em_preparacao:'Em preparação',enviado:'Enviado / pronto para retirada',entregue:'Entregue',cancelado:'Cancelado'}[s]||s;}
function renderOrders(){$('#tabOut').innerHTML=`<h1 class="page">Pedidos e vendas</h1>
 <p class="sub">Pedidos do checkout e vendas manuais. Confirmar pagamento baixa o estoque uma vez só.</p>
 <div class="rowbtns"><button class="btn ghost" id="csv">Exportar CSV</button><span class="sp"></span>
 <button class="btn" id="manual">+ Registrar venda</button></div>
 <div class="card"><div class="filters">
 <div class="field full"><label>Buscar</label>
 <input id="oSearch" type="search" placeholder="Código, cliente, telefone…" aria-label="Buscar pedido" value="${esc(oFilters.q)}"></div>
 <div class="field"><label>Status</label><select id="oStatusF"><option value="">Todos</option>
 ${['pedido_recebido','aguardando_pagamento','aguardando_confirmacao_valor','pagamento_confirmado','em_preparacao','enviado','entregue','cancelado']
  .map(x=>`<option value="${x}" ${oFilters.st===x?'selected':''}>${statusLabel(x)}</option>`).join('')}</select></div>
 <div class="field"><label>Tipo</label><select id="oTypeF"><option value="">Todos</option>
 ${[...new Set(orders.map(o=>o.type).filter(Boolean))].map(t=>`<option ${oFilters.ty===t?'selected':''}>${esc(t)}</option>`).join('')}</select></div>
 </div><p class="mut" id="oSummary"></p></div>
 <div id="oList"></div><div id="oForm"></div>`;
 const list=()=>{oFilters={q:$('#oSearch').value,st:$('#oStatusF').value,ty:$('#oTypeF').value};
  const q=K.norm(oFilters.q),st=oFilters.st,ty=oFilters.ty;
  const found=orders.filter(o=>(!q||K.norm([o.code,o.customer_name,o.phone].join(' ')).includes(q))
   &&(!st||o.status===st)&&(!ty||o.type===ty));
  const conf=found.filter(o=>CONFIRMED_STATUSES.includes(o.status))
   .reduce((a,o)=>a+(K.orderTotal(o)??0),0);
  $('#oSummary').textContent=found.length+' registros · '+K.money(conf)+' confirmados';
  $('#oList').innerHTML=found.map(o=>`<div class="ocard" data-ocard="${esc(o.id)}"><h3>${esc(o.code)}</h3>
  <div class="mut">${esc(o.customer_name||'')} · ${esc(o.type)} · ${esc(statusLabel(o.status))} · ${new Date(o.created_at).toLocaleString('pt-BR')}</div>
  ${K.shippingOf(o)?`<div class="mut">Frete: ${esc(o.shipping_service)}${o.shipping_cep?' · CEP '+esc(o.shipping_cep):''} · ${K.money(o.shipping_price)}</div>`:''}
  ${K.paymentLabel(o)?`<div class="mut">Pagamento: ${esc(K.paymentLabel(o))}</div>`:''}
  ${o.tracking_code?`<div class="mut">📦 Rastreio: <strong>${esc(o.tracking_code)}</strong>${o.superfrete_status?' · '+esc(K.superfreteStatusLabel(o.superfrete_status)):''}</div>`:''}
  ${K.effectiveDiscount(o)&&K.orderTotal(o)!=null?`<div class="mut">Subtotal: ${K.money(K.orderBase(o))} · <span style="color:#2e9e5b">Desconto: − ${K.money(K.effectiveDiscount(o))}</span></div>`:''}
  <div>${K.totalLabel(o)}: <strong>${K.orderTotal(o)!=null?K.money(K.orderTotal(o)):'a confirmar (ref. varejo '+K.money(o.reference_total||0)+')'}</strong></div>
  ${(o.items||o.lines||[]).map(l=>`<div class="mut">${l.image_url?`<img src="${esc(l.image_url)}" alt="" style="width:28px;height:36px;object-fit:cover;vertical-align:middle;border-radius:6px"> `:''}${esc(l.title)} · ${esc(l.type||'')} · tam. ${esc(l.size)} · ${l.qty} × ${K.money(l.unit_price)} (${esc(K.appliedLabel(o,l))})</div>`).join('')}
  <div class="pactions">
  ${o.phone?`<a class="btn ghost small" target="_blank" rel="noopener" href="https://wa.me/${esc(String(o.phone).replace(/\D/g,''))}">WhatsApp cliente</a>`:''}
  <button class="btn navy small" data-act="${esc(o.id)}">Gerenciar</button></div></div>`).join('')
  ||`<div class="empty"><h3>Nenhum pedido ou venda ainda</h3>
  <p class="mut">Quando um cliente fechar na loja, o pedido aparece aqui. Você também pode registrar uma venda manual.</p></div>`;
  $('#oList').querySelectorAll('[data-act]').forEach(b=>b.onclick=()=>manageOrder(orders.find(o=>String(o.id)===b.dataset.act)));};
 ['oSearch','oStatusF','oTypeF'].forEach(id=>$('#'+id).oninput=list);list();
 $('#csv').onclick=()=>{const rows=[['codigo','data','cliente','telefone','email','tipo','status','frete_servico','frete_cep','frete_valor','pagamento','parcelas','subtotal','desconto','total_final'],
  ...orders.map(o=>[o.code,o.created_at,o.customer_name||'',o.phone||'',o.email||'',o.type,o.status,o.shipping_service||'',o.shipping_cep||'',o.shipping_price??'',o.payment_method||'',o.payment_installments??'',K.orderBase(o)??'',K.effectiveDiscount(o)||0,K.orderTotal(o)??''])];
  const csv=rows.map(r=>r.map(c=>'"'+String(c).replace(/"/g,'""').replace(/^([=+\-@])/,"'$1")+'"').join(';')).join('\n');
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv'}));
  a.download='amora-fut-pedidos.csv';a.click();};
 $('#manual').onclick=()=>{dirty=false;orderScrollY=window.scrollY;const sorted=[...products].sort((a,b)=>String(a.title||a.club).localeCompare(String(b.title||b.club),'pt-BR'));
  const prodLabel=p=>`${p.sku?p.sku+' · ':''}${p.title||p.club||'Sem nome'}${p.season?' '+p.season:''} · ${p.type||''} · ${K.money(p.retail_price)}${K.plusExtraOf(p,'varejo')?' · 3XL/4XL +'+K.money(K.plusExtraOf(p,'varejo')):''}`;
  const added=[]; // itens já adicionados (lista compacta abaixo da caixa)
  $('#oForm').innerHTML=`<div class="modal-backdrop" id="oModal"><div class="modal-box" role="dialog" aria-modal="true" aria-label="Venda manual">
  <div class="modal-head"><h2>Venda manual</h2>
  <button class="modal-x" type="button" id="closeM" aria-label="Fechar sem registrar">✕</button></div>
  <form id="mf"><div class="modal-body">
  <div class="field"><label>Cliente</label><input name="name" required></div>
  <div class="field"><label>Telefone</label><input name="phone" inputmode="tel"></div>
  <h3>Adicionar peça</h3>
  <div class="mf-picker">
   <div class="field"><label>Buscar camisa</label>
    <input id="mfSearch" type="search" placeholder="Nome, clube ou SKU…"></div>
   <div class="field"><label>Item do catálogo</label><select id="mfProd">
    <option value="">Escolha a camisa…</option>
    ${sorted.map(p=>`<option value="${esc(p.id)}">${esc(prodLabel(p))}${p.published?'':' (rascunho)'}</option>`).join('')}</select></div>
   <div class="filters"><div class="field"><label>Tamanho</label><select id="mfSize"></select></div>
   <div class="field"><label>Quantidade</label><input id="mfQty" type="number" min="1" step="1" value="1"></div>
   <div class="field"><label>Preço unitário (R$)</label><input id="mfUnit" inputmode="decimal"></div></div>
   <button type="button" class="btn ghost" id="mfAdd">+ Adicionar item</button>
  </div>
  <div id="mfItems"></div>
  <div class="field"><label>Desconto (R$, opcional)</label><input name="discount" inputmode="decimal" placeholder="0,00"></div>
  <div class="field"><label>Frete (R$, opcional — 0 ou vazio = sem frete/retirada)</label><input name="freight" inputmode="decimal" placeholder="0,00"></div>
  <p><strong id="mfFinal"></strong></p>
  <div class="field"><label>Data</label><input name="date" type="date" max="${new Date().toISOString().slice(0,10)}" required></div>
  <p class="mut">Ao registrar, o estoque dos itens escolhidos baixa uma vez só.</p>
  </div><div class="modal-foot"><p class="err" id="mfErr"></p>
  <div class="modal-actions"><button class="btn" type="submit" id="mfSave">Registrar venda manual (pagamento confirmado)</button>
  <button class="btn ghost" type="button" id="cancelM">Cancelar</button></div></div></form></div></div>`;
  document.body.classList.add('modal-lock');
  const manualHasData=()=>added.length>0||[...$('#mf').querySelectorAll('input,select')].some(el=>{
   if(['mfSearch','mfQty'].includes(el.id))return false;
   return el.value&&String(el.value).trim()!=='';});
  const closeManual=()=>{if(manualHasData()&&!confirm('Há dados da venda não registrados. Fechar sem registrar?'))return;
   finishOrderModal();window.scrollTo(0,orderScrollY);};
  closeProductModal=closeManual;
  $('#closeM').onclick=closeManual;$('#cancelM').onclick=closeManual;
  $('#oModal').onclick=e=>{if(e.target.id==='oModal')closeManual();};
  const sel=$('#mfProd'),sizeSel=$('#mfSize'),unit=$('#mfUnit');
  const sizeOptions=p=>K.SIZES.map(z=>{const st=K.stockOf(p,z);
   return `<option value="${z}" ${st<=0?'disabled':''}>${z} — estoque ${st}</option>`;}).join('');
  const itemsTotal=()=>Math.round(added.reduce((a,i)=>a+i.line_total,0)*100)/100;
  const renderAdded=()=>{$('#mfItems').innerHTML=added.length
   ?`<h3>Peças da venda (${added.reduce((a,i)=>a+i.qty,0)})</h3>`+added.map((i,ix)=>
    `<div class="mf-line-item">${i.image_url?`<img src="${esc(i.image_url)}" alt="">`:''}
     <span class="mf-line-txt"><strong>${esc(i.title)}</strong> · tam. ${esc(i.size)}<br>
     <span class="mut">${i.qty} × ${K.money(i.unit_price)} = <strong>${K.money(i.line_total)}</strong></span></span>
     <button type="button" class="btn ghost small mf-del" data-ix="${ix}" aria-label="Remover ${esc(i.title)}">✕</button></div>`).join('')
   :'<p class="mut">Nenhuma peça adicionada ainda.</p>';
   $('#mfItems').querySelectorAll('.mf-del').forEach(b=>b.onclick=()=>{
    added.splice(Number(b.dataset.ix),1);dirty=added.length>0;renderAdded();refreshTotals();});};
  const refreshTotals=()=>{const total=itemsTotal(),f=$('#mf');
   const d=Math.min(total,Math.max(0,K.parsePrice(f.discount.value)||0));
   const fr=Math.max(0,K.parsePrice(f.freight.value)||0);
   $('#mfFinal').textContent=total>0?`Itens: ${K.money(total)}${d?` · Desconto: − ${K.money(d)}`:''}${fr?` · Frete: ${K.money(fr)}`:''} · Total final: ${K.money(Math.max(0,total-d)+fr)}`:'';};
  $('#mfSearch').oninput=e=>{const q=K.norm(e.target.value);
   [...sel.options].forEach(o=>{if(o.value)o.hidden=!!q&&!K.norm(o.textContent).includes(q);});};
  const suggestUnit=()=>{const p=products.find(x=>String(x.id)===sel.value);if(!p)return;
   const u=K.unitPrice(p,sizeSel.value,'varejo');
   if(u!=null)unit.value=String(u).replace('.',',');};
  sel.onchange=()=>{const p=products.find(x=>String(x.id)===sel.value);
   sizeSel.innerHTML=p?sizeOptions(p):'';
   const first=p&&K.SIZES.find(z=>K.stockOf(p,z)>0);if(first)sizeSel.value=first;
   suggestUnit();};
  sizeSel.onchange=suggestUnit;
  $('#mfAdd').onclick=()=>{const p=products.find(x=>String(x.id)===sel.value);
   const size=sizeSel.value,qty=parseInt($('#mfQty').value)||0,u=K.parsePrice(unit.value);
   const err=m=>{$('#mfErr').textContent=m;};
   if(!p)return err('Escolha a camisa para adicionar.');
   if(!size||qty<1)return err('Confira tamanho e quantidade.');
   if(!(u>0))return err('Informe o preço unitário da peça.');
   const jaTem=added.filter(i=>String(i.product_id)===String(p.id)&&i.size===size)
    .reduce((a,i)=>a+i.qty,0);
   if(jaTem+qty>K.stockOf(p,size))
    return err(`Estoque insuficiente: ${p.title||p.club} tam. ${size} tem ${K.stockOf(p,size)} peça(s).`);
   err('');added.push({product_id:p.id,sku:p.sku||null,title:p.title||p.club||'',
    type:p.type||'',size,qty,unit_price:u,
    line_total:Math.round(qty*u*100)/100,image_url:p.image_url||null});
   $('#mfQty').value='1';dirty=true;renderAdded();refreshTotals();};
  renderAdded();$('#mf').oninput=e=>{if(e.target.id!=='mfSearch')dirty=true;refreshTotals();};
  $('#mf').onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target);
   const saveBtn=$('#mfSave');
   if(!added.length)return $('#mfErr').textContent='Adicione ao menos um item.';
   const items=added.map(i=>({...i}));
   const total=itemsTotal();
   const discount=Math.min(total,Math.max(0,K.parsePrice(f.get('discount'))||0));
   const freight=Math.round(Math.max(0,K.parsePrice(f.get('freight'))||0)*100)/100;
   if(f.get('date')>new Date().toISOString().slice(0,10))return $('#mfErr').textContent='Data futura não é permitida.';
   const row={code:'MANUAL-'+Date.now().toString(36).toUpperCase(),customer_name:f.get('name'),
    phone:f.get('phone'),email:'',type:'manual',status:'pagamento_confirmado',
    total:Math.round((total+freight)*100)/100,discount_amount:discount,
    shipping_price:freight>0?freight:null,shipping_service:freight>0?'Combinado':null,
    created_at:new Date(f.get('date')+'T12:00:00').toISOString(),items};
   if(C.demo){items.forEach(i=>{const p=products.find(x=>String(x.id)===String(i.product_id));
     if(p){p.stock=K.normalizeStock(p.stock);p.stock[i.size]=Math.max(0,p.stock[i.size]-i.qty);}});
    const demoId='demo-'+Date.now();
    orders.unshift({id:demoId,stock_deducted:true,...row});saveDemo();
    finishOrderModal();render();window.scrollTo(0,orderScrollY);highlightSavedOrder(demoId);
    toast('Venda manual registrada ✓');}
   else{saveBtn.disabled=true;saveBtn.textContent='Registrando…';
    try{const res=await AmoraDB.rpc(token,'create_manual_sale',{payload:row});
     const avisos=[];
     if(res&&res.stock_deducted===false)avisos.push('o estoque NÃO baixou: falta rodar o SQL 012 no Supabase');
     if(freight>0&&!(res&&Number(res.shipping_price)>0))avisos.push('o frete NÃO gravou: falta rodar o SQL 014 no Supabase');
     finishOrderModal();await loadAll();window.scrollTo(0,orderScrollY);
     if(res&&res.id)highlightSavedOrder(res.id);
     toast(avisos.length?'Venda registrada, mas '+avisos.join(' e ')+'.':'Venda manual registrada ✓');}
    catch(err){saveBtn.disabled=false;
     saveBtn.textContent='Registrar venda manual (pagamento confirmado)';
     $('#mfErr').textContent=err.message;}}}};}
async function printOrder(o){let items=o.items||o.lines||[];
 if(!items.length&&!C.demo&&token){try{items=await AmoraDB.adminList(token,'order_items','&order_id=eq.'+o.id);o.items=items;}catch(e){}}
 const total=K.orderTotal(o);
 let area=$('#printArea');
 if(!area){area=document.createElement('div');area.id='printArea';document.body.appendChild(area);}
 area.className='printing-order';
 area.innerHTML=`<div class="print-order">
  <h1>Amora Fut — Pedido ${esc(o.code)}</h1>
  <p><strong>Status:</strong> ${esc(statusLabel(o.status))} · <strong>Tipo:</strong> ${esc(o.type||'')}
  · <strong>Data:</strong> ${new Date(o.created_at).toLocaleString('pt-BR')}</p>
  <p><strong>Cliente:</strong> ${esc(o.customer_name||'')}<br>
  <strong>Telefone/WhatsApp:</strong> ${esc(o.phone||'—')}<br>
  <strong>E-mail:</strong> ${esc(o.email||'—')}</p>
  <table><thead><tr><th></th><th>Camisa</th><th>Versão</th><th>Tam.</th><th>Qtd.</th><th>Preço</th><th>Total</th></tr></thead>
  <tbody>${items.map(l=>`<tr><td>${l.image_url?`<img src="${esc(l.image_url)}" alt="">`:''}</td>
   <td>${esc(l.title||'')}${l.sku?`<br><small>${esc(l.sku)}</small>`:''}</td>
   <td>${esc(l.type||'')}</td><td>${esc(l.size||'')}</td><td>${l.qty||1}</td>
   <td>${K.money(l.unit_price)}<br><small>(${esc(K.appliedLabel(o,l))})</small></td><td>${K.money(l.line_total??(l.qty||1)*(l.unit_price||0))}</td></tr>`).join('')}</tbody></table>
  ${K.shippingOf(o)?`<p>Frete (${esc(o.shipping_service)}${o.shipping_cep?' · CEP '+esc(o.shipping_cep):''}): ${K.money(o.shipping_price)}</p>`:''}
  ${K.effectiveDiscount(o)&&total!=null?`<p>Subtotal: ${K.money(K.orderBase(o))}<br>Desconto: − ${K.money(K.effectiveDiscount(o))}</p>`:''}
  <p class="print-total">${K.totalLabel(o)}: <strong>${total!=null?K.money(total):'a confirmar (ref. varejo '+K.money(o.reference_total||0)+')'}</strong></p>
  ${o.ship_street?`<p><strong>Entrega:</strong> ${esc(o.ship_name||o.customer_name||'')} · CPF ${esc(K.formatDocument(o.customer_document||''))}<br>
  ${esc(o.ship_street)}, ${esc(o.ship_number||'S/N')}${o.ship_complement?' — '+esc(o.ship_complement):''} · ${esc(o.ship_district||'')} · ${esc(o.ship_city||'')}/${esc(o.ship_state||'')} · CEP ${esc(K.maskCEP(o.shipping_cep||''))}</p>`:''}
  ${o.tracking_code?`<p><strong>Rastreio:</strong> ${esc(o.tracking_code)}</p>`:''}
  <p>${o.ship_street?'Etiqueta gerada a partir do site (SuperFrete).':K.shippingOf(o)?'Endereço completo combinado no WhatsApp.':'Frete/entrega a combinar no WhatsApp.'}</p></div>`;
 toast('Pedido pronto para imprimir.');
 setTimeout(()=>window.print(),60);}

function labelSectionHtml(o){
 const pago=['pagamento_confirmado','em_preparacao','enviado'].includes(o.status);
 const temFrete=!!K.shippingOf(o),temEndereco=!!(o.ship_street&&o.customer_document);
 let corpo='';
 if(o.superfrete_order_id||o.tracking_code){
  corpo=`<p>${o.superfrete_status?esc(K.superfreteStatusLabel(o.superfrete_status)):'Etiqueta SuperFrete'}${o.tracking_code?`<br>📦 Rastreio: <strong>${esc(o.tracking_code)}</strong>`:''}</p>
  <div class="rowbtns">
  ${o.label_url?`<a class="btn small" target="_blank" rel="noopener" href="${esc(o.label_url)}">🖨 Imprimir etiqueta (PDF)</a>`
    :`<button type="button" class="btn small" id="sfPrint">🖨 Imprimir etiqueta (PDF)</button>`}
  <button type="button" class="btn ghost small" id="sfRefresh">Atualizar rastreio</button>
  ${o.superfrete_status==='pending'?`<button type="button" class="btn small" id="sfGen">Pagar etiqueta (saldo SuperFrete)</button>`:''}
  </div>`;
 }else if(pago&&temFrete&&temEndereco){
  corpo=`<p class="mut">Gera e paga a etiqueta na SuperFrete com o saldo da carteira, sem sair do painel. Confira o endereço abaixo antes.</p>
  <button type="button" class="btn" id="sfGen">Gerar etiqueta SuperFrete</button>`;
 }else{
  const falta=!pago?'o pagamento ser confirmado'
   :!temFrete?'frete calculado no site (este foi combinado no WhatsApp)'
   :'endereço completo/CPF do cliente (compra antiga ou combinada no WhatsApp)';
  corpo=`<p class="mut">Etiqueta pelo site ainda não dá aqui: falta ${falta}. Nesse caso, gere pelo painel da SuperFrete.</p>`;
 }
 const endereco=temEndereco?`<p class="mut"><strong>Entrega:</strong> ${esc(o.ship_name||o.customer_name||'')} · CPF ${esc(K.formatDocument(o.customer_document))}<br>
 ${esc(o.ship_street)}, ${esc(o.ship_number||'S/N')}${o.ship_complement?' — '+esc(o.ship_complement):''} · ${esc(o.ship_district||'')} · ${esc(o.ship_city||'')}/${esc(o.ship_state||'')} · CEP ${esc(K.maskCEP(o.shipping_cep||''))}</p>`:'';
 return `<div class="notice" id="sfBox"><h3>Etiqueta de envio (SuperFrete)</h3>
 ${endereco}${corpo}<p class="err" id="sfErr"></p><p class="mut" id="sfMsg"></p></div>`;}
async function shippingLabelAction(o,action,btn){
 if(dirty&&!confirm('Há alterações não salvas neste pedido. Continuar com a etiqueta descarta o que foi digitado. Continuar?'))return;
 const err=$('#sfErr'),msg=$('#sfMsg');if(err)err.textContent='';
 if(btn){btn.disabled=true;btn.dataset.txt=btn.textContent;
  btn.textContent=action==='gerar'?'Gerando etiqueta…':'Consultando…';}
 try{
  if(C.demo){o.superfrete_order_id='demo-etiqueta';o.superfrete_status='released';
   o.tracking_code='DEMO123456789BR';o.label_url='';saveDemo();finishOrderModal();render();
   manageOrder(o,{keepScroll:true});
   toast('Etiqueta de demonstração gerada (nada real).');return;}
  const r=await AmoraDB.shippingLabel(token,o.id,action);
  o.superfrete_order_id=r.superfrete_order_id||o.superfrete_order_id;
  o.superfrete_status=r.superfrete_status||o.superfrete_status;
  o.tracking_code=r.tracking_code||o.tracking_code;
  o.label_url=r.label_url||o.label_url;
  toast(action==='gerar'?'Etiqueta gerada ✓':'Etiqueta atualizada ✓');
  if(action==='imprimir'&&o.label_url)window.open(o.label_url,'_blank');
  const oid=o.id;finishOrderModal();await loadAll();
  const atualizado=orders.find(x=>String(x.id)===String(oid));
  if(atualizado)manageOrder(atualizado,{keepScroll:true});
 }catch(e){if(err)err.textContent=e.message;
  if(btn){btn.disabled=false;btn.textContent=btn.dataset.txt||'Tentar de novo';}}}
function manageOrder(o,opts){dirty=false;
 if(!opts||!opts.keepScroll)orderScrollY=window.scrollY;
 const itensResumo=o.items||o.lines||[];
 $('#oForm').innerHTML=`<div class="modal-backdrop" id="oModal"><div class="modal-box" role="dialog" aria-modal="true" aria-label="Gerenciar pedido ${esc(o.code)}">
 <div class="modal-head"><h2>${esc(o.code)} — ${esc(statusLabel(o.status))}</h2>
 <button class="modal-x" type="button" id="closeO" aria-label="Fechar sem salvar">✕</button></div>
 <div class="modal-body">
 <div class="order-summary">
 <p><strong>${esc(o.customer_name||'Cliente')}</strong>${o.phone?' · '+esc(o.phone):''}${o.email?'<br><span class="mut">'+esc(o.email)+'</span>':''}<br>
 <span class="mut">${esc(o.type||'')} · ${new Date(o.created_at).toLocaleString('pt-BR')}</span></p>
 ${itensResumo.map(l=>`<div class="oitem">${l.image_url?`<img src="${esc(l.image_url)}" alt="">`:'<span class="oitem-ph">👕</span>'}
 <span><strong>${esc(l.title||'')}</strong> · ${esc(l.type||'')} · tam. ${esc(l.size||'')}<br>
 <span class="mut">${l.qty||1} × ${K.money(l.unit_price)} (${esc(K.appliedLabel(o,l))}) = ${K.money(l.line_total??(l.qty||1)*(l.unit_price||0))}</span></span></div>`).join('')}
 ${K.shippingOf(o)?`<p class="mut">Frete: ${esc(o.shipping_service)}${o.shipping_cep?' · CEP '+esc(o.shipping_cep):''} · ${K.money(o.shipping_price)}</p>`:''}
 ${K.paymentLabel(o)?`<p class="mut">Pagamento: ${esc(K.paymentLabel(o))}</p>`:''}
 <p>${K.totalLabel(o)}: <strong>${K.orderTotal(o)!=null?K.money(K.orderTotal(o)):'a confirmar (ref. varejo '+K.money(o.reference_total||0)+')'}</strong></p>
 </div>
 ${o.status==='aguardando_confirmacao_valor'?`<form id="mt"><div class="notice warn">
 Atacado sem valor definido: salve o <strong>valor combinado no WhatsApp${K.shippingOf(o)?' (já incluindo o frete de '+K.money(o.shipping_price)+')':' (sem frete)'}</strong> para liberar Pix e confirmação. Se negociou desconto (ex.: 15/30+ peças), informe em R$ que ele sai do valor.
 <div class="field"><label>Valor combinado (R$)</label><input name="manual_total" inputmode="decimal" required></div>
 <div class="field"><label>Desconto (R$, opcional)</label><input name="discount" inputmode="decimal" placeholder="0,00" value="${K.discountOf(o)?String(K.discountOf(o)).replace('.',','):''}"><span class="mut" id="mtFinal"></span></div>
 <div class="field"><label>Detalhe do combinado (opcional)</label><input name="manual_note"></div>
 <button class="btn">Salvar total final</button></div></form>`:''}
 ${o.status==='aguardando_confirmacao_valor'?'':(CONFIRMED_STATUSES.includes(o.status)||o.status==='cancelado'
  ?`<p class="mut">Desconto: ${K.effectiveDiscount(o)?K.money(K.effectiveDiscount(o))+' aplicado. ':''}Pedido já pago/cancelado não muda de valor aqui — se combinou desconto depois, acerte direto com o cliente.</p>`
  :`<form id="df"><div class="field"><label>Desconto (R$)</label>
   <input name="discount" inputmode="decimal" placeholder="0,00" value="${K.discountOf(o)?String(K.discountOf(o)).replace('.',','):''}">
   <span class="mut" id="dfFinal"></span></div>
   <button class="btn ghost">Salvar desconto</button></form>`)}
 <div class="field"><label>Status</label><select id="oStatus">
 ${(o.status==='aguardando_confirmacao_valor'?['aguardando_confirmacao_valor']:[])
  .concat(['pedido_recebido','aguardando_pagamento','pagamento_confirmado','em_preparacao','enviado','entregue','cancelado'])
  .map(s=>`<option value="${s}" ${o.status===s?'selected':''}>${statusLabel(s)}</option>`).join('')}</select></div>
 <p class="mut">Fluxo: pedido recebido → pagamento confirmado → em preparação → enviado/pronto → entregue. Confirmar o pagamento (ou pular direto para uma etapa seguinte) baixa o estoque uma vez só.</p>
 <div class="field"><label>Conferir na separação (ler etiqueta)</label>
 <input id="scanCode" placeholder="Leia o código de barras ou digite AF-0000-M" autocomplete="off">
 <span class="mut">O leitor funciona como teclado: leia a etiqueta da peça e ela marca conferida. Peça errada avisa na hora. Vale nesta visita.</span></div>
 <div id="scanList"></div><p id="scanMsg"></p>
 ${labelSectionHtml(o)}
 <p class="mut">Confirmar pagamento baixa o estoque uma única vez (transação no servidor em produção).</p>
 </div><div class="modal-foot"><p class="err" id="oErr"></p>
 <div class="modal-actions"><button class="btn" id="oSave">Salvar status</button>
 <button class="btn ghost" id="oPrint">Imprimir pedido</button>
 ${o.phone?`<a class="btn ghost" target="_blank" rel="noopener" href="https://wa.me/${esc(String(o.phone).replace(/\D/g,''))}">WhatsApp cliente</a>`:''}
 <button class="btn ghost" type="button" id="cancelO">Fechar</button></div></div></div></div>`;
 document.body.classList.add('modal-lock');
 const closeOrder=()=>{if(dirty&&!confirm('Há alterações não salvas neste pedido. Fechar sem salvar?'))return;
  finishOrderModal();window.scrollTo(0,orderScrollY);};
 closeProductModal=closeOrder;
 $('#closeO').onclick=closeOrder;$('#cancelO').onclick=closeOrder;
 $('#oModal').onclick=e=>{if(e.target.id==='oModal')closeOrder();};
 const markDirty=e=>{if(e.target.id!=='scanCode')dirty=true;};
 $('#oModal').addEventListener('input',markDirty);
 $('#oModal').addEventListener('change',markDirty);
 const items=o.items||o.lines||[];
 $('#oPrint').onclick=()=>printOrder(o);
 const sfGen=$('#sfGen');if(sfGen)sfGen.onclick=()=>{
  if(confirm('Gerar e pagar a etiqueta deste pedido com o saldo da carteira SuperFrete?'))
   shippingLabelAction(o,'gerar',sfGen);};
 const sfPrint=$('#sfPrint');if(sfPrint)sfPrint.onclick=()=>shippingLabelAction(o,'imprimir',sfPrint);
 const sfRefresh=$('#sfRefresh');if(sfRefresh)sfRefresh.onclick=()=>shippingLabelAction(o,'atualizar',sfRefresh);
 const drawScan=()=>{const checked=checkedByOrder[o.id]||{};
  $('#scanList').innerHTML=items.map((l,i)=>`<div class="mut">${(checked[i]||0)>=(l.qty||1)?'✅':'⬜'}
   ${esc(l.title)} · tam. ${esc(l.size)} · ${checked[i]||0}/${l.qty||1} conferida(s)${l.sku?' · '+esc(K.labelCode(l.sku,l.size)):''}</div>`).join('');};
 drawScan();
 $('#scanCode').onkeydown=e=>{if(e.key!=='Enter')return;e.preventDefault();
  const code=e.target.value.trim();e.target.value='';if(!code)return;
  const checked=checkedByOrder[o.id]||(checkedByOrder[o.id]={});
  const r=K.checkScan(items,code,checked);const msg=$('#scanMsg');
  if(r.ok){checked[r.index]=(checked[r.index]||0)+1;
   const tudo=items.every((l,i)=>(checked[i]||0)>=(l.qty||1));
   msg.innerHTML='<span class="scanok">✓ '+esc(r.item.title)+' tam. '+esc(r.item.size)+' conferida'+
    (tudo?' — pedido completo, pode fechar!':'')+'</span>';}
  else msg.innerHTML='<span class="scanerr">✗ '+(r.reason==='ja-conferido'
   ?'Essa peça já foi conferida neste pedido.'
   :'Peça errada: esse código não é deste pedido.')+'</span>';
  drawScan();$('#scanCode').focus();};
 const preview=(base,d,el)=>{if(el)el.textContent=base!=null&&base>0
  ?'Subtotal '+K.money(base)+' − desconto '+K.money(Math.min(base,Math.max(0,d||0)))+' = total final '+K.money(Math.max(0,base-Math.max(0,d||0))):'';};
 const mt=$('#mt');if(mt){const upd=()=>{const f=new FormData(mt);
   preview(K.parsePrice(f.get('manual_total')),K.parsePrice(f.get('discount'))||0,$('#mtFinal'));};
  mt.oninput=upd;upd();
  mt.onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target);
  const v=K.parsePrice(f.get('manual_total'));if(!(v>0))return $('#oErr').textContent='Informe o valor combinado.';
  const d=Math.min(v,Math.max(0,K.parsePrice(f.get('discount'))||0));
  if(C.demo){o.manual_total=v;o.total=v;o.discount_amount=d;o.manual_note=f.get('manual_note');o.status='aguardando_pagamento';saveDemo();finishOrderModal();render();window.scrollTo(0,orderScrollY);highlightSavedOrder(o.id);toast('Total final salvo ✓');}
  else{try{await AmoraDB.rpc(token,'set_manual_total',{p_order_id:o.id,p_total:v,p_note:f.get('manual_note')});
    if(d>0)await AmoraDB.rpc(token,'set_discount',{p_order_id:o.id,p_discount:d});
    finishOrderModal();await loadAll();window.scrollTo(0,orderScrollY);highlightSavedOrder(o.id);
    toast('Total final salvo ✓ Pix e confirmação liberados.');}
   catch(err){$('#oErr').textContent=err.message;}}};}
 const df=$('#df');if(df){const upd=()=>preview(K.orderBase(o),K.parsePrice(new FormData(df).get('discount'))||0,$('#dfFinal'));
  df.oninput=upd;upd();
  df.onsubmit=async e=>{e.preventDefault();
  const d=Math.max(0,K.parsePrice(new FormData(df).get('discount'))||0);
  if(C.demo){o.discount_amount=Math.min(K.orderBase(o)??d,d);saveDemo();finishOrderModal();render();window.scrollTo(0,orderScrollY);highlightSavedOrder(o.id);toast('Desconto salvo ✓');}
  else{try{await AmoraDB.rpc(token,'set_discount',{p_order_id:o.id,p_discount:d});
    finishOrderModal();await loadAll();window.scrollTo(0,orderScrollY);highlightSavedOrder(o.id);
    toast('Desconto salvo ✓ O Pix/cartão já cobram o total final.');}
   catch(err){$('#oErr').textContent=err.message;}}}}
 $('#oSave').onclick=async()=>{const s=$('#oStatus').value;
  if(o.status==='aguardando_confirmacao_valor'&&s!=='cancelado')
   return $('#oErr').textContent='Salve primeiro o total final combinado.';
  if(C.demo){if(CONFIRMED_STATUSES.includes(s)&&!o.stock_deducted){o.stock_deducted=true;
    for(const l of(o.items||o.lines||[])){const p=products.find(x=>x.id===l.product_id);
     if(p){p.stock=K.normalizeStock(p.stock);const sz=l.size==='3G'?'3XL':l.size;
      if(sz in p.stock)p.stock[sz]=Math.max(0,p.stock[sz]-l.qty);}}}
   o.status=s;saveDemo();finishOrderModal();render();window.scrollTo(0,orderScrollY);highlightSavedOrder(o.id);toast('Status salvo ✓');}
  else{try{await AmoraDB.rpc(token,'set_order_status',{p_order_id:o.id,p_status:s});
    finishOrderModal();await loadAll();window.scrollTo(0,orderScrollY);highlightSavedOrder(o.id);
    toast('Status salvo ✓');}
   catch(err){$('#oErr').textContent=err.message;}}};}
/* ---- Hero da entrada: barra com a prévia fiel ao site (1 grande + 2
   pequenas). Clicar num quadrado (Hero 1/2/3) abre a lista de camisas;
   escolher atualiza a prévia na hora; Salvar grava os 3 ids em
   store_settings.hero_product_ids (SQL 015). Espaço vazio = automático
   (destaques primeiro), igual à loja. Sem a coluna, nada quebra: a
   prévia mostra o automático e o salvar avisa que falta o SQL 015. */
let heroDraft=null; /* [id|null, id|null, id|null] em edição nesta visita */
const heroSavedIds=()=>K.normalizeHeroIds(settings&&settings.hero_product_ids);
function heroTileHtml(slot,i){const p=slot.product;
 const rotulo='Hero '+(i+1)+(i===0?' (grande)':' (pequena)');
 if(!p)return `<button type="button" class="hero-tile${i===0?' big':''} empty" data-hero-slot="${i}"
  aria-label="Escolher camisa do ${rotulo}"><span class="hero-badge">${rotulo}</span>
  <span class="hero-empty">👕<br>Toque para escolher</span></button>`;
 return `<button type="button" class="hero-tile${i===0?' big':''}" data-hero-slot="${i}"
  aria-label="Trocar camisa do ${rotulo}: ${esc(p.title)}">
  <img src="${esc(p.image_url)}" alt="">
  <span class="hero-badge">${rotulo}${slot.auto?' · automático':''}</span>
  <span class="hero-info"><strong>${esc(p.title)}</strong>
  <em>${K.money(p.retail_price)} no varejo</em></span></button>`;}
function renderHero(){
 if(!heroDraft)heroDraft=heroSavedIds();
 const slots=K.heroSlots(products,heroDraft);
 const mudou=JSON.stringify(heroDraft)!==JSON.stringify(heroSavedIds());
 const linhaSlot=(slot,i)=>{const p=slot.product;
  const escolhido=heroDraft[i]?products.find(x=>String(x.id)===heroDraft[i]):null;
  const aviso=escolhido&&slot.auto?' — a escolhida está indisponível (rascunho, esgotada ou sem foto), a loja completa no automático':'';
  return `<li><strong>Hero ${i+1}${i===0?' (grande)':' (pequena)'}:</strong> ${
   p?esc(p.title)+' ('+esc(p.sku||'')+')':'nenhuma camisa disponível'} ${
   slot.auto?'<span class="badge">automático</span>':'<span class="badge feat">escolhida por você</span>'}${aviso}</li>`;};
 $('#tabOut').innerHTML=`<h1 class="page">Hero da entrada</h1>
 <p class="sub">O outdoor que o cliente vê ao abrir o site: 1 camisa grande e 2 pequenas.
 Toque num quadrado para escolher a camisa dele. Espaço sem escolha fica no automático (destaques primeiro).</p>
 <div class="hero-preview"><span class="hero-seal">AMORA FUT STREETWEAR</span>
 <div class="hero-title">NÃO É SÓ CAMISA.<br><span>É O SEU MANTO.</span></div>
 <div class="hero-grid">${slots.map(heroTileHtml).join('')}</div></div>
 <div class="card"><h2>Como está agora</h2>
 <ul class="hero-slots">${slots.map(linhaSlot).join('')}</ul>
 <p class="err" id="heroErr"></p>
 <div class="rowbtns"><button class="btn" id="heroSave" ${mudou?'':'disabled'}>Salvar e aplicar na loja</button>
 <button class="btn ghost" id="heroAuto">Limpar e voltar ao automático</button></div>
 <p class="mut">${mudou?'Há troca ainda não salva — a loja só muda depois de salvar.':'A prévia acima é o que está valendo na loja.'}</p></div>
 <div id="heroPicker"></div>`;
 $('#tabOut').querySelectorAll('[data-hero-slot]').forEach(b=>
  b.onclick=()=>openHeroPicker(+b.dataset.heroSlot));
 const gravar=async ids=>{const err=$('#heroErr');err.textContent='';
  try{
   if(C.demo){settings={...settings,hero_product_ids:ids};saveDemo();}
   else await AmoraDB.adminUpsert(token,'store_settings',{id:1,hero_product_ids:ids});
   settings={...settings,hero_product_ids:ids};heroDraft=[...ids];dirty=false;
   toast(ids.some(Boolean)?'Hero salvo ✓ A entrada da loja já mostra essas camisas.':'Hero no automático ✓ A entrada volta aos destaques.');
   renderHero();
  }catch(ex){err.textContent=/hero_product_ids|column/i.test(ex.message)
   ?'Falta rodar o SQL 015 no Supabase para guardar a escolha do Hero. Enquanto isso, a loja segue no automático.'
   :'Não consegui salvar: '+ex.message;}};
 $('#heroSave').onclick=()=>gravar([...heroDraft]);
 $('#heroAuto').onclick=()=>{if(!heroDraft.some(Boolean)&&!heroSavedIds().some(Boolean)){
   toast('Já está tudo no automático.');return;}
  if(confirm('Limpar as escolhas e voltar ao automático (destaques primeiro)?'))
   gravar([null,null,null]);};}
function openHeroPicker(slot){
 const motivo=p=>!p.published?'rascunho':!p.image_url?'sem foto'
  :stockTotal(p)<=0?'sem estoque':'';
 const itemHtml=p=>{const m=motivo(p),atual=heroDraft[slot]===String(p.id);
  return `<button type="button" class="hero-pick" data-hero-pick="${esc(p.id)}" ${m?'disabled':''}>
   ${p.image_url?`<img src="${esc(p.image_url)}" alt="">`:'<span class="hero-pick-ph">👕</span>'}
   <span class="hero-pick-txt"><strong>${esc(p.title)}</strong>
   <span class="mut">${esc(p.sku||'')} · ${esc(p.club||'')} · ${esc(p.type||'')}</span>
   <span class="mut">Estoque: ${stockTotal(p)} peça(s)${p.featured?' · destaque':''}${m?' · '+m+' (não entra no Hero)':''}${atual?' · está neste espaço':''}</span></span></button>`;};
 $('#heroPicker').innerHTML=`<div class="modal-backdrop" id="heroModal">
 <div class="modal-box" role="dialog" aria-modal="true" aria-label="Escolher camisa do Hero ${slot+1}">
 <div class="modal-head"><h2>Hero ${slot+1}${slot===0?' (grande)':' (pequena)'} — escolher camisa</h2>
 <button class="modal-x" type="button" id="heroClose" aria-label="Fechar sem escolher">✕</button></div>
 <div class="modal-body">
 <div class="field full"><label>Buscar</label>
 <input id="heroSearch" type="search" placeholder="SKU, clube, modelo…" aria-label="Buscar camisa para o Hero"></div>
 <button type="button" class="hero-pick auto" data-hero-pick="">
 <span class="hero-pick-ph">✨</span><span class="hero-pick-txt"><strong>Automático neste espaço</strong>
 <span class="mut">A loja completa com os destaques, como hoje.</span></span></button>
 <div id="heroList"></div></div></div></div>`;
 document.body.classList.add('modal-lock');
 const fechar=()=>{$('#heroPicker').innerHTML='';
  document.body.classList.remove('modal-lock');closeProductModal=null;};
 closeProductModal=fechar;
 const lista=()=>{const q=K.norm($('#heroSearch').value);
  const found=products.filter(p=>!q||K.norm([p.club,p.title,p.sku,p.type].join(' ')).includes(q))
   .sort((a,b)=>(motivo(a)?1:0)-(motivo(b)?1:0)||(b.featured?1:0)-(a.featured?1:0)
    ||String(a.title).localeCompare(String(b.title),'pt-BR'));
  $('#heroList').innerHTML=found.map(itemHtml).join('')
   ||'<div class="empty"><h3>Nenhuma camisa encontrada</h3><p class="mut">Tente outra busca.</p></div>';
  $('#heroList').querySelectorAll('[data-hero-pick]').forEach(b=>b.onclick=()=>escolher(b.dataset.heroPick));};
 const escolher=id=>{const novo=id||null;
  /* mesma camisa em dois espaços: ela muda para este espaço */
  heroDraft=heroDraft.map((v,i)=>i===slot?novo:(v&&v===novo?null:v));
  dirty=JSON.stringify(heroDraft)!==JSON.stringify(heroSavedIds());
  fechar();renderHero();
  toast(novo?'Prévia atualizada — toque em “Salvar e aplicar na loja”.':'Espaço no automático — toque em “Salvar e aplicar na loja”.');};
 $('#heroPicker').querySelector('[data-hero-pick=""]').onclick=()=>escolher('');
 $('#heroSearch').oninput=lista;lista();
 $('#heroClose').onclick=fechar;
 $('#heroModal').onclick=e=>{if(e.target.id==='heroModal')fechar();};
 $('#heroSearch').focus();}
function renderPix(){const s=settings||{};
 $('#tabOut').innerHTML=`<h1 class="page">Pix da loja</h1>
 <p class="sub">A chave cadastrada aqui é a que aparece no checkout. Troque quando precisar; limpar desativa o Pix na tela. Teste sempre identificado como teste.</p>
 <div class="card"><form id="pixForm">
 <div class="field"><label>Chave Pix</label><input name="pix_key" value="${esc(s.pix_key||'')}" placeholder="Vazio = Pix a cadastrar"></div>
 <div class="field"><label>Favorecido (como no banco)</label><input name="pix_name" value="${esc(s.pix_name||'')}"></div>
 <div class="field"><label>Cidade</label><input name="pix_city" value="${esc(s.pix_city||'')}"></div>
 <p class="err" id="pixErr"></p><div id="pixPrev" class="pixprev"></div>
 <div class="rowbtns"><button class="btn" type="submit">Salvar Pix</button>
 <button class="btn ghost" type="button" id="pixTest">Gerar teste</button>
 <button class="btn ghost" type="button" id="pixClear">Limpar / desativar</button></div></form></div>`;
 const prev=()=>{const f=new FormData($('#pixForm'));
  const payload=K.pixPayload({key:f.get('pix_key'),name:f.get('pix_name'),city:f.get('pix_city'),amount:0.01,txid:'TESTE'});
  $('#pixPrev').innerHTML=payload?`<span class="lbl">Como o cliente vê</span><br><strong>Prévia de TESTE (R$ 0,01 — não é cobrança real):</strong><br><code style="word-break:break-all">${esc(payload)}</code><br>Payload válido: ${K.validatePixPayload(payload)?'sim ✓':'não'}`
   :'Preencha chave, favorecido e cidade para ver a prévia de teste.';};
 $('#pixForm').oninput=prev;prev();$('#pixTest').onclick=prev;
 const save=async row=>{if(C.demo){settings={...settings,...row};saveDemo();}
  else await AmoraDB.adminUpsert(token,'store_settings',{id:1,...row});
  toast('Pix salvo ✓ O checkout passa a usar estes dados.');await loadAll();};
 $('#pixForm').onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target);
  const row={pix_key:f.get('pix_key').trim(),pix_name:f.get('pix_name').trim(),pix_city:f.get('pix_city').trim()};
  if(row.pix_key&&(!row.pix_name||!row.pix_city))return $('#pixErr').textContent='Com chave, informe favorecido e cidade.';
  try{await save(row);}catch(err){$('#pixErr').textContent=err.message;}};
 $('#pixClear').onclick=async()=>{if(confirm('Limpar a chave Pix? O checkout volta a mostrar “a cadastrar”.'))
  await save({pix_key:'',pix_name:'',pix_city:''});};}
function renderSettings(){const s=settings||{},sd=s.sender||{};
 $('#tabOut').innerHTML=`<h1 class="page">Configurações</h1><p class="sub">O básico da loja, sem formulário gigante.</p><div class="card"><form id="setForm">
 <div class="field"><label>WhatsApp comercial (com DDI+DDD)</label><input name="whatsapp" value="${esc(s.whatsapp||C.whatsapp)}"></div>
 <div class="field"><label>Instagram</label><input name="instagram" value="${esc(s.instagram||C.instagram)}"></div>
 <button class="btn">Salvar configurações</button></form></div>
 <div class="card"><h2>Remetente das etiquetas (SuperFrete)</h2>
 <p class="sub">Quem posta as camisas. É daqui que sai a etiqueta gerada pelo site — confira CEP e endereço. Só você vê estes dados no painel.</p>
 <form id="senderForm">
 <div class="field"><label>Nome completo do remetente</label>
 <input name="name" value="${esc(sd.name||'')}" placeholder="Nome e sobrenome"></div>
 <div class="field"><label>CPF ou CNPJ do remetente (opcional)</label>
 <input name="document" inputmode="numeric" value="${esc(sd.document?K.formatDocument(sd.document):'')}" placeholder="Vazio = usa o documento da conta SuperFrete"></div>
 <div class="field"><label>CEP de origem</label>
 <input name="cep" inputmode="numeric" maxlength="9" value="${esc(sd.cep?K.maskCEP(sd.cep):'60347-540')}"></div>
 <div class="field"><label>Rua / avenida</label><input name="street" value="${esc(sd.street||'')}"></div>
 <div class="filters"><div class="field"><label>Número</label>
 <input name="number" value="${esc(sd.number||'')}"></div>
 <div class="field"><label>Complemento (opcional)</label>
 <input name="complement" value="${esc(sd.complement||'')}"></div></div>
 <div class="field"><label>Bairro</label><input name="district" value="${esc(sd.district||'')}"></div>
 <div class="filters"><div class="field"><label>Cidade</label>
 <input name="city" value="${esc(sd.city||'Fortaleza')}"></div>
 <div class="field"><label>Estado (UF)</label><select name="state">
 <option value="">UF</option>${K.UFS.map(u=>`<option ${(sd.state||'CE')===u?'selected':''}>${u}</option>`).join('')}</select></div></div>
 <div class="field"><label>Telefone do remetente</label>
 <input name="phone" inputmode="tel" value="${esc(sd.phone||'85 99802-2643')}"></div>
 <div class="field"><label>E-mail do remetente</label>
 <input name="email" type="email" value="${esc(sd.email||'')}"></div>
 <p class="mut" id="senderCepMsg">Digite o CEP e saia do campo para preencher rua/bairro/cidade, se der.</p>
 <p class="err" id="senderErr"></p>
 <button class="btn">Salvar remetente</button></form></div>
 <p class="notice">Preços de varejo/atacado e estoque ficam em Produtos. Pix fica na aba Pix. Para gerar etiqueta, mantenha saldo na carteira da SuperFrete.</p>`;
 $('#setForm').onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target);
  const row={whatsapp:f.get('whatsapp').replace(/\D/g,''),instagram:f.get('instagram').trim()};
  if(C.demo){settings={...settings,...row};saveDemo();toast('Ajustes salvos (demonstração).');}
  else{await AmoraDB.adminUpsert(token,'store_settings',{id:1,...row});toast('Ajustes salvos ✓');await loadAll();}};
 const sf=$('#senderForm');
 sf.cep.oninput=e=>{e.target.value=K.maskCEP(e.target.value);};
 sf.cep.onblur=async e=>{const cep=e.target.value.replace(/\D/g,'');
  if(cep.length!==8)return;
  try{const d=await(await fetch('https://viacep.com.br/ws/'+cep+'/json/')).json();
   if(d&&!d.erro){if(d.logradouro&&!sf.street.value)sf.street.value=d.logradouro;
    if(d.bairro&&!sf.district.value)sf.district.value=d.bairro;
    if(d.localidade)sf.city.value=d.localidade;if(d.uf)sf.state.value=d.uf;
    $('#senderCepMsg').textContent='Endereço preenchido pelo CEP — confira rua e número.';}
  }catch(err){/* sem ViaCEP, digita na mão */}};
 sf.onsubmit=async e=>{e.preventDefault();const f=new FormData(sf);
  const sender={name:f.get('name').trim(),document:f.get('document').replace(/\D/g,''),
   cep:f.get('cep').replace(/\D/g,''),street:f.get('street').trim(),
   number:f.get('number').trim(),complement:f.get('complement').trim(),
   district:f.get('district').trim(),city:f.get('city').trim(),
   state:f.get('state'),phone:f.get('phone').replace(/\D/g,''),
   email:f.get('email').trim()};
  const err=m=>{$('#senderErr').textContent=m;};
  if(!K.fullNameOk(sender.name))return err('Informe nome e sobrenome do remetente.');
  if(sender.document){const v=sender.document.length===11?K.validateCPF(sender.document)
    :sender.document.length===14?K.validateCNPJ(sender.document):{ok:false,error:'CPF/CNPJ inválido.'};
   if(!v.ok)return err(v.error);}
  if(sender.cep.length!==8)return err('Informe o CEP de origem com 8 dígitos.');
  if(sender.street.length<3)return err('Informe a rua do remetente.');
  if(sender.district.length<2)return err('Informe o bairro do remetente.');
  if(sender.city.length<2||!K.UFS.includes(sender.state))return err('Confira cidade e estado (UF) do remetente.');
  try{
   if(C.demo){settings={...settings,sender};saveDemo();toast('Remetente salvo (demonstração).');}
   else{await AmoraDB.adminUpsert(token,'store_settings',{id:1,sender});
    toast('Remetente salvo ✓ Já dá para gerar etiqueta no pedido pago.');await loadAll();}
  }catch(ex){err(/sender|column/i.test(ex.message)
   ?'Falta rodar o SQL 013 no Supabase para guardar o remetente.':ex.message);}};}
$('#tabs').querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{
 if(dirty&&!confirm('Há alterações não salvas. Sair mesmo assim?'))return;
 dirty=false;closeProductModal=null;document.body.classList.remove('modal-lock');
 tab=b.dataset.tab;render();});
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();}});
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&closeProductModal)closeProductModal();});
function saveSession(r){token=r.access_token;refreshToken=r.refresh_token||refreshToken;
 sessionStorage.setItem('af_admin_token',token);
 if(refreshToken)sessionStorage.setItem('af_admin_refresh',refreshToken);}
AmoraDB.setRefresh(async()=>{if(!refreshToken)return null;
 const r=await AmoraDB.refreshSession(refreshToken);saveSession(r);return token;});
/* Botão Atualizar: recarrega produtos/pedidos/configurações sem recarregar
   a página, mantendo aba, busca/filtros e posição de rolagem. Formulário
   aberto com algo preenchido nunca é descartado em silêncio. */
let refreshing=false;
function formAbertoComDados(){
 if(dirty)return true;
 const mf=$('#mf');
 if(mf){const itens=$('#mfItems');
  if(itens&&itens.children.length)return true;
  return [...mf.querySelectorAll('input,select')].some(el=>{
   if(el.id==='mfQty')return el.value&&el.value!=='1';
   return el.value&&String(el.value).trim()!=='';});}
 const of=$('#oForm');return !!(of&&of.innerHTML.trim());}
async function refreshPanel(){
 if(refreshing)return;
 if(formAbertoComDados()&&!confirm('Há um formulário aberto com alterações não salvas. Atualizar agora fecha esse formulário e perde o que foi digitado. Atualizar mesmo assim?'))return;
 dirty=false;closeProductModal=null;document.body.classList.remove('modal-lock');
 const btn=$('#refreshBtn'),y=window.scrollY;
 const keep={};['oSearch','oStatusF','oTypeF'].forEach(id=>{const el=document.getElementById(id);if(el)keep[id]=el.value;});
 refreshing=true;btn.disabled=true;btn.textContent='⟳ Atualizando…';
 try{await loadAll();
  Object.entries(keep).forEach(([id,v])=>{const el=document.getElementById(id);
   if(el&&el.value!==v){el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}));}});
  window.scrollTo(0,y);
  toast('Atualizado às '+new Date().toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})+' ✓');}
 catch(err){toast('Não consegui atualizar agora. Confira a internet e tente de novo — os dados na tela continuam os de antes.');}
 finally{refreshing=false;btn.disabled=false;btn.textContent='⟳ Atualizar';}}
$('#refreshBtn').onclick=refreshPanel;
$('#logout').onclick=async()=>{if(token&&!C.demo)await AmoraDB.signOut(token).catch(()=>{});
 sessionStorage.removeItem('af_admin_token');sessionStorage.removeItem('af_admin_refresh');location.reload();};
$('#loginForm').onsubmit=async e=>{e.preventDefault();
 try{const r=await AmoraDB.signIn($('#email').value.trim(),$('#password').value);
  saveSession(r);await loadAll();}
 catch(err){$('#loginErr').textContent=/invalid login credentials/i.test(err.message)
  ?'E-mail ou senha não conferem. Confira e tente de novo (sem espaço no começo ou no fim).'
  :'Não foi possível entrar: '+err.message;}};
(async()=>{if(C.demo){$('#demoBar').hidden=false;$('#login').innerHTML=
 '<h1 class="page">Demonstração local do painel</h1><p class="notice warn">Sem login e sem dados reais — só para testar neste aparelho.</p><button class="btn" id="demoGo">Entrar na demonstração</button>';
 $('#demoGo').onclick=loadAll;return;}
 if(token){try{await loadAll();}catch(e){sessionStorage.removeItem('af_admin_token');sessionStorage.removeItem('af_admin_refresh');token=null;}}})();
