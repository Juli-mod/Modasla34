-- =====================================================================
-- ModasLa34 · Inventario y Punto de Venta (comprobante INTERNO, sin facturación fiscal)
-- Script completo para Supabase (PostgreSQL).
-- Ejecutar en: Supabase Dashboard → SQL Editor → New query → pegar → Run.
-- Es seguro volver a ejecutarlo (usa IF NOT EXISTS / OR REPLACE donde aplica).
-- =====================================================================

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------
-- 1. TABLAS
-- ---------------------------------------------------------------------

-- Perfil/rol de cada usuario de Auth. El PRIMER usuario que se crea queda como admin.
create table if not exists public.profiles (
  id         uuid primary key references auth.users(id) on delete cascade,
  nombre     text,
  rol        text not null default 'vendedor' check (rol in ('admin', 'vendedor')),
  created_at timestamptz not null default now()
);

create table if not exists public.categories (
  id         uuid primary key default gen_random_uuid(),
  nombre     text not null,
  created_at timestamptz not null default now()
);
-- Nombre único sin importar mayúsculas (Dama = dama)
create unique index if not exists categories_nombre_uq on public.categories (lower(nombre));

create table if not exists public.products (
  id          uuid primary key default gen_random_uuid(),
  nombre      text not null,
  descripcion text,
  category_id uuid references public.categories(id) on delete restrict,
  precio_base numeric(12,2) not null check (precio_base >= 0),
  activo      boolean not null default true,
  created_at  timestamptz not null default now()
);

create table if not exists public.variants (
  id            uuid primary key default gen_random_uuid(),
  product_id    uuid not null references public.products(id) on delete cascade,
  talla         text not null,
  color         text not null,
  codigo_barras text not null unique,
  stock         integer not null default 0 check (stock >= 0),
  stock_minimo  integer not null default 3 check (stock_minimo >= 0),
  precio        numeric(12,2) check (precio is null or precio >= 0), -- opcional: si es null se usa products.precio_base
  activo        boolean not null default true,
  created_at    timestamptz not null default now()
);

create sequence if not exists public.comprobante_seq start 1;

create table if not exists public.sales (
  id                 uuid primary key default gen_random_uuid(),
  numero_comprobante text not null unique,                 -- INT-0001, INT-0002, ...
  fecha              timestamptz not null default now(),
  total              numeric(12,2) not null default 0 check (total >= 0),
  metodo_pago        text not null default 'efectivo',
  usuario_id         uuid references public.profiles(id) on delete set null
);

create table if not exists public.sale_items (
  id              uuid primary key default gen_random_uuid(),
  sale_id         uuid not null references public.sales(id) on delete cascade,
  variant_id      uuid not null references public.variants(id) on delete restrict,
  descripcion     text not null,        -- "Blusa Manga Corta - M / Blanco" (copia: el comprobante no cambia si luego editan el producto)
  cantidad        integer not null check (cantidad > 0),
  precio_unitario numeric(12,2) not null check (precio_unitario >= 0),
  subtotal        numeric(12,2) not null check (subtotal >= 0)
);

create table if not exists public.stock_movements (
  id               uuid primary key default gen_random_uuid(),
  variant_id       uuid not null references public.variants(id) on delete cascade,
  tipo             text not null check (tipo in ('entrada', 'salida', 'ajuste')),
  cantidad         integer not null check (cantidad >= 0),  -- magnitud del cambio (siempre positiva)
  stock_anterior   integer not null,
  stock_resultante integer not null,
  motivo           text,
  fecha            timestamptz not null default now(),
  usuario_id       uuid references public.profiles(id) on delete set null,
  sale_id          uuid references public.sales(id) on delete set null
);

-- ---------------------------------------------------------------------
-- 2. ÍNDICES
-- ---------------------------------------------------------------------
create index if not exists products_category_idx      on public.products (category_id);
create index if not exists products_nombre_idx        on public.products (lower(nombre));
create index if not exists variants_product_idx       on public.variants (product_id);
create index if not exists variants_stock_bajo_idx    on public.variants (stock) where activo;
create index if not exists sales_fecha_idx            on public.sales (fecha desc);
create index if not exists sale_items_sale_idx        on public.sale_items (sale_id);
create index if not exists sale_items_variant_idx     on public.sale_items (variant_id);
create index if not exists stock_mov_variant_fecha_idx on public.stock_movements (variant_id, fecha desc);
create index if not exists stock_mov_fecha_idx        on public.stock_movements (fecha desc);

-- ---------------------------------------------------------------------
-- 3. FUNCIONES AUXILIARES DE ROL (usadas por las políticas RLS)
-- ---------------------------------------------------------------------
create or replace function public.rol_actual()
returns text language sql stable security definer set search_path = public as $$
  select rol from public.profiles where id = auth.uid()
$$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.rol_actual() = 'admin', false)
$$;

create or replace function public.is_staff()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.rol_actual() in ('admin', 'vendedor'), false)
$$;

-- Al crear un usuario en Auth se crea su perfil. El primero es admin; los demás, vendedor.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, nombre, rol)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'nombre', split_part(new.email, '@', 1)),
    case when exists (select 1 from public.profiles) then 'vendedor' else 'admin' end
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------
-- 4. FUNCIONES DE NEGOCIO (RPC) — todo el movimiento de stock pasa por aquí
-- ---------------------------------------------------------------------

-- Registra una venta de forma ATÓMICA: valida stock, descuenta, numera y guarda movimientos.
-- p_items = [{"variant_id": "...", "cantidad": 2}, ...]   Devuelve el id de la venta.
create or replace function public.registrar_venta(p_items jsonb, p_metodo_pago text default 'efectivo')
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_sale_id uuid;
  v_numero  text;
  v_item    jsonb;
  v_var     record;
  v_cant    integer;
  v_precio  numeric(12,2);
  v_total   numeric(12,2) := 0;
begin
  if auth.uid() is null or not public.is_staff() then
    raise exception 'No tienes permiso para registrar ventas';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'El carrito está vacío';
  end if;

  v_numero := 'INT-' || lpad(nextval('public.comprobante_seq')::text, 4, '0');

  insert into public.sales (numero_comprobante, total, metodo_pago, usuario_id)
  values (v_numero, 0, coalesce(nullif(trim(p_metodo_pago), ''), 'efectivo'), auth.uid())
  returning id into v_sale_id;

  for v_item in select * from jsonb_array_elements(p_items) loop
    v_cant := (v_item->>'cantidad')::integer;
    if v_cant is null or v_cant <= 0 then
      raise exception 'Cantidad inválida';
    end if;

    -- FOR UPDATE bloquea la fila: evita vender dos veces la última unidad desde dos cajas
    select v.id, v.talla, v.color, v.stock, v.precio, v.activo as var_activo,
           p.nombre, p.precio_base, p.activo as prod_activo
      into v_var
      from public.variants v
      join public.products p on p.id = v.product_id
     where v.id = (v_item->>'variant_id')::uuid
       for update of v;

    if not found then
      raise exception 'Producto no encontrado';
    end if;
    if not v_var.var_activo or not v_var.prod_activo then
      raise exception '"% - % / %" está inactivo', v_var.nombre, v_var.talla, v_var.color;
    end if;
    if v_var.stock < v_cant then
      raise exception 'Stock insuficiente para "% - % / %" (disponible: %)',
        v_var.nombre, v_var.talla, v_var.color, v_var.stock;
    end if;

    v_precio := coalesce(v_var.precio, v_var.precio_base);

    update public.variants set stock = stock - v_cant where id = v_var.id;

    insert into public.sale_items (sale_id, variant_id, descripcion, cantidad, precio_unitario, subtotal)
    values (v_sale_id, v_var.id,
            v_var.nombre || ' - ' || v_var.talla || ' / ' || v_var.color,
            v_cant, v_precio, v_precio * v_cant);

    insert into public.stock_movements
      (variant_id, tipo, cantidad, stock_anterior, stock_resultante, motivo, usuario_id, sale_id)
    values
      (v_var.id, 'salida', v_cant, v_var.stock, v_var.stock - v_cant, 'Venta ' || v_numero, auth.uid(), v_sale_id);

    v_total := v_total + v_precio * v_cant;
  end loop;

  update public.sales set total = v_total where id = v_sale_id;
  return v_sale_id;
end;
$$;

-- Entrada / salida / ajuste de stock (solo admin).
--   entrada: suma p_cantidad     salida: resta p_cantidad
--   ajuste : p_cantidad es el NUEVO stock real (conteo físico)
create or replace function public.ajustar_stock(
  p_variant_id uuid, p_tipo text, p_cantidad integer, p_motivo text default null
) returns integer
language plpgsql security definer set search_path = public as $$
declare
  v_stock integer;
  v_nuevo integer;
begin
  if not public.is_admin() then
    raise exception 'Solo el administrador puede modificar el inventario';
  end if;
  if p_tipo not in ('entrada', 'salida', 'ajuste') then
    raise exception 'Tipo de movimiento inválido';
  end if;
  if p_cantidad is null or p_cantidad < 0 or (p_tipo <> 'ajuste' and p_cantidad = 0) then
    raise exception 'La cantidad debe ser mayor a cero';
  end if;

  select stock into v_stock from public.variants where id = p_variant_id for update;
  if not found then
    raise exception 'Variante no encontrada';
  end if;

  v_nuevo := case p_tipo
    when 'entrada' then v_stock + p_cantidad
    when 'salida'  then v_stock - p_cantidad
    else p_cantidad
  end;
  if v_nuevo < 0 then
    raise exception 'La salida supera el stock disponible (%)', v_stock;
  end if;

  update public.variants set stock = v_nuevo where id = p_variant_id;

  insert into public.stock_movements
    (variant_id, tipo, cantidad, stock_anterior, stock_resultante, motivo, usuario_id)
  values
    (p_variant_id, p_tipo, abs(v_nuevo - v_stock), v_stock, v_nuevo, nullif(trim(p_motivo), ''), auth.uid());

  return v_nuevo;
end;
$$;

revoke all on function public.registrar_venta(jsonb, text)          from public, anon;
revoke all on function public.ajustar_stock(uuid, text, integer, text) from public, anon;
grant execute on function public.registrar_venta(jsonb, text)          to authenticated;
grant execute on function public.ajustar_stock(uuid, text, integer, text) to authenticated;

-- ---------------------------------------------------------------------
-- 5. REPORTES (respetan RLS: solo usuarios autenticados con perfil)
--    Los días se calculan en hora de Colombia.
-- ---------------------------------------------------------------------
create or replace function public.reporte_ventas_por_dia(p_desde date, p_hasta date)
returns table (dia date, num_ventas bigint, total numeric)
language sql stable set search_path = public as $$
  select (s.fecha at time zone 'America/Bogota')::date as dia,
         count(*)                                      as num_ventas,
         coalesce(sum(s.total), 0)                     as total
    from public.sales s
   where (s.fecha at time zone 'America/Bogota')::date between p_desde and p_hasta
   group by 1
   order by 1 desc
$$;

create or replace function public.reporte_mas_vendidos(p_desde date, p_hasta date, p_limite integer default 10)
returns table (variant_id uuid, descripcion text, codigo_barras text, unidades bigint, total numeric)
language sql stable set search_path = public as $$
  select si.variant_id,
         max(si.descripcion)       as descripcion,
         max(v.codigo_barras)      as codigo_barras,
         sum(si.cantidad)::bigint  as unidades,
         sum(si.subtotal)          as total
    from public.sale_items si
    join public.sales s    on s.id = si.sale_id
    join public.variants v on v.id = si.variant_id
   where (s.fecha at time zone 'America/Bogota')::date between p_desde and p_hasta
   group by si.variant_id
   order by unidades desc, total desc
   limit greatest(p_limite, 1)
$$;

create or replace view public.v_stock_bajo with (security_invoker = true) as
select v.id as variant_id, p.nombre as producto, c.nombre as categoria,
       v.talla, v.color, v.codigo_barras, v.stock, v.stock_minimo
  from public.variants v
  join public.products p on p.id = v.product_id
  left join public.categories c on c.id = p.category_id
 where v.activo and p.activo and v.stock <= v.stock_minimo
 order by v.stock asc, p.nombre;

grant execute on function public.reporte_ventas_por_dia(date, date)          to authenticated;
grant execute on function public.reporte_mas_vendidos(date, date, integer)   to authenticated;
grant select on public.v_stock_bajo to authenticated;

-- ---------------------------------------------------------------------
-- 6. ROW LEVEL SECURITY
--    admin    → todo
--    vendedor → solo lee catálogo/ventas y vende (vía registrar_venta)
--    Las ventas y movimientos NO se insertan directo: solo por las funciones RPC.
-- ---------------------------------------------------------------------
alter table public.profiles        enable row level security;
alter table public.categories      enable row level security;
alter table public.products        enable row level security;
alter table public.variants        enable row level security;
alter table public.sales           enable row level security;
alter table public.sale_items      enable row level security;
alter table public.stock_movements enable row level security;

-- profiles
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_staff());
drop policy if exists profiles_update_admin on public.profiles;
create policy profiles_update_admin on public.profiles for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- categories / products / variants: lectura para el personal, escritura solo admin
drop policy if exists categories_select on public.categories;
create policy categories_select on public.categories for select to authenticated using (public.is_staff());
drop policy if exists categories_write on public.categories;
create policy categories_write on public.categories for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists products_select on public.products;
create policy products_select on public.products for select to authenticated using (public.is_staff());
drop policy if exists products_write on public.products;
create policy products_write on public.products for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists variants_select on public.variants;
create policy variants_select on public.variants for select to authenticated using (public.is_staff());
drop policy if exists variants_write on public.variants;
create policy variants_write on public.variants for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- ventas, ítems y movimientos: solo lectura directa
drop policy if exists sales_select on public.sales;
create policy sales_select on public.sales for select to authenticated using (public.is_staff());
drop policy if exists sale_items_select on public.sale_items;
create policy sale_items_select on public.sale_items for select to authenticated using (public.is_staff());
drop policy if exists stock_movements_select on public.stock_movements;
create policy stock_movements_select on public.stock_movements for select to authenticated using (public.is_staff());

-- Permisos de tabla (RLS decide el resto)
revoke all on all tables in schema public from anon;
grant select, insert, update, delete on public.categories, public.products, public.variants to authenticated;
grant select on public.profiles, public.sales, public.sale_items, public.stock_movements to authenticated;
grant update on public.profiles to authenticated;

-- ---------------------------------------------------------------------
-- 7. DATOS SEMILLA
-- ---------------------------------------------------------------------
insert into public.categories (nombre) values ('Dama'), ('Caballero')
on conflict do nothing;

-- Producto de ejemplo con variantes (solo se crea si no existe)
with nuevo as (
  insert into public.products (nombre, descripcion, category_id, precio_base)
  select 'Blusa Manga Corta', 'Blusa de algodón, corte regular.', c.id, 45000
    from public.categories c
   where lower(c.nombre) = 'dama'
     and not exists (select 1 from public.products where nombre = 'Blusa Manga Corta')
  returning id
)
insert into public.variants (product_id, talla, color, codigo_barras, stock, stock_minimo, precio)
select n.id, v.talla, v.color, v.codigo, v.stock, 3, v.precio
  from nuevo n,
       (values ('S', 'Blanco', 'MLA34000001', 10, null::numeric),
               ('M', 'Blanco', 'MLA34000002', 12, null::numeric),
               ('M', 'Negro',  'MLA34000003',  8, null::numeric),
               ('L', 'Negro',  'MLA34000004',  5, 48000::numeric)) as v(talla, color, codigo, stock, precio)
on conflict (codigo_barras) do nothing;

-- Movimiento inicial de stock para las variantes semilla
insert into public.stock_movements (variant_id, tipo, cantidad, stock_anterior, stock_resultante, motivo)
select v.id, 'entrada', v.stock, 0, v.stock, 'Stock inicial (datos semilla)'
  from public.variants v
 where v.codigo_barras like 'MLA34%'
   and not exists (select 1 from public.stock_movements m where m.variant_id = v.id);
