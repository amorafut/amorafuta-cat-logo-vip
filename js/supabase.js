/* Cliente mínimo Supabase via REST/Auth (sem CDN: página leve, funciona offline p/ demo).
   Leitura pública só da view public_products; pedido só via RPC create_order;
   escrita admin exige JWT do dono + RLS. */
(function(g){'use strict';const C=g.AMORA_CONFIG;
 const H=extra=>Object.assign({apikey:C.supabasePublishableKey,'Content-Type':'application/json'},extra||{});
 let refreshFn=null;
 async function req(path,opts,retried){const r=await fetch(C.supabaseUrl+path,opts);
  const t=await r.text();let d=null;try{d=t?JSON.parse(t):null}catch(e){d=t}
  if(!r.ok){const msg=(d&&(d.erro||d.message||d.msg||d.error_description))||('Erro '+r.status);
   /* sessao vencida: renova uma vez e repete, sem perder o que foi digitado */
   if(!retried&&refreshFn&&opts&&opts.headers&&opts.headers.Authorization&&
      (r.status===401||/jwt expired/i.test(msg))){
    const novo=await refreshFn().catch(()=>null);
    if(novo)return req(path,Object.assign({},opts,
     {headers:Object.assign({},opts.headers,{Authorization:'Bearer '+novo})}),true);}
   throw new Error(/jwt expired/i.test(msg)?'Sua sessão venceu. Toque em Sair e entre de novo — o que você digitou continua na tela.':msg);}
  return d;}
 const authH=tok=>H({Authorization:'Bearer '+tok});
 g.AmoraDB={
  setRefresh(fn){refreshFn=fn;},
  async refreshSession(refreshToken){return req('/auth/v1/token?grant_type=refresh_token',
   {method:'POST',headers:H(),body:JSON.stringify({refresh_token:refreshToken})},true);},
  async publicProducts(){return req('/rest/v1/public_products?select=*&order=featured.desc,club.asc',{headers:H()});},
  async publicSettings(){const r=await req('/rest/v1/public_store_settings?select=*',{headers:H()});return r&&r[0]||null;},
  async createOrder(payload){return req('/rest/v1/rpc/create_order',{method:'POST',headers:H(),body:JSON.stringify({payload})});},
  async trackOrder(code,contact){return req('/rest/v1/rpc/track_order',{method:'POST',headers:H(),body:JSON.stringify({p_code:code,p_contact:contact})});},
  async quoteFreight(cep,quantidade,valor){return req('/functions/v1/frete',
   {method:'POST',headers:H({Authorization:'Bearer '+C.supabasePublishableKey}),
    body:JSON.stringify({cep_destino:cep,quantidade,valor_declarado:valor||0})});},
  async payCard(orderCode,email,card){return req('/functions/v1/pagamento',
   {method:'POST',headers:H({Authorization:'Bearer '+C.supabasePublishableKey}),
    body:JSON.stringify({order_code:orderCode,email,card})});},
  async trackOrdersByEmail(email){return req('/rest/v1/rpc/track_orders_by_email',{method:'POST',headers:H(),body:JSON.stringify({p_email:email})});},
  async signIn(email,password){return req('/auth/v1/token?grant_type=password',{method:'POST',headers:H(),body:JSON.stringify({email,password})});},
  async signOut(tok){return req('/auth/v1/logout',{method:'POST',headers:authH(tok)});},
  async adminList(tok,table,q){return req('/rest/v1/'+table+'?select=*'+(q||''),{headers:authH(tok)});},
  async adminUpsert(tok,table,row){return req('/rest/v1/'+table,{method:'POST',headers:Object.assign(authH(tok),{Prefer:'resolution=merge-duplicates,return=representation'}),body:JSON.stringify(row)});},
  async adminPatch(tok,table,filter,row){return req('/rest/v1/'+table+'?'+filter,{method:'PATCH',headers:Object.assign(authH(tok),{Prefer:'return=representation'}),body:JSON.stringify(row)});},
  async adminDelete(tok,table,filter){return req('/rest/v1/'+table+'?'+filter,{method:'DELETE',headers:authH(tok)});},
  async uploadPhoto(tok,file,path,retried){const r=await fetch(C.supabaseUrl+'/storage/v1/object/amora-product-images/'+path,
   {method:'POST',headers:{apikey:C.supabasePublishableKey,Authorization:'Bearer '+tok,
    'Content-Type':file.type||'image/jpeg','x-upsert':'true'},body:file});
   if(!r.ok){const t=await r.text();let m='Erro '+r.status;try{m=JSON.parse(t).message||m}catch(e){}
    if(!retried&&refreshFn&&(r.status===401||/jwt|exp.*claim|timestamp/i.test(m))){
     const novo=await refreshFn().catch(()=>null);
     if(novo)return this.uploadPhoto(novo,file,path,true);}
    throw new Error(/jwt|exp.*claim|timestamp/i.test(m)
     ?'Sua sessão venceu. Toque em Sair, entre de novo e escolha a foto outra vez.':m);}
   return C.supabaseUrl+'/storage/v1/object/public/amora-product-images/'+path;},
  async rpc(tok,name,args){return req('/rest/v1/rpc/'+name,{method:'POST',headers:authH(tok),body:JSON.stringify(args||{})});},
  /* Etiqueta SuperFrete: só painel logado; a função valida o admin. */
  async shippingLabel(tok,orderId,action){return req('/functions/v1/etiqueta',
   {method:'POST',headers:authH(tok),
    body:JSON.stringify({order_id:orderId,action:action||'gerar'})});}
 };})(window);
