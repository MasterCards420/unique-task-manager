-- Hard-deleting a task cascades its attachments; the AFTER DELETE activity
-- trigger then tried to log against the vanished task and aborted the whole
-- delete. Log attachment removal only when the task still exists.
create or replace function public.log_attachment_activity()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.task_activity (task_id, actor_id, kind, payload)
    values (new.task_id, auth.uid(), 'attachment_added', jsonb_build_object('file_name', new.file_name));
    return new;
  else
    if exists (select 1 from public.tasks where id = old.task_id) then
      insert into public.task_activity (task_id, actor_id, kind, payload)
      values (old.task_id, auth.uid(), 'attachment_removed', jsonb_build_object('file_name', old.file_name));
    end if;
    return old;
  end if;
end;
$$;
