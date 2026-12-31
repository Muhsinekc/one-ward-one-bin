-- No automated storage deletion. Unlinked media requires an operator review.
select cron.unschedule('owob-private-maintenance');
create or replace function owob.dispatch(recipient uuid) returns void language plpgsql security definer set search_path='' as $$
declare token uuid;
begin
 if recipient is null then return; end if;
 delete from owob.delivery where created<now()-interval '10 minutes';
 insert into owob.delivery(person) values(recipient) returning ticket into token;
 perform net.http_post(url:='https://ogwlouufkyoabdnuccmv.supabase.co/functions/v1/ward-push',body:=jsonb_build_object('ticket',token),timeout_milliseconds:=15000);
end $$;
