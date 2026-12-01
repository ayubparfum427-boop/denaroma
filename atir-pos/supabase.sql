-- Supabase > SQL Editor: butun faylni bir marta ishga tushiring (qayta ishga tushirish xavfsiz).
-- Har yozuv alohida qator; ombor qoldig'i atomik "hisoblagich" (bir vaqtda sotuv ham to'g'ri hisoblanadi).

create sequence if not exists sync_seq;

create table if not exists records (
  coll    text not null,            -- 'A:sales', 'A:products', 'O:settings' ...
  id      text not null,
  data    jsonb,
  deleted boolean not null default false,
  seq     bigint not null default 0,
  primary key (coll, id)
);
create index if not exists records_seq_idx on records (seq);

create table if not exists counters (
  key   text primary key,           -- 'mahsulotId|flakon|filialId'
  value numeric not null default 0,
  seq   bigint not null default 0
);
create index if not exists counters_seq_idx on counters (seq);

create or replace function touch_seq() returns trigger language plpgsql as $$
begin new.seq := nextval('sync_seq'); return new; end $$;

drop trigger if exists records_seq on records;
create trigger records_seq before insert or update on records for each row execute function touch_seq();
drop trigger if exists counters_seq on counters;
create trigger counters_seq before insert or update on counters for each row execute function touch_seq();

-- Ombor o'zgarishini atomik qo'shish (kalitlar tartiblangan holda keladi: deadlock bo'lmaydi)
create or replace function bump_many(p_items jsonb) returns void language plpgsql as $$
declare it jsonb;
begin
  for it in select * from jsonb_array_elements(p_items) loop
    insert into counters(key, value) values (it->>'key', (it->>'delta')::numeric)
    on conflict (key) do update set value = counters.value + excluded.value;
  end loop;
end $$;

-- Birinchi ulanishda boshlang'ich qoldiq (ikki qurilma bir vaqtda yuborsa ham ikki marta qo'shilmaydi)
create or replace function seed_counters(p_items jsonb) returns void language plpgsql as $$
declare it jsonb;
begin
  for it in select * from jsonb_array_elements(p_items) loop
    insert into counters(key, value) values (it->>'key', (it->>'value')::numeric) on conflict (key) do nothing;
  end loop;
end $$;

alter table records  enable row level security;
alter table counters enable row level security;
drop policy if exists "anon all" on records;
drop policy if exists "anon all" on counters;
create policy "anon all" on records  for all using (true) with check (true);
create policy "anon all" on counters for all using (true) with check (true);
-- DIQQAT: bu siyosat hamma narsaga ochiq (PIN va tokenlar ham). Real ishga tushirishdan oldin Supabase Auth bilan cheklang.
