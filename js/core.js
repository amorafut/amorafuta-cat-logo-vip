/* Amora Fut — regras puras (loja, painel e testes Node). Sem segredos. */
(function(g){'use strict';
const SIZES=['P','M','G','GG','2XL','3XL'];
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
function validateProduct(p){const e=[];const r=parsePrice(p.retail_price),w=parsePrice(p.wholesale_price);
 if(!String(p.club||'').trim())e.push('Informe o clube.');if(!(r>0))e.push('Informe o preço de varejo.');
 if(w!==null&&!(w>0))e.push('Atacado deve ser maior que zero ou ficar vazio.');
 if(w!==null&&r!==null&&w>r)e.push('Atacado maior que o varejo: confira, parece erro.');
 return e;}
/* items: {product_id,sku,title,club,type,size,qty,retail_price,wholesale_price,image_url} */
function priceCart(items){const qty=items.reduce((a,i)=>a+i.qty,0);const wholesale=qty>=6;
 const missing=[];let retailTotal=0,total=0,savings=0;
 const lines=items.map(i=>{const retail=parsePrice(i.retail_price)||0;const w=parsePrice(i.wholesale_price);
  retailTotal+=retail*i.qty;let unit=retail,applied='varejo';
  if(wholesale){if(w!==null&&w>0&&w<=retail){unit=w;applied='atacado';}
   else if(!missing.find(m=>m.product_id===i.product_id))missing.push({product_id:i.product_id,sku:i.sku,title:i.title});}
  total+=unit*i.qty;savings+=(retail-unit)*i.qty;
  return{...i,unit_price:unit,line_total:Math.round(unit*i.qty*100)/100,applied};});
 const blocked=wholesale&&missing.length>0;
 return{qty,type:wholesale?'atacado':'varejo',lines,missing,blocked,
  retail_total:Math.round(retailTotal*100)/100,
  total:blocked?null:Math.round(total*100)/100,
  reference_total:Math.round(retailTotal*100)/100,
  savings:blocked?0:Math.round(savings*100)/100,
  missing_for_wholesale:Math.max(0,6-qty),
  status:blocked?'aguardando_confirmacao_valor':'aguardando_pagamento'};}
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
function idempotencyKey(items,phone){let ph=String(phone).replace(/\D/g,'');if(ph.length===11)ph='55'+ph;
 const s=items.map(i=>[i.product_id,i.size,i.qty].join(':')).sort().join('|')+'#'+ph;
 let h=5381;for(let i=0;i<s.length;i++)h=((h<<5)+h+s.charCodeAt(i))>>>0;return 'af-'+h.toString(36)+'-'+s.length;}
function dashboard(orders){const seen=new Set();let revenue=0,count=0,pending=0;
 for(const o of orders){if(seen.has(o.id))continue;seen.add(o.id);
  if(o.status==='pagamento_confirmado'||o.status==='enviado'||o.status==='entregue'){
   const v=o.manual_total!==null&&o.manual_total!==undefined?Number(o.manual_total):Number(o.total||0);
   if(v>0){revenue+=v;count++;}}
  else if(o.status!=='cancelado')pending++;}
 return{revenue:Math.round(revenue*100)/100,confirmed_orders:count,pending_orders:pending};}
function nextSku(products){let max=0;for(const p of products){const m=/^AF-(\d+)$/.exec(p.sku||'');if(m)max=Math.max(max,+m[1]);}
 return 'AF-'+String(max+1).padStart(4,'0');}
const api={SIZES,normalizeStock,stockOf,RETAIL_SUGGESTION,norm,parsePrice,money,validatePhoneBR,validateProduct,priceCart,pixPayload,validatePixPayload,crc16,idempotencyKey,dashboard,nextSku};
if(typeof module!=='undefined'&&module.exports)module.exports=api;g.AmoraCore=api;})(typeof window!=='undefined'?window:globalThis);
