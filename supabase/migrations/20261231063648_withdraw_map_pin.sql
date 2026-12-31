-- A resident may withdraw a public pin even after collection has been assigned.
-- Keep the ward post and its work order, stage and version intact.
create function owob.withdraw_map_pin(report_id bigint)
returns boolean language plpgsql security definer set search_path='' as $$
declare member_id uuid:=auth.uid();
begin
 if member_id is null or not owob.active_member() then raise exception 'Sign in first';end if;
 update owob.posts set map_pile=false
 where id=report_id and author=member_id and map_pile;
 return found;
end $$;
revoke all on function owob.withdraw_map_pin(bigint) from public,anon;
grant execute on function owob.withdraw_map_pin(bigint) to authenticated;

create function public.withdraw_map_pin(report_id bigint)
returns boolean language sql security invoker set search_path=''
return owob.withdraw_map_pin(report_id);
revoke all on function public.withdraw_map_pin(bigint) from public,anon;
grant execute on function public.withdraw_map_pin(bigint) to authenticated;
