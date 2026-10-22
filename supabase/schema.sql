-- day to day: 새 Supabase 프로젝트의 SQL Editor에서 전체를 한 번 실행하세요.
-- 기존 앱의 테이블/데이터는 건드리지 않습니다. 이 파일 전용 테이블을 생성합니다.
create table if not exists public.profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 display_name text not null check(length(display_name) between 1 and 40),
 friend_code text not null unique default upper(substr(replace(gen_random_uuid()::text,'-',''),1,12)),
 share_tasks boolean not null default false
);
create table if not exists public.planner_states (
 owner_id uuid primary key references auth.users(id) on delete cascade,
 data jsonb not null, revision bigint not null default 1, updated_at timestamptz not null default now()
);
create table if not exists public.friendships (
 id uuid primary key default gen_random_uuid(),
 requester uuid not null references public.profiles(id) on delete cascade,
 recipient uuid not null references public.profiles(id) on delete cascade,
 status text not null default 'pending' check(status in ('pending','accepted')),
 created_at timestamptz not null default now(), check(requester <> recipient)
);
create unique index if not exists friendship_pair on public.friendships(least(requester,recipient),greatest(requester,recipient));
create table if not exists public.cheers (
 sender uuid not null references public.profiles(id) on delete cascade,
 recipient uuid not null references public.profiles(id) on delete cascade,
 day date not null, created_at timestamptz not null default now(),
 primary key(sender,recipient,day),check(sender<>recipient)
);
alter table public.profiles enable row level security;
alter table public.planner_states enable row level security;
alter table public.friendships enable row level security;
alter table public.cheers enable row level security;
drop policy if exists profile_self on public.profiles;
create policy profile_self on public.profiles for select to authenticated using(id=(select auth.uid()));
drop policy if exists state_self on public.planner_states;
create policy state_self on public.planner_states for select to authenticated using(owner_id=(select auth.uid()));
-- Writes use narrow security-definer functions. No cross-user document SELECT exists.
revoke all on public.profiles,public.planner_states,public.friendships,public.cheers from anon,authenticated;
grant select on public.profiles,public.planner_states to authenticated;
create or replace function public.create_planner_profile() returns trigger language plpgsql security definer set search_path=public as $$
begin
 insert into public.profiles(id,display_name) values(new.id,left(coalesce(nullif(new.raw_user_meta_data->>'full_name',''),nullif(new.raw_user_meta_data->>'name',''),'나'),40)) on conflict(id) do nothing;
 return new;
end;$$;
drop trigger if exists on_planner_user_created on auth.users;
create trigger on_planner_user_created after insert on auth.users for each row execute function public.create_planner_profile();
insert into public.profiles(id,display_name) select id,left(coalesce(nullif(raw_user_meta_data->>'full_name',''),'나'),40) from auth.users on conflict(id) do nothing;

create or replace function public.validate_planner_data(d jsonb) returns void language plpgsql set search_path=public as $$
declare k text; x jsonb; n integer; t date;
begin
 if jsonb_typeof(d) <> 'object' or coalesce(d->>'version','')<>'1' or octet_length(d::text)>4194304 then raise exception '잘못된 데이터 또는 저장 한도(4MB) 초과'; end if;
 foreach k in array array['categories','plans','routines','notes','journals','photos'] loop
  if coalesce(jsonb_typeof(d->k),'')<>'array' then raise exception '잘못된 데이터 형식: %',k; end if;
 end loop;
 if coalesce(jsonb_typeof(d->'completions'),'')<>'object' or jsonb_array_length(d->'categories')>40 then raise exception '잘못된 루틴 또는 카테고리'; end if;
 for x in select value from jsonb_array_elements(d->'categories') loop
  if coalesce(length(x->>'id'),0)=0 or coalesce(length(trim(x->>'name')),0) not between 1 and 40 or coalesce(x->>'color','')!~ '^#[0-9a-fA-F]{6}$' then raise exception '잘못된 카테고리';end if;
 end loop;
 for x in select value from jsonb_array_elements((d->'plans')||(d->'routines')) loop
  if coalesce(length(x->>'id'),0)=0 or coalesce(length(trim(x->>'title')),0) not between 1 and 200 then raise exception '계획 제목을 확인해 주세요';end if;
  if not ((x->>'start'='' and x->>'end'='') or (x->>'start'~'^([01][0-9]|2[0-3]):[0-5][0-9]$' and x->>'end'~'^([01][0-9]|2[0-3]):[0-5][0-9]$' and x->>'end'>x->>'start')) then raise exception '계획 시간을 확인해 주세요';end if;
  t:=coalesce(x->>'date',x->>'startDate')::date;
  if t is null then raise exception '날짜가 필요합니다'; end if;
 end loop;
 for x in select value from jsonb_array_elements(d->'plans') loop
  if coalesce(jsonb_typeof(x->'done'),'')<>'boolean' then raise exception '잘못된 완료 상태';end if;
 end loop;
 for x in select value from jsonb_array_elements(d->'routines') loop
  if coalesce(x->>'frequency','') not in ('daily','weekly','monthly','yearly') or coalesce(jsonb_typeof(x->'weekdays'),'')<>'array' then raise exception '잘못된 반복 설정';end if;
  if jsonb_array_length(x->'weekdays')=0 then raise exception '반복할 요일이 필요합니다';end if;
  for n in select value::integer from jsonb_array_elements_text(x->'weekdays') loop
   if n not between 0 and 6 then raise exception '잘못된 반복 요일';end if;
  end loop;
 end loop;
 for x in select value from jsonb_each(d->'completions') loop
  if jsonb_typeof(x)<>'boolean' then raise exception '잘못된 루틴 완료 상태';end if;
 end loop;
 for x in select value from jsonb_array_elements(d->'journals') loop
  t:=(x->>'date')::date;
  if t is null or coalesce(x->>'mood','') not in ('최고','좋음','보통','지침','아쉬움') or coalesce(jsonb_typeof(x->'body'),'')<>'string' or length(x->>'body')>15000 then raise exception '잘못된 일지';end if;
 end loop;
 for x in select value from jsonb_array_elements(d->'notes') loop
  if coalesce(length(trim(x->>'title')),0) not between 1 and 200 or length(x->>'body')>15000 then raise exception '잘못된 메모';end if;
  t:=nullif(x->>'deadline','')::date;
 end loop;
 if exists(select 1 from jsonb_array_elements(d->'photos') p group by p->>'date' having count(*)>3) then raise exception '사진은 하루 3장까지 가능합니다';end if;
 for x in select value from jsonb_array_elements(d->'photos') loop
  t:=(x->>'date')::date;
  if t is null or split_part(x->>'path','/',1)<>auth.uid()::text then raise exception '잘못된 사진 경로';end if;
 end loop;
end;$$;

create or replace function public.save_planner_state(p_data jsonb,p_revision bigint) returns bigint language plpgsql security definer set search_path=public as $$
declare result bigint; me uuid:=auth.uid();
begin
 if me is null then raise exception '로그인이 필요합니다';end if;
 perform public.validate_planner_data(p_data);
 if p_revision=0 then
  insert into public.planner_states(owner_id,data,revision) values(me,p_data,1) on conflict(owner_id) do nothing returning revision into result;
 else
  update public.planner_states set data=p_data,revision=revision+1,updated_at=now() where owner_id=me and revision=p_revision returning revision into result;
 end if;
 if result is null then raise exception 'CONFLICT: 다른 기기에서 기록이 변경되었습니다';end if;
 return result;
end;$$;
create or replace function public.update_planner_profile(p_name text,p_share boolean) returns void language plpgsql security definer set search_path=public as $$
begin
 if length(trim(p_name)) not between 1 and 40 then raise exception '이름은 1~40자로 입력해 주세요';end if;
 update public.profiles set display_name=trim(p_name),share_tasks=p_share where id=auth.uid();
 if not found then raise exception '로그인이 필요합니다';end if;
end;$$;
create or replace function public.request_planner_friend(p_code text) returns void language plpgsql security definer set search_path=public as $$
declare target uuid; me uuid:=auth.uid();
begin
 if me is null then raise exception '로그인이 필요합니다';end if;
 if (select count(*) from public.friendships where requester=me and created_at>now()-interval '1 day')>=30 then raise exception '오늘 보낼 수 있는 요청 수를 초과했습니다';end if;
 select id into target from public.profiles where friend_code=upper(trim(p_code));
 if target is null then raise exception '친구 코드를 찾지 못했습니다';end if;
 if target=me then raise exception '자기 자신에게 요청할 수 없습니다';end if;
 insert into public.friendships(requester,recipient) values(me,target);
 exception when unique_violation then raise exception '이미 연결되었거나 대기 중인 요청이 있습니다';
end;$$;
create or replace function public.respond_planner_friend(p_id uuid,p_accept boolean) returns void language plpgsql security definer set search_path=public as $$
begin
 if p_accept then
  update public.friendships set status='accepted' where id=p_id and recipient=auth.uid() and status='pending';
 else
  delete from public.friendships where id=p_id and status='pending' and auth.uid() in (requester,recipient);
 end if;
 if not found then raise exception '변경할 수 있는 요청을 찾지 못했습니다';end if;
end;$$;
create or replace function public.remove_planner_friend(p_friend uuid) returns void language plpgsql security definer set search_path=public as $$
begin
 delete from public.friendships where status='accepted' and ((requester=auth.uid() and recipient=p_friend) or (recipient=auth.uid() and requester=p_friend));
 if not found then raise exception '친구 관계를 찾지 못했습니다';end if;
 delete from public.cheers where (sender=auth.uid() and recipient=p_friend) or (recipient=auth.uid() and sender=p_friend);
end;$$;
create or replace function public.planner_friend_requests() returns jsonb language sql stable security definer set search_path=public as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',f.id,'requester',f.requester,'recipient',f.recipient,'display_name',p.display_name,'incoming',f.recipient=auth.uid())),'[]'::jsonb)
 from public.friendships f join public.profiles p on p.id=case when f.requester=auth.uid() then f.recipient else f.requester end where f.status='pending' and auth.uid() in(f.requester,f.recipient);
$$;
-- Called only internally. Return planned items for one date, including recurring occurrences.
create or replace function public.planner_items(d jsonb,p_day date) returns table(id text,title text,start_time text,end_time text,done boolean) language sql stable set search_path=public as $$
 select p->>'id',p->>'title',p->>'start',p->>'end',(p->>'done')::boolean
 from jsonb_array_elements(coalesce(d->'plans','[]'::jsonb)) p where (p->>'date')::date=p_day
 union all
 select r->>'id'||':'||p_day::text,r->>'title',r->>'start',r->>'end',coalesce((d->'completions'->>(r->>'id'||':'||p_day::text))::boolean,false)
 from jsonb_array_elements(coalesce(d->'routines','[]'::jsonb)) r
 where (r->>'startDate')::date<=p_day and
 case r->>'frequency'
 when 'daily' then r->'weekdays' @> to_jsonb(array[extract(dow from p_day)::integer])
 when 'weekly' then r->'weekdays' @> to_jsonb(array[extract(dow from p_day)::integer])
 when 'monthly' then extract(day from p_day)=least(extract(day from (r->>'startDate')::date),extract(day from (date_trunc('month',p_day)+interval '1 month - 1 day')))
 when 'yearly' then extract(month from p_day)=extract(month from (r->>'startDate')::date) and extract(day from p_day)=least(extract(day from (r->>'startDate')::date),extract(day from (date_trunc('month',p_day)+interval '1 month - 1 day')))
 else false end;
$$;
create or replace function public.planner_friend_summary(p_day date) returns jsonb language plpgsql stable security definer set search_path=public as $$
declare output jsonb:='[]'::jsonb; f record; totals record; shared jsonb;
begin
 if auth.uid() is null then raise exception '로그인이 필요합니다';end if;
 for f in select p.*,s.data from public.friendships link join public.profiles p on p.id=case when link.requester=auth.uid() then link.recipient else link.requester end left join public.planner_states s on s.owner_id=p.id where link.status='accepted' and auth.uid() in(link.requester,link.recipient) loop
  select count(*) as total,count(*) filter(where i.done) as done,coalesce(sum(case when i.done and i.start_time<>'' and i.end_time<>'' then extract(epoch from (i.end_time::time-i.start_time::time))/60 else 0 end),0) as completed_minutes into totals from public.planner_items(f.data,p_day) i;
  shared:=null;
  if f.share_tasks then select coalesce(jsonb_agg(jsonb_build_object('id',i.id,'title',i.title,'start',i.start_time,'end',i.end_time,'done',i.done)),'[]'::jsonb) into shared from public.planner_items(f.data,p_day) i;end if;
  output:=output||jsonb_build_array(jsonb_build_object('id',f.id,'display_name',f.display_name,'total',totals.total,'done',totals.done,'completed_minutes',totals.completed_minutes,'tasks',shared,'cheered',exists(select 1 from public.cheers c where c.sender=auth.uid() and c.recipient=f.id and c.day=p_day),'cheers_received',(select count(*) from public.cheers c where c.sender=f.id and c.recipient=auth.uid() and c.day=p_day)));
 end loop;
 return output;
end;$$;
create or replace function public.cheer_planner_friend(p_friend uuid,p_day date) returns void language plpgsql security definer set search_path=public as $$
begin
 if not exists(select 1 from public.friendships where status='accepted' and ((requester=auth.uid() and recipient=p_friend) or(recipient=auth.uid() and requester=p_friend))) then raise exception '수락한 친구에게만 응원을 보낼 수 있습니다';end if;
 insert into public.cheers(sender,recipient,day) values(auth.uid(),p_friend,p_day) on conflict do nothing;
end;$$;

revoke all on function public.create_planner_profile(),public.validate_planner_data(jsonb),public.planner_items(jsonb,date) from public,anon,authenticated;
revoke all on function public.save_planner_state(jsonb,bigint),public.update_planner_profile(text,boolean),public.request_planner_friend(text),public.respond_planner_friend(uuid,boolean),public.remove_planner_friend(uuid),public.planner_friend_requests(),public.planner_friend_summary(date),public.cheer_planner_friend(uuid,date) from public,anon;
grant execute on function public.save_planner_state(jsonb,bigint),public.update_planner_profile(text,boolean),public.request_planner_friend(text),public.respond_planner_friend(uuid,boolean),public.remove_planner_friend(uuid),public.planner_friend_requests(),public.planner_friend_summary(date),public.cheer_planner_friend(uuid,date) to authenticated;

-- Private image bucket. No public photo URLs or friend read policies.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('journal-photos','journal-photos',false,3145728,array['image/jpeg']) on conflict(id) do nothing;
drop policy if exists planner_photo_read on storage.objects;
create policy planner_photo_read on storage.objects for select to authenticated using(bucket_id='journal-photos' and (storage.foldername(name))[1]=(select auth.uid()::text));
drop policy if exists planner_photo_insert on storage.objects;
create policy planner_photo_insert on storage.objects for insert to authenticated with check(bucket_id='journal-photos' and (storage.foldername(name))[1]=(select auth.uid()::text));
drop policy if exists planner_photo_delete on storage.objects;
create policy planner_photo_delete on storage.objects for delete to authenticated using(bucket_id='journal-photos' and (storage.foldername(name))[1]=(select auth.uid()::text));
