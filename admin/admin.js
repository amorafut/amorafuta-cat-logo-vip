/* Área da loja — login real Supabase Auth; ?demo=1 = demonstração local identificada.
   Escrita real protegida por RLS (só dono). Pix nunca inteiro no dashboard.
   Tabela real: amora_products. Atacado definido = wholesale_defined_price
   (começa NULL); o wholesale_price legado é calculado pelo painel antigo e
   NUNCA é lido nem gravado aqui como atacado definido. */
'use strict';const C=window.AMORA_CONFIG,K=window.AmoraCore,$=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let token=sessionStorage.getItem('af_admin_token')||null,products=[],orders=[],settings=null,tab='dash',dirty=false;
function toast(m){const t=$('#toast');t.textContent=m;t.style.display='block';setTimeout(()=>t.style.display='none',2600);}
const firstImage=imgs=>{const x=Array.isArray(imgs)?imgs[0]:null;
 return typeof x==='string'?x:(x&&(x.url||x.src||x.image_url||x.href)||'');};
const newProductId=()=>'af-'+(crypto.randomUUID?crypto.randomUUID()
 :Date.now().toString(36)+Math.random().toString(36).slice(2,10));
const maskPix=k=>!k?'não cadastrada':(k.length<=6?'•••':k.slice(0,3)+'•••'+k.slice(-3));
async function loadAll(){
 if(C.demo){products=JSON.parse(localStorage.getItem('af_demo_products')||'null');
  if(!products){const d=await(await fetch('../data/catalogo-demo.json')).json();products=d.products;}
  orders=JSON.parse(localStorage.getItem('af_demo_orders')||'[]');
  settings=JSON.parse(localStorage.getItem('af_demo_settings')||'null')||{pix_key:'',pix_name:'',pix_city:'',whatsapp:C.whatsapp};}
 else{const [rows,ords]=await Promise.all([
   AmoraDB.adminList(token,'amora_products','&order=sku.asc'),
   AmoraDB.adminList(token,'orders','&order=created_at.desc&limit=200')]);
  orders=ords;
  products=rows.map(r=>({...r,club:r.club||r.team||'',title:r.title||r.name||'',
   type:r.type||r.version||'Torcedor',
   wholesale_price:r.wholesale_defined_price??null,
   image_url:r.image_url||firstImage(r.images)}));
  const s=await AmoraDB.adminList(token,'store_settings','&limit=1');settings=s[0]||{id:1};}
 $('#login').hidden=true;$('#panel').hidden=false;$('#tabs').hidden=false;$('#logout').hidden=false;render();}
function saveDemo(){if(!C.demo)return;localStorage.setItem('af_demo_products',JSON.stringify(products));
 localStorage.setItem('af_demo_orders',JSON.stringify(orders));
 localStorage.setItem('af_demo_settings',JSON.stringify(settings));}
function render(){({dash:renderDash,products:renderProducts,orders:renderOrders,pix:renderPix,settings:renderSettings}[tab])();}
function renderDash(){const d=K.dashboard(orders);
 $('#tabOut').innerHTML=`<h1>Dashboard</h1>
 <div class="prices"><span>Vendas confirmadas: ${K.money(d.revenue)}</span>
 <span>Pedidos confirmados: ${d.confirmed_orders}</span><span>Pendentes: ${d.pending_orders}</span>
 <span>Produtos: ${products.length} (${products.filter(p=>p.published).length} publicados)</span></div>
 <p class="notice">Contagem honesta: só pagamento confirmado/enviado/entregue, sem dupla contagem; pedido aguardando confirmação de valor não entra até o total final ser salvo e o pagamento confirmado.<br>
 Pix cadastrada: <strong>${esc(maskPix(settings&&settings.pix_key))}</strong> (chave inteira só na aba Pix).</p>`;}
function renderProducts(){$('#tabOut').innerHTML=`<h1>Produtos</h1>
 <p><button class="btn" id="newP">+ Novo produto (SKU ${K.nextSku(products)})</button></p>
 <div class="field"><input id="pSearch" type="search" placeholder="Buscar por clube, título ou SKU" aria-label="Buscar produto"></div>
 <div id="pList"></div><div id="pForm"></div>`;
 const list=()=>{const q=K.norm($('#pSearch').value);
  $('#pList').innerHTML=products.filter(p=>!q||K.norm([p.club,p.title,p.sku].join(' ')).includes(q))
  .map(p=>`<div class="line">${p.image_url?`<img src="${esc(p.image_url)}" alt="">`:'<div class="ph">👕</div>'}
   <div style="flex:1"><strong>${esc(p.title)}</strong><div class="mut">${esc(p.sku)} · ${esc(p.club)} · ${esc(p.type)} · ${p.published?'publicado':'rascunho'}</div>
   Varejo ${K.money(p.retail_price)} · Atacado ${p.wholesale_price!=null?K.money(p.wholesale_price):'não definido'}</div>
   <button class="iconbtn" data-edit="${esc(p.id)}">Editar</button>
   <button class="iconbtn" data-dup="${esc(p.id)}">Duplicar</button></div>`).join('')||'<p class="notice">Nenhum produto.</p>';
  $('#pList').querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>editProduct(products.find(p=>p.id===b.dataset.edit)));
  $('#pList').querySelectorAll('[data-dup]').forEach(b=>b.onclick=()=>{const p=products.find(x=>x.id===b.dataset.dup);
   editProduct({...p,id:'',sku:K.nextSku(products),title:p.title+' (cópia)',published:false});});};
 $('#pSearch').oninput=list;list();
 $('#newP').onclick=()=>editProduct({id:'',sku:K.nextSku(products),club:'',title:'',season:'',supplier:'',
  category:'Clubes',type:'Torcedor',retail_price:95,wholesale_price:null,featured:false,published:false,
  image_url:'',description:'',stock:{P:0,M:0,G:0,GG:0,'3G':0}});}
function editProduct(p){dirty=false;const st=p.stock||{};
 $('#pForm').innerHTML=`<h2>${p.id?'Editar':'Novo'} — ${esc(p.sku)}</h2><form id="pf">
 <div class="field"><label>Foto da camisa</label>
 <input type="file" id="photoFile" accept="image/*">
 <p class="mut" id="photoMsg">Toque para escolher a foto do celular (1080×1350). Ela sobe sozinha.</p>
 <label>Endereço da foto (preenche sozinho ao enviar) <input name="image_url" value="${esc(p.image_url||'')}"></label>
 <div id="prev">${p.image_url?`<img class="zoom" src="${esc(p.image_url)}" alt="Prévia">`:''}</div></div>
 ${[['club','Clube',p.club],['title','Título',p.title],['season','Temporada',p.season||''],
   ['supplier','Fornecedor',p.supplier||''],['category','Categoria',p.category||'Clubes']]
   .map(([n,l,v])=>`<div class="field"><label>${l} <input name="${n}" value="${esc(v)}"></label></div>`).join('')}
 <div class="field"><label>Tipo <select name="type" id="ptype">
 ${['Torcedor','Jogador','Retrô','Kit treino','Kit infantil'].map(t=>`<option ${p.type===t?'selected':''}>${t}</option>`).join('')}</select></label></div>
 <div class="field"><label>Varejo (R$) <input name="retail_price" inputmode="decimal" value="${p.retail_price??''}"></label>
 <span class="mut">Sugestão: Torcedor 95 · Jogador 115 · Retrô 140. Aceita vírgula (ex.: 95,00).</span></div>
 <div class="field"><label>Atacado por peça (R$, vazio = consulte no WhatsApp) <input name="wholesale_price" inputmode="decimal" value="${p.wholesale_price??''}"></label></div>
 <fieldset><legend>Estoque por tamanho</legend>${K.SIZES.map(s=>
  `<label>${s} <input name="stock_${s}" type="number" min="0" step="1" value="${st[s]||0}" style="width:80px"></label>`).join(' ')}</fieldset>
 <div class="field"><label>Descrição <textarea name="description" rows="3">${esc(p.description||'')}</textarea></label></div>
 <label><input type="checkbox" name="featured" ${p.featured?'checked':''}> Destaque</label>
 <label><input type="checkbox" name="published" ${p.published?'checked':''}> Publicado (desmarcar = rascunho/despublicar)</label>
 <p class="err" id="pfErr"></p>
 <button class="btn" type="submit">Salvar produto</button>
 ${p.id?'<p><button class="btn ghost" type="button" id="delP">Excluir produto</button></p>':''}</form>`;
 $('#pForm').scrollIntoView({behavior:'smooth'});
 const form=$('#pf');form.oninput=()=>dirty=true;
 form.image_url.oninput=e=>{$('#prev').innerHTML=e.target.value?`<img class="zoom" src="${esc(e.target.value)}" alt="Prévia">`:'';};
 const pf=$('#photoFile');if(pf)pf.onchange=async()=>{const file=pf.files&&pf.files[0];if(!file)return;
  const msg=$('#photoMsg');msg.textContent='Enviando foto…';
  try{if(C.demo)throw new Error('Envio de foto só no painel real, fora da demonstração.');
   const ext=(file.name.split('.').pop()||'jpg').toLowerCase().replace(/[^a-z0-9]/g,'')||'jpg';
   const path=(p.sku||'produto').toLowerCase()+'-'+Date.now()+'.'+ext;
   const url=await AmoraDB.uploadPhoto(token,file,path);
   form.image_url.value=url;dirty=true;
   $('#prev').innerHTML=`<img class="zoom" src="${esc(url)}" alt="Prévia">`;
   msg.textContent='Foto enviada ✓ Agora é só salvar o produto.';
  }catch(err){msg.textContent='Não consegui enviar: '+err.message;}};
 $('#ptype').onchange=e=>{const sug=K.RETAIL_SUGGESTION[e.target.value];
  if(sug&&confirm('Usar varejo sugerido de '+K.money(sug)+' para '+e.target.value+'?'))form.retail_price.value=sug;};
 const del=$('#delP');if(del)del.onclick=async()=>{if(!confirm('Excluir '+p.title+'? Essa ação não tem volta.'))return;
  if(C.demo){products=products.filter(x=>x.id!==p.id);saveDemo();}
  else await AmoraDB.adminDelete(token,'amora_products','id=eq.'+encodeURIComponent(p.id));
  dirty=false;toast('Produto excluído.');await loadAll();};
 form.onsubmit=async e=>{e.preventDefault();const f=new FormData(form);
  const row={sku:p.sku,club:f.get('club').trim(),title:f.get('title').trim()||f.get('club').trim(),
   season:f.get('season').trim(),supplier:f.get('supplier').trim(),category:f.get('category').trim(),
   type:f.get('type'),retail_price:K.parsePrice(f.get('retail_price')),
   wholesale_price:K.parsePrice(f.get('wholesale_price')),image_url:f.get('image_url').trim(),
   description:f.get('description').trim(),featured:!!f.get('featured'),published:!!f.get('published'),
   stock:Object.fromEntries(K.SIZES.map(s=>[s,Math.max(0,parseInt(f.get('stock_'+s))||0)]))};
  const errs=K.validateProduct(row);if(errs.length)return $('#pfErr').textContent=errs.join(' ');
  try{if(C.demo){if(p.id)Object.assign(products.find(x=>x.id===p.id),row);
    else products.push({...row,id:'demo-'+Date.now()});saveDemo();}
   else{const dbRow={sku:row.sku,club:row.club,title:row.title,season:row.season,
     supplier:row.supplier,category:row.category,type:row.type,
     retail_price:row.retail_price,wholesale_defined_price:row.wholesale_price,
     image_url:row.image_url,images:row.image_url?[row.image_url]:[],
     description:row.description,featured:row.featured,published:row.published,stock:row.stock,
     name:row.title,team:row.club,version:row.type,price:row.retail_price,
     updated_at:new Date().toISOString()};
    dbRow.id=p.id||newProductId(); /* id TEXT único; banco também tem default af-<uuid> */
    await AmoraDB.adminUpsert(token,'amora_products',dbRow);}
   dirty=false;toast('Produto salvo ✓ A vitrine reflete ao recarregar.');await loadAll();}
  catch(err){$('#pfErr').textContent=err.message;}};}
function statusLabel(s){return{aguardando_pagamento:'Aguardando pagamento',
 aguardando_confirmacao_valor:'Aguardando confirmação do valor',pagamento_confirmado:'Pagamento confirmado',
 enviado:'Enviado / pronto',entregue:'Entregue',cancelado:'Cancelado'}[s]||s;}
function renderOrders(){$('#tabOut').innerHTML=`<h1>Pedidos / vendas</h1>
 <p><button class="btn ghost" id="csv">Exportar CSV (protegido pelo login)</button>
 <button class="btn ghost" id="manual">+ Venda manual</button></p><div id="oList">
 ${orders.map(o=>`<div class="line"><div style="flex:1"><strong>${esc(o.code)}</strong>
 <div class="mut">${esc(o.customer_name||'')} · ${esc(o.type)} · ${esc(statusLabel(o.status))} · ${new Date(o.created_at).toLocaleString('pt-BR')}</div>
 Total sem frete: <strong>${o.total!=null||o.manual_total!=null?K.money(o.manual_total??o.total):'a confirmar (ref. varejo '+K.money(o.reference_total||0)+')'}</strong>
 ${(o.items||o.lines||[]).map(l=>`<div class="mut">${l.image_url?`<img src="${esc(l.image_url)}" alt="" style="width:28px;height:36px;object-fit:cover;vertical-align:middle"> `:''}${esc(l.title)} · ${esc(l.type||'')} · tam. ${esc(l.size)} · ${l.qty} × ${K.money(l.unit_price)}</div>`).join('')}
 </div><div>
 ${o.phone?`<a class="iconbtn" target="_blank" rel="noopener" href="https://wa.me/${esc(String(o.phone).replace(/\D/g,''))}">WhatsApp cliente</a>`:''}
 <button class="iconbtn" data-act="${esc(o.id)}">Gerenciar</button></div></div>`).join('')||'<p class="notice">Nenhum pedido ainda.</p>'}</div>
 <div id="oForm"></div>`;
 $('#oList').querySelectorAll('[data-act]').forEach(b=>b.onclick=()=>manageOrder(orders.find(o=>String(o.id)===b.dataset.act)));
 $('#csv').onclick=()=>{const rows=[['codigo','data','cliente','telefone','email','tipo','status','total_sem_frete'],
  ...orders.map(o=>[o.code,o.created_at,o.customer_name||'',o.phone||'',o.email||'',o.type,o.status,o.manual_total??o.total??''])];
  const csv=rows.map(r=>r.map(c=>'"'+String(c).replace(/"/g,'""').replace(/^([=+\-@])/,"'$1")+'"').join(';')).join('\n');
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv'}));
  a.download='amora-fut-pedidos.csv';a.click();};
 $('#manual').onclick=()=>{$('#oForm').innerHTML=`<h2>Venda manual</h2><form id="mf">
  <div class="field"><label>Cliente <input name="name" required></label></div>
  <div class="field"><label>Telefone <input name="phone" inputmode="tel"></label></div>
  <div class="field"><label>Valor total sem frete (R$) <input name="total" inputmode="decimal" required></label></div>
  <div class="field"><label>Data <input name="date" type="date" max="${new Date().toISOString().slice(0,10)}" required></label></div>
  <div class="field"><label>Descrição <input name="desc" placeholder="Ex.: Fortaleza Torcedor M"></label></div>
  <p class="err" id="mfErr"></p><button class="btn">Registrar venda manual (pagamento confirmado)</button></form>`;
  $('#mf').onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target);
   const total=K.parsePrice(f.get('total'));if(!(total>0))return $('#mfErr').textContent='Informe o valor.';
   if(f.get('date')>new Date().toISOString().slice(0,10))return $('#mfErr').textContent='Data futura não é permitida.';
   const row={code:'MANUAL-'+Date.now().toString(36).toUpperCase(),customer_name:f.get('name'),
    phone:f.get('phone'),email:'',type:'manual',status:'pagamento_confirmado',total,
    created_at:new Date(f.get('date')+'T12:00:00').toISOString(),
    items:[{title:f.get('desc')||'Venda manual',type:'',size:'-',qty:1,unit_price:total,line_total:total}]};
   if(C.demo){orders.unshift({id:'demo-'+Date.now(),...row});saveDemo();render();}
   else{try{await AmoraDB.rpc(token,'create_manual_sale',{payload:row});await loadAll();}
    catch(err){$('#mfErr').textContent=err.message;}}};};}
function manageOrder(o){$('#oForm').innerHTML=`<h2>${esc(o.code)} — ${esc(statusLabel(o.status))}</h2>
 ${o.status==='aguardando_confirmacao_valor'?`<form id="mt"><div class="notice warn">
 Atacado sem valor definido: salve o <strong>total final combinado no WhatsApp (sem frete)</strong> para liberar Pix e confirmação.
 <div class="field"><label>Total final (R$) <input name="manual_total" inputmode="decimal" required></label></div>
 <div class="field"><label>Detalhe do combinado (opcional) <input name="manual_note"></label></div>
 <button class="btn">Salvar total final</button></div></form>`:''}
 <div class="field"><label>Status <select id="oStatus">
 ${['aguardando_pagamento','pagamento_confirmado','enviado','entregue','cancelado']
  .map(s=>`<option value="${s}" ${o.status===s?'selected':''}>${statusLabel(s)}</option>`).join('')}</select></label></div>
 <p class="mut">Confirmar pagamento baixa o estoque uma única vez (transação no servidor em produção).</p>
 <p class="err" id="oErr"></p>
 <button class="btn" id="oSave">Salvar status</button>
 <p><button class="btn ghost" onclick="window.print()">Imprimir pedido</button></p>`;
 const mt=$('#mt');if(mt)mt.onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target);
  const v=K.parsePrice(f.get('manual_total'));if(!(v>0))return $('#oErr').textContent='Informe o total final.';
  if(C.demo){o.manual_total=v;o.manual_note=f.get('manual_note');o.status='aguardando_pagamento';saveDemo();render();}
  else{try{await AmoraDB.rpc(token,'set_manual_total',{p_order_id:o.id,p_total:v,p_note:f.get('manual_note')});await loadAll();}
   catch(err){$('#oErr').textContent=err.message;}}};
 $('#oSave').onclick=async()=>{const s=$('#oStatus').value;
  if(o.status==='aguardando_confirmacao_valor'&&s!=='cancelado')
   return $('#oErr').textContent='Salve primeiro o total final combinado.';
  if(C.demo){if(s==='pagamento_confirmado'&&!o.stock_deducted){o.stock_deducted=true;
    for(const l of(o.items||o.lines||[])){const p=products.find(x=>x.id===l.product_id);
     if(p&&p.stock)p.stock[l.size]=Math.max(0,(p.stock[l.size]||0)-l.qty);}}
   o.status=s;saveDemo();render();}
  else{try{await AmoraDB.rpc(token,'set_order_status',{p_order_id:o.id,p_status:s});await loadAll();}
   catch(err){$('#oErr').textContent=err.message;}}};}
function renderPix(){const s=settings||{};
 $('#tabOut').innerHTML=`<h1>Pix da loja</h1>
 <p class="mut">A chave cadastrada aqui é a que aparece no checkout. Troque quando precisar; limpar desativa o Pix na tela. Teste sempre identificado como teste.</p>
 <form id="pixForm">
 <div class="field"><label>Chave Pix <input name="pix_key" value="${esc(s.pix_key||'')}" placeholder="Vazio = Pix a cadastrar"></label></div>
 <div class="field"><label>Favorecido (como no banco) <input name="pix_name" value="${esc(s.pix_name||'')}"></label></div>
 <div class="field"><label>Cidade <input name="pix_city" value="${esc(s.pix_city||'')}"></label></div>
 <p class="err" id="pixErr"></p><div id="pixPrev" class="notice"></div>
 <button class="btn" type="submit">Salvar Pix</button>
 <p><button class="btn ghost" type="button" id="pixClear">Limpar Pix (desativar)</button></p></form>`;
 const prev=()=>{const f=new FormData($('#pixForm'));
  const payload=K.pixPayload({key:f.get('pix_key'),name:f.get('pix_name'),city:f.get('pix_city'),amount:0.01,txid:'TESTE'});
  $('#pixPrev').innerHTML=payload?`<strong>Prévia de TESTE (R$ 0,01 — não é cobrança real):</strong><br><code style="word-break:break-all">${esc(payload)}</code><br>Payload válido: ${K.validatePixPayload(payload)?'sim ✓':'não'}`
   :'Preencha chave, favorecido e cidade para ver a prévia de teste.';};
 $('#pixForm').oninput=prev;prev();
 const save=async row=>{if(C.demo){settings={...settings,...row};saveDemo();}
  else await AmoraDB.adminUpsert(token,'store_settings',{id:1,...row});
  toast('Pix salvo ✓ O checkout passa a usar estes dados.');await loadAll();};
 $('#pixForm').onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target);
  const row={pix_key:f.get('pix_key').trim(),pix_name:f.get('pix_name').trim(),pix_city:f.get('pix_city').trim()};
  if(row.pix_key&&(!row.pix_name||!row.pix_city))return $('#pixErr').textContent='Com chave, informe favorecido e cidade.';
  try{await save(row);}catch(err){$('#pixErr').textContent=err.message;}};
 $('#pixClear').onclick=async()=>{if(confirm('Limpar a chave Pix? O checkout volta a mostrar “a cadastrar”.'))
  await save({pix_key:'',pix_name:'',pix_city:''});};}
function renderSettings(){const s=settings||{};
 $('#tabOut').innerHTML=`<h1>Ajustes da loja</h1><form id="setForm">
 <div class="field"><label>WhatsApp da loja (com DDI+DDD) <input name="whatsapp" value="${esc(s.whatsapp||C.whatsapp)}"></label></div>
 <div class="field"><label>Instagram <input name="instagram" value="${esc(s.instagram||C.instagram)}"></label></div>
 <button class="btn">Salvar ajustes</button></form>
 <p class="notice">Preços de varejo/atacado e estoque ficam em Produtos. Pix fica na aba Pix.</p>`;
 $('#setForm').onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target);
  const row={whatsapp:f.get('whatsapp').replace(/\D/g,''),instagram:f.get('instagram').trim()};
  if(C.demo){settings={...settings,...row};saveDemo();toast('Ajustes salvos (demonstração).');}
  else{await AmoraDB.adminUpsert(token,'store_settings',{id:1,...row});toast('Ajustes salvos ✓');await loadAll();}};}
$('#tabs').querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{
 if(dirty&&!confirm('Há alterações não salvas. Sair mesmo assim?'))return;dirty=false;tab=b.dataset.tab;render();});
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();}});
$('#logout').onclick=async()=>{if(token&&!C.demo)await AmoraDB.signOut(token).catch(()=>{});
 sessionStorage.removeItem('af_admin_token');location.reload();};
$('#loginForm').onsubmit=async e=>{e.preventDefault();
 try{const r=await AmoraDB.signIn($('#email').value.trim(),$('#password').value);
  token=r.access_token;sessionStorage.setItem('af_admin_token',token);await loadAll();}
 catch(err){$('#loginErr').textContent='Não foi possível entrar: '+err.message;}};
(async()=>{if(C.demo){$('#demoBar').hidden=false;$('#login').innerHTML=
 '<h1>Demonstração local do painel</h1><p class="notice warn">Sem login e sem dados reais — só para testar neste aparelho.</p><button class="btn" id="demoGo">Entrar na demonstração</button>';
 $('#demoGo').onclick=loadAll;return;}
 if(token){try{await loadAll();}catch(e){sessionStorage.removeItem('af_admin_token');token=null;}}})();
