-- Require an explicit approval path and enforce clinic-sensitive fields in the
-- database, not only in the website. All checks run in rolled-back tests.

-- The old name promised automatic pay-at-clinic confirmation. Keep the
-- appointment pending until a verified payment or nurse/admin action approves.
alter type public.approval_mode
  rename value 'pay_at_clinic_auto_confirmed' to 'payment_or_nurse';

create or replace function public.guard_appointment_changes()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_auth_role text := coalesce(auth.role(), '');
  v_timezone text;
  v_cancel_hours integer;
begin
  if tg_op = 'INSERT' then
    -- No appointment is approved merely by being created. Confirmation happens
    -- only through the verified payment webhook or nurse/admin action.
    if NEW.status = 'confirmed' then
      NEW.status := 'needs_review';
    end if;
    return NEW;
  end if;

  if v_auth_role = 'service_role'
     or public.current_role() in ('nurse', 'doctor', 'admin') then
    return NEW;
  end if;

  if OLD.nurse_note is distinct from NEW.nurse_note then
    raise exception 'Only clinic staff can change clinic notes.';
  end if;

  if OLD.status is distinct from NEW.status then
    if not (
      OLD.status in ('awaiting_payment', 'needs_review', 'confirmed')
      and NEW.status = 'cancelled'
    ) then
      raise exception 'Appointment approval or status changes require clinic staff.';
    end if;

    select timezone, cancel_hours_before
      into v_timezone, v_cancel_hours
    from public.doctor_settings
    where id = 'clinic';

    v_timezone := coalesce(v_timezone, 'Africa/Cairo');
    v_cancel_hours := coalesce(v_cancel_hours, 0);

    if now() > (
      (OLD.appointment_date + OLD.start_time) at time zone v_timezone
      - make_interval(hours => v_cancel_hours)
    ) then
      raise exception 'انتهت فترة الإلغاء المسموح بها.';
    end if;
  end if;

  return NEW;
end;
$$;

revoke all on function public.guard_appointment_changes() from public, anon, authenticated;

drop trigger if exists appointment_security_guard on public.appointments;
create trigger appointment_security_guard
  before insert or update on public.appointments
  for each row execute function public.guard_appointment_changes();

-- The approval-mode value was renamed; keep settings saves working with the
-- same atomic operation and update the fallback name.
create or replace function public.save_clinic_settings(
  p_settings jsonb,
  p_sessions jsonb,
  p_closed_dates jsonb
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role public.app_role;
begin
  select role into v_role from public.profiles where id = auth.uid();
  if v_role not in ('doctor', 'admin') then
    raise exception 'Not allowed';
  end if;

  -- Remove old sessions before a possible slot-length change is validated.
  -- Supabase's safe-update guard requires an explicit WHERE even in functions.
  delete from public.doctor_sessions where true;

  insert into public.doctor_settings (
    id, approval_mode, paymob_enabled, fawry_enabled, open_days,
    work_start, work_end, slot_minutes, hold_minutes,
    cancel_hours_before, timezone
  )
  values (
    'clinic',
    coalesce((p_settings ->> 'approval_mode')::public.approval_mode, 'payment_or_nurse'),
    coalesce((p_settings ->> 'paymob_enabled')::boolean, false),
    coalesce((p_settings ->> 'fawry_enabled')::boolean, false),
    array(select jsonb_array_elements_text(p_settings -> 'open_days'))::integer[],
    nullif(p_settings ->> 'work_start', '')::time,
    nullif(p_settings ->> 'work_end', '')::time,
    (p_settings ->> 'slot_minutes')::integer,
    (p_settings ->> 'hold_minutes')::integer,
    (p_settings ->> 'cancel_hours_before')::integer,
    coalesce(nullif(p_settings ->> 'timezone', ''), 'Africa/Cairo')
  )
  on conflict (id) do update set
    approval_mode = excluded.approval_mode,
    paymob_enabled = excluded.paymob_enabled,
    fawry_enabled = excluded.fawry_enabled,
    open_days = excluded.open_days,
    work_start = excluded.work_start,
    work_end = excluded.work_end,
    slot_minutes = excluded.slot_minutes,
    hold_minutes = excluded.hold_minutes,
    cancel_hours_before = excluded.cancel_hours_before,
    timezone = excluded.timezone;

  insert into public.doctor_sessions (scope, scope_key, start_time, end_time, patient_limit)
  select
    (r ->> 'scope')::public.session_scope,
    nullif(r ->> 'scope_key', ''),
    (r ->> 'start_time')::time,
    (r ->> 'end_time')::time,
    (r ->> 'patient_limit')::integer
  from jsonb_array_elements(p_sessions) as r;

  delete from public.doctor_closed_dates where true;
  insert into public.doctor_closed_dates (appointment_date)
  select (r ->> 'date')::date
  from jsonb_array_elements(p_closed_dates) as r;

  return true;
end;
$$;

revoke all on function public.save_clinic_settings(jsonb, jsonb, jsonb) from public, anon;
grant execute on function public.save_clinic_settings(jsonb, jsonb, jsonb) to authenticated;

-- Bounded per-patient throttling. Creation itself remains atomic in
-- create_guest_appointment; this limits attempts in addition to slot quotas.
create table if not exists public.appointment_rate_limits (
  key text primary key,
  window_started_at timestamptz not null default now(),
  request_count integer not null default 0 check (request_count >= 0)
);

alter table public.appointment_rate_limits enable row level security;
revoke all on public.appointment_rate_limits from public, anon, authenticated;

create or replace function public.consume_appointment_rate_limit(
  p_key text,
  p_limit integer,
  p_window_seconds integer
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
  v_window_seconds integer := greatest(1, coalesce(p_window_seconds, 1));
  v_limit integer := greatest(1, coalesce(p_limit, 1));
begin
  if p_key is null or btrim(p_key) = '' then
    return false;
  end if;

  insert into public.appointment_rate_limits (key, window_started_at, request_count)
  values (p_key, now(), 1)
  on conflict (key) do update set
    window_started_at = case
      when public.appointment_rate_limits.window_started_at
           + make_interval(secs => v_window_seconds) <= now()
      then now()
      else public.appointment_rate_limits.window_started_at
    end,
    request_count = case
      when public.appointment_rate_limits.window_started_at
           + make_interval(secs => v_window_seconds) <= now()
      then 1
      else public.appointment_rate_limits.request_count + 1
    end
  returning request_count into v_count;

  return v_count <= v_limit;
end;
$$;

revoke all on function public.consume_appointment_rate_limit(text, integer, integer)
  from public, anon, authenticated;
grant execute on function public.consume_appointment_rate_limit(text, integer, integer)
  to service_role;
