select
  session_id,
  count(*) as record_count
from public.sessions
group by session_id
having count(*) > 1;
