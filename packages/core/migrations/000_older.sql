-- Postgres 18 makes ids that carry their time. On 16 and 17 these stand in for it.

do $older$ begin
  if current_setting('server_version_num')::int < 180000 then
    create function public.uuidv7(shift interval default '0') returns uuid language sql volatile parallel safe as $$
      select encode(
        substring(int8send(floor(ms)::bigint) from 3)
          || substring(int8send(x'7000'::int + floor((ms - floor(ms)) * 4096)::bigint) from 7)
          || set_bit(set_bit(substring(uuid_send(gen_random_uuid()) from 9), 7, 1), 6, 0), 'hex')::uuid
      from (select extract(epoch from clock_timestamp() + shift) * 1000 as ms) t
    $$;
  end if;
  if current_setting('server_version_num')::int < 170000 then
    create function public.uuid_extract_timestamp(id uuid) returns timestamptz language sql immutable strict parallel safe as $$
      select to_timestamp(('x' || lpad(replace(left(id::text, 13), '-', ''), 16, '0'))::bit(64)::bigint / 1000.0)
    $$;
  end if;
end $older$;
