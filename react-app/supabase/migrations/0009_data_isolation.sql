-- Browser clients must not read the base appointments table directly. Row
-- policies alone cannot stop a patient from reading clinic-only columns on
-- their own appointment. Use purpose-built views + a clinic-only RPC instead.

-- Patient-safe projection. auth.uid() is evaluated with definer rights, so
-- patients can only ever see their own bookings and only the listed columns.
create or replace view public.patient_appointments
with (security_barrier = true) as
select
  a.id,
  a.booking_reference,
  a.service_id,
  a.service_label,
  a.fee_amount,
  a.currency,
  a.appointment_date,
  a.start_time,
  a.end_time,
  a.queue_number,
  a.expected_wait_minutes,
  a.doctor_arrival_time,
  a.status,
  a.payment_provider,
  a.payment_status,
  a.patient_name,
  a.patient_phone,
  a.patient_note,
  a.created_at
from public.appointments a
where a.patient_id = auth.uid();

-- Clinic projection. The role logic is mirrored from the old RLS policy:
-- nurse/admin can see every appointment; doctor only approved stages.
create or replace view public.clinic_appointments
with (security_barrier = true) as
select
  a.id,
  a.patient_id,
  a.patient_name,
  a.patient_phone,
  a.patient_email,
  a.booking_reference,
  a.service_id,
  a.service_label,
  a.fee_amount,
  a.currency,
  a.appointment_date,
  a.start_time,
  a.end_time,
  a.queue_number,
  a.expected_wait_minutes,
  a.doctor_arrival_time,
  a.status,
  a.payment_provider,
  a.payment_status,
  a.payment_reference,
  a.patient_note,
  a.nurse_note,
  a.reviewed_by,
  a.reviewed_at,
  a.checked_in_at,
  a.created_at
from public.appointments a
where public.current_role() in ('nurse', 'admin')
   or (
     public.current_role() = 'doctor'
     and a.status in ('confirmed', 'arrived', 'completed')
   );

revoke all on public.patient_appointments from public, anon, authenticated;
grant select on public.patient_appointments to authenticated;

revoke all on public.clinic_appointments from public, anon, authenticated;
grant select on public.clinic_appointments to authenticated;

-- No direct browser access to the base table. RPCs and service-role Edge
-- Functions still use it with definer/service privileges.
revoke select, update on public.appointments from anon, authenticated;

-- Existing RLS policies used to join appointments directly from client-side
-- queries. Replace those joins with definer helpers so they keep the same
-- ownership checks after direct table SELECT is revoked.
create or replace function public.patient_has_appointment(p_patient_id uuid)
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.appointments a
    where a.patient_id = p_patient_id
  );
$$;

create or replace function public.appointment_belongs_to_auth(
  p_appointment_id uuid
)
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.appointments a
    where a.id = p_appointment_id
      and a.patient_id = auth.uid()
  );
$$;

revoke all on function public.patient_has_appointment(uuid)
  from public, anon, authenticated;
grant execute on function public.patient_has_appointment(uuid)
  to authenticated;

revoke all on function public.appointment_belongs_to_auth(uuid)
  from public, anon, authenticated;
grant execute on function public.appointment_belongs_to_auth(uuid)
  to authenticated;

drop policy if exists "staff reads patient profiles" on public.profiles;
create policy "staff reads patient profiles"
  on public.profiles for select to authenticated
  using (
    public.is_staff()
    and public.patient_has_appointment(id)
  );

drop policy if exists "patients read own events" on public.appointment_events;
create policy "patients read own events"
  on public.appointment_events for select to authenticated
  using (public.appointment_belongs_to_auth(appointment_id));

drop policy if exists "patients read own payments" on public.payments;
create policy "patients read own payments"
  on public.payments for select to authenticated
  using (public.appointment_belongs_to_auth(appointment_id));

-- Trusted server-side Edge Functions use the service role and still need
-- direct access. No browser role receives these grants.
grant select, insert, update, delete on public.appointments to service_role;
grant select on public.doctor_settings to service_role;
grant select, insert, update on public.payments to service_role;

-- Single controlled write path for nurse/admin appointment actions. The
-- patient cancellation RPC and verified payment webhook remain separate.
create or replace function public.clinic_update_appointment(
  p_appointment_id uuid,
  p_patch jsonb
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_allowed_statuses text[] := array[
    'confirmed', 'declined', 'arrived', 'completed'
  ];
begin
  if public.current_role() not in ('nurse', 'admin') then
    raise exception 'Not allowed';
  end if;

  if p_appointment_id is null
     or p_patch is null
     or jsonb_typeof(p_patch) <> 'object'
     or exists (
       select 1
       from jsonb_object_keys(p_patch) as key
       where key not in ('status', 'nurse_note')
     ) then
    raise exception 'Invalid clinic update';
  end if;

  if p_patch ? 'status' then
    if jsonb_typeof(p_patch -> 'status') <> 'string'
       or not (p_patch ->> 'status' = any(v_allowed_statuses)) then
      raise exception 'Invalid appointment status';
    end if;
  end if;

  if p_patch ? 'nurse_note' then
    if jsonb_typeof(p_patch -> 'nurse_note') <> 'string'
       or char_length(p_patch ->> 'nurse_note') > 500 then
      raise exception 'Invalid clinic note';
    end if;
  end if;

  update public.appointments a
  set
    status = coalesce(
      (p_patch ->> 'status')::public.appointment_status,
      a.status
    ),
    nurse_note = case
      when p_patch ? 'nurse_note' then p_patch ->> 'nurse_note'
      else a.nurse_note
    end
  where a.id = p_appointment_id;

  if not found then
    raise exception 'Appointment not found';
  end if;

  return true;
end;
$$;

revoke all on function public.clinic_update_appointment(uuid, jsonb)
  from public, anon;
grant execute on function public.clinic_update_appointment(uuid, jsonb)
  to authenticated;

-- Fix a latent ambiguity in the legacy claim function exposed during Phase 2
-- tests: RETURNS TABLE(id, ...) conflicts with the unqualified appointments.id.
create or replace function public.claim_guest_appointment(
  p_reference text,
  p_phone text
)
returns table (
  id uuid,
  booking_reference text,
  service_label text,
  appointment_date date,
  start_time time,
  end_time time,
  status public.appointment_status,
  payment_status public.payment_status,
  payment_provider public.payment_provider,
  fee_amount integer,
  currency text,
  patient_name text,
  patient_phone text,
  patient_note text,
  queue_number integer,
  expected_wait_minutes integer,
  doctor_arrival_time time,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_reference text := upper(btrim(coalesce(p_reference, '')));
  v_phone text := public.normalize_phone(p_phone);
  v_appointment record;
begin
  if v_user is null then
    raise exception 'سجّل الدخول أولًا.';
  end if;

  if v_reference = '' or v_phone is null then
    raise exception 'بيانات البحث غير صحيحة.';
  end if;

  select a.*
    into v_appointment
  from public.appointments a
  where a.booking_reference = v_reference
    and a.patient_phone = v_phone
  order by a.created_at desc
  limit 1;

  if not found then
    raise exception 'لم نعثر على حجز بهذا الرقم ورقم الهاتف.';
  end if;

  if v_appointment.patient_id is not null and v_appointment.patient_id <> v_user then
    raise exception 'هذا الحجز مرتبط بحساب آخر.';
  end if;

  if v_appointment.patient_id is null then
    update public.appointments a
    set patient_id = v_user
    where a.id = v_appointment.id
      and a.patient_id is null;

    if not found then
      raise exception 'هذا الحجز مرتبط بحساب آخر.';
    end if;
  end if;

  return query
  select
    a.id,
    a.booking_reference,
    a.service_label,
    a.appointment_date,
    a.start_time,
    a.end_time,
    a.status,
    a.payment_status,
    a.payment_provider,
    a.fee_amount,
    a.currency,
    coalesce(
      a.patient_name,
      (select pr.full_name from public.profiles pr where pr.id = a.patient_id)
    ) as patient_name,
    coalesce(
      a.patient_phone,
      (select pr.phone from public.profiles pr where pr.id = a.patient_id)
    ) as patient_phone,
    a.patient_note,
    a.queue_number,
    a.expected_wait_minutes,
    a.doctor_arrival_time,
    a.created_at
  from public.appointments a
  where a.id = v_appointment.id;
end;
$$;
