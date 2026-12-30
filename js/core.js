/* Amora Fut — regras puras (loja, painel e testes Node). Sem segredos. */
(function(g){'use strict';
const SIZES=['P','M','G','GG','2XL','3XL','4XL'];
/* Legado: estoque gravado como "3G" é lido como 3XL (soma se os dois existirem);
   ao salvar, grava só a grade nova. Pedido antigo com 3G continua exibindo. */
function normalizeStock(stock){const out={};for(const s of SIZES)out[s]=Math.max(0,parseInt((stock||{})[s])||0);
 out['3XL']+=Math.max(0,parseInt((stock||{})['3G'])||0);return out;}
const stockOf=(p,size)=>normalizeStock(p&&p.stock)[size==='3G'?'3XL':size]||0;
const RETAIL_SUGGESTION={'Torcedor':95,'Jogador':115,'Retrô':140};
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
function parsePrice(v){if(v===null||v===undefined||v==='')return null;if(typeof v==='number')return isFinite(v)?Math.round(v*100)/100:null;
 let s=String(v).trim().replace(/R\$\s*/i,'').replace(/\s/g,'');
 if(/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(s))s=s.replace(/\./g,'').replace(',','.');
 else s=s.replace(',','.');
 const n=Number(s);return isFinite(n)?Math.round(n*100)/100:null;}
const money=v=>'R$ '+Number(v||0).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2});
function validatePhoneBR(v){const d=String(v||'').replace(/\D/g,'').replace(/^55(?=\d{10,11}$)/,'');
 if(!/^[1-9][0-9]9\d{8}$/.test(d))return{ok:false,error:'Informe um celular brasileiro válido com DDD (ex.: 85 99999-9999).'};
 return{ok:true,digits:'55'+d,display:'('+d.slice(0,2)+') '+d.slice(2,7)+'-'+d.slice(7)};}
/* Plus Size: 3XL/4XL custam mais no MESMO produto (acréscimo em R$ por
   camisa, varejo e atacado separados). Padrão automático definido pelo
   Markim: vazio/NULL = +R$ 15 no varejo e +R$ 10 no atacado. Valor
   preenchido no painel manda; 0 = sem acréscimo (opt-out).
   Atacado sem valor definido continua "consulte no WhatsApp": acréscimo
   sozinho nunca inventa preço de atacado. */
const PLUS_SIZES=['3XL','4XL'];
const PLUS_DEFAULT_RETAIL_EXTRA=15,PLUS_DEFAULT_WHOLESALE_EXTRA=10;
const isPlusSize=size=>PLUS_SIZES.includes(size==='3G'?'3XL':size);
function plusExtraOf(p,kind){const v=parsePrice(p&&(kind==='atacado'
 ?p.plus_wholesale_extra:p.plus_retail_extra));
 if(v===null)return kind==='atacado'?PLUS_DEFAULT_WHOLESALE_EXTRA:PLUS_DEFAULT_RETAIL_EXTRA;
 return v>0?Math.round(v*100)/100:0;}
const hasPlusExtra=p=>plusExtraOf(p,'varejo')>0||plusExtraOf(p,'atacado')>0;
/* Preço final por tamanho. kind: 'varejo'|'atacado'. Atacado sem valor
   definido devolve null (consulte no WhatsApp), mesmo com acréscimo. */
function unitPrice(p,size,kind){const base=parsePrice(p&&(kind==='atacado'
  ?p.wholesale_price:p.retail_price));
 if(base===null||!(base>0))return null;
 return Math.round((base+(isPlusSize(size)?plusExtraOf(p,kind):0))*100)/100;}
function validateProduct(p){const e=[];const r=parsePrice(p.retail_price),w=parsePrice(p.wholesale_price);
 const pr=parsePrice(p.plus_retail_extra),pw=parsePrice(p.plus_wholesale_extra);
 if(!String(p.club||'').trim())e.push('Informe o clube.');if(!(r>0))e.push('Informe o preço de varejo.');
 if(w!==null&&!(w>0))e.push('Atacado deve ser maior que zero ou ficar vazio.');
 if(w!==null&&r!==null&&w>r)e.push('Atacado maior que o varejo: confira, parece erro.');
 if(pr!==null&&pr<0)e.push('Acréscimo 3XL/4XL do varejo não pode ser negativo.');
 if(pw!==null&&pw<0)e.push('Acréscimo 3XL/4XL do atacado não pode ser negativo.');
 if(w!==null&&r!==null&&w+plusExtraOf(p,'atacado')>r+plusExtraOf(p,'varejo'))
  e.push('No 3XL/4XL o atacado ficaria maior que o varejo: confira os acréscimos.');
 return e;}
/* items: {product_id,sku,title,club,type,size,qty,retail_price,wholesale_price,
   plus_retail_extra,plus_wholesale_extra,image_url} */
function priceCart(items){const qty=items.reduce((a,i)=>a+i.qty,0);const wholesale=qty>=6;
 const missing=[];let retailTotal=0,total=0,savings=0;
 const lines=items.map(i=>{const retail=unitPrice(i,i.size,'varejo')||0;
  const wUnit=unitPrice(i,i.size,'atacado');
  retailTotal+=retail*i.qty;let unit=retail,applied='varejo';
  if(wholesale){if(wUnit!==null&&wUnit<=retail){unit=wUnit;applied='atacado';}
   else if(!missing.find(m=>m.product_id===i.product_id))missing.push({product_id:i.product_id,sku:i.sku,title:i.title});}
  total+=unit*i.qty;savings+=(retail-unit)*i.qty;
  return{...i,unit_price:unit,retail_unit_price:retail,
   plus_extra:isPlusSize(i.size)?plusExtraOf(i,applied):0,
   line_total:Math.round(unit*i.qty*100)/100,applied};});
 const blocked=wholesale&&missing.length>0;
 return{qty,type:wholesale?'atacado':'varejo',lines,missing,blocked,
  retail_total:Math.round(retailTotal*100)/100,
  total:blocked?null:Math.round(total*100)/100,
  reference_total:Math.round(retailTotal*100)/100,
  savings:blocked?0:Math.round(savings*100)/100,
  missing_for_wholesale:Math.max(0,6-qty),
  status:blocked?'aguardando_confirmacao_valor':'aguardando_pagamento'};}
/* Rótulo do preço aplicado num item de pedido. Itens vindos do banco
   (order_items) não guardam applied: deriva do tipo do pedido; sem tipo,
   da quantidade total (6+ = atacado). Nunca assume varejo num atacado. */
function appliedLabel(order,line){
 if(line&&(line.applied==='atacado'||line.applied==='varejo'))return line.applied;
 const type=typeof order==='string'?order:(order&&order.type);
 if(type==='atacado'||type==='varejo')return type;
 const items=(order&&(order.items||order.lines))||[];
 const qty=items.reduce((a,l)=>a+(Number(l.qty)||1),0);
 return qty>=6?'atacado':'varejo';}
/* Frete: rótulo honesto do total conforme o pedido tem frete cotado ou não. */
function shippingOf(order){const p=order&&order.shipping_price;
 return p!=null&&Number(p)>=0&&order.shipping_service
  ?{price:Number(p),service:String(order.shipping_service),cep:order.shipping_cep||''}:null;}
function totalLabel(order){return shippingOf(order)?'Total (com frete)':'Total sem frete';}
/* Desconto em R$ (valor fixo, nunca porcentagem), definido só pelo painel.
   Base = manual_total ?? total (itens + frete quando houver). Total final
   = max(0, base - desconto). Sem desconto, tudo igual a antes. */
const round2=v=>Math.round(v*100)/100;
function discountOf(order){const d=Number(order&&order.discount_amount);
 return isFinite(d)&&d>0?round2(d):0;}
function orderBase(order){if(!order)return null;
 const b=order.manual_total!==null&&order.manual_total!==undefined?order.manual_total:order.total;
 return b===null||b===undefined?null:round2(Number(b)||0);}
function orderTotal(order){const b=orderBase(order);
 return b===null?null:Math.max(0,round2(b-discountOf(order)));}
function effectiveDiscount(order){const b=orderBase(order);
 return b===null?discountOf(order):Math.min(discountOf(order),b);}
function paymentLabel(order){if(!order||!order.payment_method)return null;
 if(order.payment_method==='cartao_mercado_pago'){
  const n=Number(order.payment_installments)||1;
  const st={approved:'aprovado',in_process:'em análise',pending:'pendente',rejected:'recusado'}[order.mp_payment_status]||order.mp_payment_status||'';
  return 'Cartão de crédito (Mercado Pago) · '+n+'x'+(st?' · '+st:'');}
 return order.payment_method;}
function crc16(str){let crc=0xFFFF;for(let i=0;i<str.length;i++){crc^=str.charCodeAt(i)<<8;
 for(let j=0;j<8;j++)crc=(crc&0x8000)?((crc<<1)^0x1021):(crc<<1);crc&=0xFFFF;}
 return crc.toString(16).toUpperCase().padStart(4,'0');}
const emv=(id,v)=>id+String(v.length).padStart(2,'0')+v;
function pixPayload({key,name,city,amount,txid}){if(!key||!name||!city||!(amount>0))return null;
 const clean=(s,n)=>norm(s).toUpperCase().replace(/[^A-Z0-9 ]/g,'').trim().slice(0,n);
 const gui=emv('00','br.gov.bcb.pix')+emv('01',String(key).trim());
 let p=emv('00','01')+emv('26',gui)+emv('52','0000')+emv('53','986')
  +emv('54',Number(amount).toFixed(2))+emv('58','BR')
  +emv('59',clean(name,25))+emv('60',clean(city,15))
  +emv('62',emv('05',String(txid||'***').replace(/[^A-Za-z0-9]/g,'').slice(0,25)||'***'))+'6304';
 return p+crc16(p);}
function validatePixPayload(p){if(!p||p.length<30)return false;return crc16(p.slice(0,-4))===p.slice(-4);}
function idempotencyKey(items,phone,nonce){let ph=String(phone).replace(/\D/g,'');if(ph.length===11)ph='55'+ph;
 const s=items.map(i=>[i.product_id,i.size,i.qty].join(':')).sort().join('|')+'#'+ph;
 let h=5381;for(let i=0;i<s.length;i++)h=((h<<5)+h+s.charCodeAt(i))>>>0;return 'af-'+h.toString(36)+'-'+s.length+(nonce?'-'+nonce:'');}
function dashboard(orders){const seen=new Set();let revenue=0,count=0,pending=0;
 for(const o of orders){if(seen.has(o.id))continue;seen.add(o.id);
  if(['pagamento_confirmado','em_preparacao','enviado','entregue'].includes(o.status)){
   const v=orderTotal(o);
   if(v!==null){revenue+=v;count++;}}
  else if(o.status!=='cancelado')pending++;}
 return{revenue:Math.round(revenue*100)/100,confirmed_orders:count,pending_orders:pending};}
function nextSku(products){let max=0;for(const p of products){const m=/^AF-(\d+)$/.exec(p.sku||'');if(m)max=Math.max(max,+m[1]);}
 return 'AF-'+String(max+1).padStart(4,'0');}
/* ---- Etiquetas: código item+tamanho, Code 128 local, entradas de estoque ---- */
const labelCode=(sku,size)=>String(sku||'').trim().toUpperCase()+'-'+String(size==='3G'?'3XL':size||'').trim().toUpperCase();
/* Só adições positivas por tamanho (legado 3G conta como 3XL nos dois lados). */
function stockAdditions(prevStock,newStock){const a=normalizeStock(prevStock),b=normalizeStock(newStock);
 return SIZES.filter(s=>b[s]>a[s]).map(s=>({size:s,qty:b[s]-a[s]}));}
/* Code 128 conjunto B (ASCII 32..126): larguras barra/espaço de cada valor 0..106.
   Tabela padrão ISO/IEC 15417; último valor (106) é o stop, com barra final. */
const CODE128_PATTERNS=('212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 '+
'221312 231212 112232 122132 122231 113222 123122 123221 223211 221132 221231 213212 223112 312131 '+
'311222 321122 321221 312212 322112 322211 212123 212321 232121 111323 131123 131321 112313 132113 '+
'132311 211313 231113 231311 112133 112331 132131 113123 113321 133121 313121 211331 231131 213113 '+
'213311 213131 311123 311321 331121 312113 312311 332111 314111 221411 431111 111224 111422 121124 '+
'121421 141122 141221 112214 112412 122114 122411 142112 142211 241211 221114 413111 241112 134111 '+
'111242 121142 121241 114212 124112 124211 411212 421112 421211 212141 214121 412121 111143 111341 '+
'131141 114113 114311 411113 411311 113141 114131 311141 411131 211412 211214 211232 2331112').split(' ');
/* Valores: start B (104), dados, checksum mod 103, stop (106). */
function code128Values(text){const s=String(text||'');const vals=[104];
 for(const ch of s){const c=ch.charCodeAt(0);if(c<32||c>126)throw new Error('Código com caractere fora do Code 128 B: '+ch);
  vals.push(c-32);}
 let sum=104;for(let i=1;i<vals.length;i++)sum+=vals[i]*i;
 vals.push(sum%103);vals.push(106);return vals;}
/* Módulos 1=barra,0=espaço (sem zonas de silêncio; quem desenha acrescenta). */
function code128Modules(text){let bits='';
 for(const v of code128Values(text)){const p=CODE128_PATTERNS[v];
  for(let i=0;i<p.length;i++)bits+=(i%2?'0':'1').repeat(+p[i]);}
 return bits;}
/* Todas as etiquetas do estoque: agrupa por produto (publicado ou rascunho —
   etiqueta é pra peça física) só tamanhos com estoque > 0; zerado fica fora.
   Quantidade = estoque real por tamanho, legado 3G lido como 3XL. */
function stockLabelGroups(products){const out=[];
 for(const p of products||[]){const st=normalizeStock(p&&p.stock);
  const sizes=SIZES.filter(s=>st[s]>0).map(s=>({size:s,qty:st[s]}));
  const total=sizes.reduce((a,x)=>a+x.qty,0);if(!total)continue;
  out.push({product_id:p.id,sku:p.sku,club:p.club||p.team||'',title:p.title||p.name||'',
   season:p.season||'',type:p.type||p.version||'',published:!!p.published,sizes,total});}
 return out;}
/* Estimativa de etiquetas por folha A4 (margem 8mm, vão 3mm, como no CSS). */
function labelsPerA4Sheet(wMm,hMm){const w=Math.max(1,Number(wMm)||50),h=Math.max(1,Number(hMm)||30);
 const cols=Math.max(1,Math.floor((194+3)/(w+3))),rows=Math.max(1,Math.floor((281+3)/(h+3)));
 return cols*rows;}
/* Expande linhas {qty,...} em uma etiqueta por peça. */
function expandLabels(lines){const out=[];
 for(const l of lines||[])for(let i=0;i<(parseInt(l.qty)||0);i++)out.push({...l,qty:1});
 return out;}
/* Fonte do nome na etiqueta: maior tamanho (mm) que cabe em ate 2 linhas
   na largura util, sem cortar. Largura media de caractere em negrito ~0,60em. */
function labelTitleFontMm(text,wMm){const t=String(text||'').trim();const usable=Math.max(18,(Number(wMm)||50)-6);
 if(!t)return 3.6;for(let f=3.6;f>=1.9;f-=0.1){const perLine=Math.max(4,Math.floor(usable/(0.60*f)));
  if(Math.ceil(t.length/perLine)<=2)return Math.round(f*10)/10;}return 1.9;}
const normLabelCode=s=>String(s||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
/* Conferência da separação: casa o código lido com item do pedido (SKU+tamanho),
   respeitando a quantidade; checked = {indiceDoItem: qtdConferida}. */
function checkScan(items,code,checked){const alvo=normLabelCode(code);
 if(!alvo)return{ok:false,reason:'vazio'};
 const list=items||[];let achou=false;
 for(let i=0;i<list.length;i++){const l=list[i];
  if(!l.sku||normLabelCode(labelCode(l.sku,l.size))!==alvo)continue;
  achou=true;
  if(((checked||{})[i]||0)<(l.qty||1))return{ok:true,index:i,item:l,
   done:((checked||{})[i]||0)+1>=(l.qty||1)};}
 return{ok:false,reason:achou?'ja-conferido':'fora-do-pedido'};}
/* ---- Entrega / etiqueta SuperFrete ---- */
const UFS=['AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO'];
const digitsOnly=v=>String(v||'').replace(/\D/g,'');
function validateCPF(v){const d=digitsOnly(v);
 if(d.length!==11||/^(\d)\1{10}$/.test(d))return{ok:false,error:'Informe um CPF válido com 11 dígitos.'};
 for(const t of[9,10]){let s=0;for(let i=0;i<t;i++)s+=Number(d[i])*(t+1-i);
  if(((s*10)%11)%10!==Number(d[t]))return{ok:false,error:'CPF não confere — confira os números digitados.'};}
 return{ok:true,digits:d,display:d.slice(0,3)+'.'+d.slice(3,6)+'.'+d.slice(6,9)+'-'+d.slice(9)};}
function validateCNPJ(v){const d=digitsOnly(v);
 if(d.length!==14||/^(\d)\1{13}$/.test(d))return{ok:false,error:'CNPJ inválido.'};
 for(const t of[12,13]){let s=0;for(let i=0;i<t;i++)s+=Number(d[i])*(((t-1-i)%8)+2);
  const r=s%11;if((r<2?0:11-r)!==Number(d[t]))return{ok:false,error:'CNPJ não confere.'};}
 return{ok:true,digits:d,display:d.slice(0,2)+'.'+d.slice(2,5)+'.'+d.slice(5,8)+'/'+d.slice(8,12)+'-'+d.slice(12)};}
const formatDocument=v=>{const d=digitsOnly(v);
 return d.length===11?validateCPF(d).display||d:d.length===14?validateCNPJ(d).display||d:d;};
/* Máscara progressiva enquanto digita (CPF ou CEP). */
function maskCPF(v){const d=digitsOnly(v).slice(0,11);
 return d.replace(/(\d{3})(\d)/,'$1.$2').replace(/(\d{3})(\d)/,'$1.$2').replace(/(\d{3})(\d{1,2})$/,'$1-$2');}
function maskCEP(v){const d=digitsOnly(v).slice(0,8);
 return d.length>5?d.slice(0,5)+'-'+d.slice(5):d;}
const fullNameOk=n=>String(n||'').trim().split(/\s+/).filter(x=>x.length>=2).length>=2;
/* Valida dados de entrega do checkout. Retorna {ok,error,payload} com
   payload pronto p/ create_order (só dígitos em CPF/CEP, UF maiúscula). */
function validateDelivery(d){d=d||{};
 const name=String(d.name||'').trim().replace(/\s+/g,' ');
 if(!fullNameOk(name))return{ok:false,error:'Informe o nome completo de quem vai receber (nome e sobrenome).'};
 const cpf=validateCPF(d.document);if(!cpf.ok)return{ok:false,error:cpf.error};
 const cep=digitsOnly(d.cep);
 if(cep.length!==8)return{ok:false,error:'Informe o CEP de entrega com 8 dígitos.'};
 const street=String(d.street||'').trim(),number=String(d.number||'').trim(),
  complement=String(d.complement||'').trim(),district=String(d.district||'').trim(),
  city=String(d.city||'').trim(),state=String(d.state||'').trim().toUpperCase();
 if(street.length<3)return{ok:false,error:'Informe a rua/avenida de entrega.'};
 if(!number)return{ok:false,error:'Informe o número do endereço (se não tiver, escreva S/N).'};
 if(district.length<2)return{ok:false,error:'Informe o bairro de entrega.'};
 if(city.length<2)return{ok:false,error:'Informe a cidade de entrega.'};
 if(!UFS.includes(state))return{ok:false,error:'Escolha o estado (UF) de entrega.'};
 return{ok:true,payload:{name:name.slice(0,50),document:cpf.digits,cep,
  street:street.slice(0,50),number:number.slice(0,10),
  complement:complement.slice(0,20),district:district.slice(0,50),
  city:city.slice(0,50),state}};}
/* Serviço SuperFrete pelo nome cotado (reserva se o id não veio gravado). */
function superfreteServiceId(service){const s=norm(service);
 if(s.includes('sedex'))return 2;if(s.includes('mini'))return 17;
 if(s.includes('jadlog'))return 3;if(s.includes('loggi'))return 31;
 if(s.includes('j&t')||s.includes('jt'))return 33;if(s.includes('pac'))return 1;
 return null;}
const SF_STATUS={pending:'Etiqueta criada · aguardando pagamento na SuperFrete',
 released:'Etiqueta paga · aguardando postagem',posted:'Postado',
 delivered:'Entregue',cancelled:'Etiqueta cancelada'};
const superfreteStatusLabel=s=>SF_STATUS[s]||(s?String(s):'');
/* Hero da entrada (outdoor 1 grande + 2 pequenas): ids escolhidos no
   painel mandam na posição (Hero 1/2/3); espaço vazio ou inválido
   (rascunho, esgotada ou sem foto) completa com o automático de sempre:
   destaques primeiro, depois o resto do catálogo. Sem ids salvos, o
   comportamento é exatamente o automático. */
const heroEligible=p=>!!p&&p.published!==false&&p.sold_out!==true&&!!p.image_url
 &&SIZES.some(sz=>stockOf(p,sz)>0);
function normalizeHeroIds(ids){const out=[null,null,null];
 if(Array.isArray(ids))for(let i=0;i<3;i++){const v=ids[i];
  out[i]=(v===null||v===undefined||v==='')?null:String(v);}
 return out;}
function heroSlots(products,ids){const list=Array.isArray(products)?products:[];
 const chosen=normalizeHeroIds(ids),used=new Set(),slots=[null,null,null];
 chosen.forEach((id,i)=>{if(!id||used.has(id))return;
  const p=list.find(x=>String(x.id)===id);
  if(heroEligible(p)){slots[i]={product:p,auto:false,chosenId:id};used.add(id);}});
 const auto=list.filter(p=>heroEligible(p)&&!used.has(String(p.id)))
  .sort((a,b)=>(b.featured?1:0)-(a.featured?1:0)
   ||String(a.club||'').localeCompare(String(b.club||''),'pt-BR')
   ||String(a.title||'').localeCompare(String(b.title||''),'pt-BR'));
 for(let i=0;i<3;i++){if(slots[i])continue;const p=auto.shift();
  slots[i]={product:p||null,auto:true,chosenId:chosen[i]};}
 return slots;}
const heroProducts=(products,ids)=>heroSlots(products,ids).map(s=>s.product).filter(Boolean);
const api={PLUS_SIZES,PLUS_DEFAULT_RETAIL_EXTRA,PLUS_DEFAULT_WHOLESALE_EXTRA,isPlusSize,plusExtraOf,hasPlusExtra,unitPrice,heroEligible,normalizeHeroIds,heroSlots,heroProducts,UFS,digitsOnly,validateCPF,validateCNPJ,formatDocument,maskCPF,maskCEP,fullNameOk,validateDelivery,superfreteServiceId,superfreteStatusLabel,SIZES,normalizeStock,stockOf,RETAIL_SUGGESTION,norm,parsePrice,money,validatePhoneBR,validateProduct,priceCart,appliedLabel,shippingOf,totalLabel,discountOf,orderBase,orderTotal,effectiveDiscount,paymentLabel,pixPayload,validatePixPayload,crc16,idempotencyKey,dashboard,nextSku,labelCode,stockAdditions,CODE128_PATTERNS,code128Values,code128Modules,expandLabels,stockLabelGroups,labelsPerA4Sheet,labelTitleFontMm,normLabelCode,checkScan};
if(typeof module!=='undefined'&&module.exports)module.exports=api;g.AmoraCore=api;})(typeof window!=='undefined'?window:globalThis);
