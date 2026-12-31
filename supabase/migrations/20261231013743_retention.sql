insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('ward-recovery','ward-recovery',false,31457280,array['image/jpeg','video/mp4','video/webm']);
create function owob.erase_member(member uuid) returns void language plpgsql security invoker set search_path='' as $$
begin
 if exists(select from owob.staff where person=member) or exists(select from owob.posts where crew=member and stage='Assigned') then raise exception 'Hand over duties first';end if;
 delete from owob.posts where author=member;
 update owob.posts set after_photo=null where split_part(after_photo,'/',1)=member::text;
 delete from owob.events where actor=member and kind='Comment';
 update owob.events set note='Former participant' where actor=member;
 delete from owob.audit where actor=member or item=member::text;
 delete from owob.alerts where person=member;
 delete from owob.people where id=member;
end $$;
revoke all on function owob.erase_member(uuid) from public,anon,authenticated;
