/* Configuração PÚBLICA (publishable/anon key já existente no repo atual).
   Nunca colocar service_role/secret aqui. Segurança real = RLS + RPC no Supabase. */
window.AMORA_CONFIG={
 supabaseUrl:'https://fdkvghcxfjqtiwwfjkjz.supabase.co',
 supabasePublishableKey:'sb_publishable_erE3C809F94OQ3GOXx1t6A_mbchiASd',
 whatsapp:'5585998022643', whatsappDisplay:'+55 85 99802-2643',
 instagram:'@amorafutcamisas',
 /* Public Key do Mercado Pago (pública, vai no navegador). Vazia = cartão
    desligado, só Pix. Access token NUNCA aqui: secret no Supabase. */
 mpPublicKey:'APP_USR-8f43c77c-46d4-4a10-998e-c0eb75aa2cf9',
 demo:new URLSearchParams(location.search).get('demo')==='1'
};
