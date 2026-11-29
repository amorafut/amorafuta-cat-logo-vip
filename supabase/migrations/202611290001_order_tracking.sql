-- Amora Fut | Acompanhamento de pedidos por e-mail
-- Projeto: fdkvghcxfjqtiwwfjkjz (amora-fut-teste)
-- Migration aditiva: preserva produtos, estoque e reservas já existentes.

alter table public.amora_bf_orders
  add column if not exists customer_email text,
  add column if not exists tracking_code text,
  add column if not exists tracking_url text,
  add column if not exists customer_status text not null default 'recebido';

alter table public.amora_bf_reservations
  add column if not exists item_name text,
  add column if not exists item_team text,
  add column if not exists item_version text,
  add column if not exists item_image text;

create index if not exists amora_bf_orders_email_created_idx
  on public.amora_bf_orders (lower(customer_email), created_at desc);

-- Novo checkout: reutiliza a reserva/baixa de estoque já validada e registra e-mail
-- e fotografia dos itens no momento da compra, sem depender do catálogo futuro.
create or replace function public.amora_bf_reserve_order_with_email(
  p_items jsonb,
  p_shipping_method text,
  p_shipping_amount numeric,
  p_customer_name text,
  p_customer_phone text,
  p_customer_email text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_result jsonb;
  v_order_id uuid;
begin
  if p_customer_email is null or length(trim(p_customer_email)) < 5
     or position('@' in p_customer_email) < 2 then
    raise exception 'Informe um e-mail válido para acompanhar o pedido.';
  end if;

  v_result := public.amora_bf_reserve_order(
    p_items, p_shipping_method, p_shipping_amount, p_customer_name, p_customer_phone
  );
  v_order_id := (v_result->>'order_id')::uuid;

  update public.amora_bf_orders
  set customer_name = nullif(trim(p_customer_name),''),
      customer_phone = nullif(trim(p_customer_phone),''),
      customer_email = lower(trim(p_customer_email)),
      customer_status = 'recebido',
      updated_at = now()
  where id = v_order_id;

  update public.amora_bf_reservations r
  set item_name = p.name,
      item_team = p.team,
      item_version = p.version,
      item_image = p.images->>0
  from public.amora_products p
  where r.order_id = v_order_id and p.id = r.product_id;

  return v_result || jsonb_build_object('customer_email', lower(trim(p_customer_email)));
end;
$$;

revoke all on function public.amora_bf_reserve_order_with_email(jsonb,text,numeric,text,text,text) from public;
grant execute on function public.amora_bf_reserve_order_with_email(jsonb,text,numeric,text,text,text) to anon, authenticated;

-- Consulta pública por e-mail. Atenção: o acesso depende do sigilo do endereço informado.
-- Para dados sensíveis, a etapa seguinte recomendada é confirmação por código enviado ao e-mail.
create or replace function public.amora_bf_orders_by_email(p_email text)
returns jsonb
language sql
security definer
set search_path = public
as $$
  select coalesce(jsonb_agg(
    jsonb_build_object(
      'id', o.id,
      'created_at', o.created_at,
      'status', case
        when o.status = 'cancelled' then 'cancelado'
        when o.status = 'expired' then 'expirado'
        when o.status = 'reserved' then 'aguardando_confirmacao'
        when o.status = 'confirmed' then coalesce(o.customer_status,'recebido')
        else coalesce(o.customer_status,'recebido')
      end,
      'shipping_method', o.shipping_method,
      'shipping_amount', o.shipping_amount,
      'products_subtotal', o.products_subtotal,
      'order_total', o.order_total,
      'tracking_code', o.tracking_code,
      'tracking_url', o.tracking_url,
      'items', (
        select coalesce(jsonb_agg(jsonb_build_object(
          'name', coalesce(r.item_name,p.name,r.product_id),
          'team', coalesce(r.item_team,p.team,''),
          'version', coalesce(r.item_version,p.version,''),
          'size', r.size,
          'quantity', r.quantity,
          'unit_price', r.unit_price,
          'image', coalesce(r.item_image,p.images->>0,'')
        ) order by r.created_at), '[]'::jsonb)
        from public.amora_bf_reservations r
        left join public.amora_products p on p.id = r.product_id
        where r.order_id = o.id
      )
    ) order by o.created_at desc
  ), '[]'::jsonb)
  from public.amora_bf_orders o
  where lower(o.customer_email) = lower(trim(p_email))
    and length(trim(coalesce(p_email,''))) >= 5
    and position('@' in p_email) > 1;
$$;

revoke all on function public.amora_bf_orders_by_email(text) from public;
grant execute on function public.amora_bf_orders_by_email(text) to anon, authenticated;

-- Atualização administrativa do status e rastreio.
create or replace function public.amora_bf_admin_update_tracking(
  p_order_id uuid,
  p_status text,
  p_tracking_code text default null,
  p_tracking_url text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or not exists (
    select 1 from public.amora_admin_users where user_id = auth.uid()
  ) then
    raise exception 'Acesso administrativo necessário.';
  end if;
  if p_status not in ('recebido','aguardando_pagamento','pago','em_preparacao','enviado','concluido','cancelado') then
    raise exception 'Status inválido.';
  end if;
  update public.amora_bf_orders
  set customer_status = p_status,
      tracking_code = nullif(trim(p_tracking_code),''),
      tracking_url = nullif(trim(p_tracking_url),''),
      updated_at = now()
  where id = p_order_id;
  if not found then raise exception 'Pedido não encontrado.'; end if;
  return jsonb_build_object('order_id',p_order_id,'status',p_status);
end;
$$;
revoke all on function public.amora_bf_admin_update_tracking(uuid,text,text,text) from public, anon;
grant execute on function public.amora_bf_admin_update_tracking(uuid,text,text,text) to authenticated;
