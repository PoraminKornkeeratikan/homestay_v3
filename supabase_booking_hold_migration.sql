-- Run once in the target Supabase project before publishing the hold UI.
begin;
create schema if not exists booking_private;
revoke all on schema booking_private from public, anon, authenticated;
alter table public.homestay_settings add column if not exists hold_minutes integer not null default 5 check (hold_minutes between 1 and 120);
alter table public.homestay_settings alter column hold_minutes set default 5;

create table if not exists booking_private.holds (
 token uuid primary key,
 ref uuid not null unique default gen_random_uuid(),
 home uuid not null references public.homestays(id) on delete cascade,
 room uuid not null,
 arrival date not null,
 departure date not null check (departure > arrival),
 expires timestamptz not null,
 draft jsonb not null,
 state text not null default 'held',
 result_id uuid,
 report_at timestamptz,
 resolution text,
 resolved_at timestamptz
);
alter table booking_private.holds enable row level security;
revoke all on booking_private.holds from public, anon, authenticated;
create index if not exists holds_by_room on booking_private.holds(room, expires) where state='held';

-- Serialize both legacy writes and new holds on the same room.
create or replace function booking_private.guard_stay() returns trigger
language plpgsql security definer set search_path = pg_catalog as $$
begin
 if new.room_id is null or concat(new.status,new.payment_status) ~* 'ยกเลิก|cancel' then return new; end if;
 perform pg_advisory_xact_lock(hashtextextended(new.room_id::text,0));
 if exists(select from booking_private.holds where room=new.room_id and state='held'
  and expires>clock_timestamp() and arrival<new.check_out and departure>new.check_in) then
  raise exception 'ห้องนี้กำลังรอชำระเงิน' using errcode='23P01';
 end if;
 return new;
end $$;
drop trigger if exists protect_payment_hold on public.bookings;
create trigger protect_payment_hold before insert or update of room_id,check_in,check_out,status,payment_status
on public.bookings for each row execute function booking_private.guard_stay();

create or replace function public.stay_availability(p_home uuid) returns jsonb
language sql stable security definer set search_path=pg_catalog as $$
 select coalesce(jsonb_agg(to_jsonb(s)), '[]'::jsonb) from (
 select room_id,check_in,check_out,case when status in ('ยืนยันแล้ว','ชำระแล้ว') then 'confirmed' else 'pending' end as kind
 from public.bookings where homestay_id=p_home and check_out >= (now() at time zone 'Asia/Bangkok')::date
 and concat(status,payment_status) !~* 'ยกเลิก|cancel'
 union all
 select room,arrival,departure,'held' from booking_private.holds where home=p_home and state='held' and expires>now()
 ) s
$$;

create or replace function booking_private.post_stay(d jsonb, slip jsonb) returns uuid
language plpgsql set search_path=pg_catalog as $$
declare b public.bookings%rowtype; new_id uuid;
begin
 b:=jsonb_populate_record(null::public.bookings,d);
 insert into public.bookings(homestay_id,booking_code,guest_name,guest_phone,guest_email,room_id,room_name,room_price,
 check_in,check_out,nights,guest_count,mookata_qty,mookata_price,extra_bed_qty,extra_bed_price,addon_items,
 room_total,addon_total,booking_fee,grand_total,payment_method,payment_status,bank_name,bank_account_name,bank_account_number,
 slip_file_name,slip_mime_type,slip_url,note,status)
 values(b.homestay_id,b.booking_code,b.guest_name,b.guest_phone,b.guest_email,b.room_id,b.room_name,b.room_price,
 b.check_in,b.check_out,b.nights,b.guest_count,b.mookata_qty,b.mookata_price,b.extra_bed_qty,b.extra_bed_price,b.addon_items,
 b.room_total,b.addon_total,b.booking_fee,b.grand_total,'โอนผ่านบัญชีธนาคาร','รอตรวจสอบ',b.bank_name,b.bank_account_name,b.bank_account_number,
 slip->>'name',slip->>'type',slip->>'path',b.note,'รอยืนยัน') returning id into new_id;
 return new_id;
end $$;

-- Only the browser holding the random capability can resume, release or submit.
create or replace function public.stay_hold(p_home uuid,p_token uuid,p_action text,p_data jsonb default '{}')
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare
 h booking_private.holds%rowtype;
 r public.rooms%rowtype;
 cfg public.homestay_settings%rowtype;
 b public.bookings%rowtype;
 item jsonb; service jsonb; qty int; addon numeric := 0;
 current_state text; fresh boolean := false;
begin
 if p_token is null or p_action not in ('start','resume','cancel','submit','report') then raise exception 'คำขอไม่ถูกต้อง'; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_token::text,1));
 select * into h from booking_private.holds where token=p_token and home=p_home for update;
 if not found then
  if p_action <> 'start' then return jsonb_build_object('state','missing'); end if;
  delete from booking_private.holds where home=p_home and report_at is null and expires<now()-interval '7 days';
  b := jsonb_populate_record(null::public.bookings,p_data);
  perform pg_advisory_xact_lock(hashtextextended(b.room_id::text,0));
  select * into r from public.rooms where id=b.room_id and homestay_id=p_home for share;
  select * into cfg from public.homestay_settings where homestay_id=p_home;
  if r.id is null or cfg.homestay_id is null or b.check_in is null or b.check_out is null
    or b.check_in < (clock_timestamp() at time zone 'Asia/Bangkok')::date or b.check_out<=b.check_in
    or not (r.active or (r.closed_until is not null and b.check_in>r.closed_until))
    or coalesce(b.guest_count,0)<1 or coalesce(trim(b.guest_name),'')='' or coalesce(trim(b.guest_phone),'')=''
    then raise exception 'กรุณาตรวจสอบห้อง วันที่ และข้อมูลผู้จอง'; end if;
  if exists(select from public.bookings where room_id=r.id and check_in<b.check_out and check_out>b.check_in
    and concat(status,payment_status) !~* 'ยกเลิก|cancel')
    or exists(select from booking_private.holds where room=r.id and state='held' and expires>clock_timestamp()
    and arrival<b.check_out and departure>b.check_in) then
    raise exception 'ห้องนี้ไม่ว่างในช่วงที่เลือก กรุณาเลือกวันอื่น' using errcode='23P01';
  end if;
  b.nights := b.check_out-b.check_in;
  b.room_price := case when r.discount_price>0 and r.discount_price<r.price then r.discount_price else r.price end;
  b.room_total := b.room_price*b.nights;
  b.booking_fee := cfg.booking_fee;
  b.addon_items := '[]'; b.mookata_qty:=0; b.extra_bed_qty:=0; b.mookata_price:=0; b.extra_bed_price:=0;
  for item in select value from jsonb_array_elements(p_data->'addon_items') loop
    select value into service from jsonb_array_elements(cfg.extra_addons) where value->>'id'=item->>'id'
      and coalesce((value->>'active')::boolean,true);
    qty := (item->>'qty')::int;
    if service is null or qty is null or qty<1 or (service->>'price')::numeric is distinct from (item->>'price')::numeric
      or b.addon_items @> jsonb_build_array(jsonb_build_object('id',item->>'id')) then raise exception 'บริการเสริมเปลี่ยนแปลง กรุณาโหลดหน้าใหม่'; end if;
    addon := addon+qty*(service->>'price')::numeric;
    b.addon_items := b.addon_items || jsonb_build_array(service || jsonb_build_object('qty',qty,'total',qty*(service->>'price')::numeric));
    if item->>'id'='mookata' then b.mookata_qty:=qty; b.mookata_price:=(service->>'price')::numeric; end if;
    if item->>'id'='extra_bed' then b.extra_bed_qty:=qty; b.extra_bed_price:=(service->>'price')::numeric; end if;
  end loop;
  b.addon_total := addon;
  if b.grand_total is distinct from b.room_total+b.booking_fee+b.addon_total then raise exception 'ราคาเปลี่ยนแปลง กรุณาโหลดหน้าใหม่'; end if;
  b.booking_code := 'GS'||to_char(b.check_in,'YYYYMMDD')||'-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,12));
  b.homestay_id:=p_home; b.room_name:=r.name;
  b.bank_name:=cfg.bank_name; b.bank_account_name:=cfg.bank_account_name; b.bank_account_number:=cfg.bank_account_number;
  insert into booking_private.holds(token,home,room,arrival,departure,expires,draft)
  values(p_token,p_home,r.id,b.check_in,b.check_out,clock_timestamp()+make_interval(mins=>cfg.hold_minutes),to_jsonb(b))
  returning * into h;
 end if;
 current_state := h.state;
 if h.state='held' and h.expires<=clock_timestamp() then current_state:='expired'; end if;
 if p_action='cancel' and current_state='held' then
  update booking_private.holds set state='cancelled',draft='{}' where token=p_token;
  return jsonb_build_object('state','cancelled');
 elsif p_action='report' and current_state='expired' then
  update booking_private.holds set state='review',report_at=clock_timestamp() where token=p_token;
  current_state:='review';
 elsif p_action='submit' and current_state='held' then
  if coalesce(p_data->>'path','')='' or not exists(
    select from storage.objects o join public.homestays t on t.id=p_home
    where o.bucket_id='payment-slips' and o.name=p_data->>'path'
    and starts_with(o.name,t.slug||'/bookings/'||(h.draft->>'booking_code')||'/')
  ) then raise exception 'ไม่พบไฟล์สลิป กรุณาแนบอีกครั้ง'; end if;
  perform pg_advisory_xact_lock(hashtextextended(h.room::text,0));
  if h.expires<=clock_timestamp() then return jsonb_build_object('state','expired'); end if;
  update booking_private.holds set state='submitted' where token=p_token;
  h.result_id:=booking_private.post_stay(h.draft,p_data);
  update booking_private.holds set result_id=h.result_id where token=p_token;
  current_state:='submitted'; fresh:=true;
 end if;
 return jsonb_build_object('state',current_state,'draft',h.draft,'id',h.result_id,'fresh',fresh,
  'remaining',greatest(0,extract(epoch from h.expires-clock_timestamp())*1000),'expires',h.expires);
end $$;

-- Reassignment is manual, retains the original quote and never marks the payment paid.
create or replace function public.stay_reviews(p_home uuid,p_password text,p_ref uuid default null,p_resolution jsonb default null)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare h booking_private.holds%rowtype; r public.rooms%rowtype; a date; b date; result uuid; outcome text;
begin
 if not exists(select from public.homestays where id=p_home and owner_password=p_password and p_password<>'') then
  raise exception 'กรุณาเข้าสู่ระบบเจ้าของที่พักอีกครั้ง';
 end if;
 if p_ref is not null then
  select * into strict h from booking_private.holds where ref=p_ref and home=p_home and state='review' for update;
  outcome:=p_resolution->>'action';
  if outcome='rebook' then
    a:=(p_resolution->>'arrival')::date;
    b:=a+(h.departure-h.arrival);
    select * into strict r from public.rooms where id=(p_resolution->>'room')::uuid and homestay_id=p_home for share;
    if a is null or a<(now() at time zone 'Asia/Bangkok')::date or not (r.active or (r.closed_until is not null and a>r.closed_until)) then
      raise exception 'ห้องหรือวันที่ไม่ถูกต้อง';
    end if;
    result:=booking_private.post_stay(h.draft||jsonb_build_object('room_id',r.id,'room_name',r.name,'check_in',a,'check_out',b,
      'note',concat(h.draft->>'note',' • เจ้าของจัดห้องหลังแจ้งโอนล่าช้า ตรวจสอบยอดก่อนยืนยัน')),'{}');
  elsif outcome is distinct from 'refunded' and outcome is distinct from 'dismissed' then raise exception 'เลือกวิธีจัดการ'; end if;
  update booking_private.holds set state='resolved',resolution=outcome,result_id=result,resolved_at=clock_timestamp()
   where ref=p_ref;
 end if;
 return (select coalesce(jsonb_agg(jsonb_build_object('ref',ref,'code',draft->>'booking_code','name',draft->>'guest_name',
  'phone',draft->>'guest_phone','amount',draft->>'grand_total','room',room,'roomName',draft->>'room_name','arrival',arrival,
  'departure',departure,'resolution',resolution,'at',report_at,'resolved',resolved_at) order by report_at desc),'[]'::jsonb)
  from booking_private.holds where home=p_home and report_at is not null);
end $$;

revoke all on function public.stay_hold(uuid,uuid,text,jsonb), public.stay_availability(uuid), public.stay_reviews(uuid,text,uuid,jsonb) from public;
grant execute on function public.stay_hold(uuid,uuid,text,jsonb), public.stay_availability(uuid), public.stay_reviews(uuid,text,uuid,jsonb) to anon,authenticated;
notify pgrst, 'reload schema';
commit;
