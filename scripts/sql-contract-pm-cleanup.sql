-- =====================================================================
-- ImpressiveOps - Limpieza Under Contract PM (apartamentos, 2do miercoles)
-- Correr en el SQL editor de Supabase, UN BLOQUE A LA VEZ, en orden.
-- Solo toca trabajos service_type = 'under_contract_pm' abiertos desde hoy (10 dic 2026).
-- No borra nada: los duplicados quedan en estado 'cancelled' con cancellation_reason.
-- =====================================================================


-- ---------- BLOQUE 1: respaldo (correr primero) ----------
create table if not exists bk_jobs_contractpm_20261210 as
select * from jobs
where service_type = 'under_contract_pm' or 'under_contract_pm' = any(service_types);

select count(*) as respaldados from bk_jobs_contractpm_20261210;


-- ---------- BLOQUE 2: vista previa (no cambia nada) ----------
with j as (
  select id, job_number, property_id, status::text st, technician_id, created_at,
         (scheduled_at at time zone 'America/Los_Angeles') la
  from jobs where service_type = 'under_contract_pm' and property_id is not null
), m as (select *, date_trunc('month', la)::date mon from j),
done as (select distinct property_id, mon from m where st in ('completed','in_progress')),
open as (
  select m.*, row_number() over (partition by property_id, mon
           order by (technician_id is not null) desc, created_at desc) rn
  from m where st not in ('completed','cancelled','in_progress') and la::date >= date '2026-12-10'
), plan as (
  select o.*,
    case when d.property_id is not null or o.rn > 1 then 'cancelar' else 'conservar' end accion,
    (o.mon + ((3 - extract(dow from o.mon)::int + 7) % 7) + 7) dia_2do_mie
  from open o left join done d on d.property_id = o.property_id and d.mon = o.mon
)
select accion, count(*) trabajos,
       count(*) filter (where accion = 'conservar' and la::date <> dia_2do_mie and dia_2do_mie >= date '2026-12-10') se_mueven
from plan group by accion;
-- Esperado hoy: cancelar = 56, conservar = 80, se_mueven = 51


-- ---------- BLOQUE 3: aplicar ----------
with j as (
  select id, property_id, status::text st, technician_id, created_at,
         (scheduled_at at time zone 'America/Los_Angeles') la
  from jobs where service_type = 'under_contract_pm' and property_id is not null
), m as (select *, date_trunc('month', la)::date mon from j),
done as (select distinct property_id, mon from m where st in ('completed','in_progress')),
open as (
  select m.*, row_number() over (partition by property_id, mon
           order by (technician_id is not null) desc, created_at desc) rn
  from m where st not in ('completed','cancelled','in_progress') and la::date >= date '2026-12-10'
), plan as (
  select o.*,
    case when d.property_id is not null or o.rn > 1 then 'cancelar' else 'conservar' end accion,
    (o.mon + ((3 - extract(dow from o.mon)::int + 7) % 7) + 7) dia_2do_mie
  from open o left join done d on d.property_id = o.property_id and d.mon = o.mon
), cancelados as (
  update jobs set status = 'cancelled',
         cancellation_reason = 'Duplicado Under Contract PM (limpieza 2026-12-10)',
         updated_at = now()
  where id in (select id from plan where accion = 'cancelar')
  returning id
), movidos as (
  update jobs set scheduled_at = ((p.dia_2do_mie + p.la::time) at time zone 'America/Los_Angeles'),
         updated_at = now()
  from plan p
  where jobs.id = p.id and p.accion = 'conservar'
    and p.la::date <> p.dia_2do_mie and p.dia_2do_mie >= date '2026-12-10'
  returning jobs.id
)
select (select count(*) from cancelados) cancelados, (select count(*) from movidos) movidos;


-- ---------- BLOQUE 4: verificacion (despues de aplicar) ----------
select c.name, p.address,
  string_agg(to_char(j.scheduled_at at time zone 'America/Los_Angeles', 'Mon DD') , ', '
             order by j.scheduled_at) visitas_futuras
from jobs j
join customers c on c.id = j.customer_id
left join customer_properties p on p.id = j.property_id
where j.service_type = 'under_contract_pm' and j.status::text not in ('completed','cancelled')
  and j.scheduled_at >= now()
group by 1, 2 order by 1;


-- ---------- (Solo si hay que deshacer) ----------
-- update jobs j set status = b.status, scheduled_at = b.scheduled_at,
--        cancellation_reason = b.cancellation_reason, updated_at = now()
-- from bk_jobs_contractpm_20261210 b where b.id = j.id;
