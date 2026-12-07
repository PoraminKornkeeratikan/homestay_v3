-- Apply to an existing database. Existing active overlaps must be resolved first.
begin;

create extension if not exists btree_gist;

alter table public.bookings
  add constraint bookings_no_overlapping_stays
  exclude using gist (
    room_id with =,
    daterange(check_in, check_out, '[)') with &&
  ) where (
    room_id is not null
    and status not ilike all (array['%ยกเลิก%', '%cancel%'])
    and payment_status not ilike all (array['%ยกเลิก%', '%cancel%'])
  );

commit;
