-- Global job search: one row per job, matched on customer name, address,
-- postcode and job numbers. Words are matched with position(), so nothing the
-- user types is treated as a pattern.
create or replace function public.search_jobs(
  p_query text,
  p_surveyor uuid default null,
  p_limit int default 12
)
returns table (
  enquiry_id uuid,
  enquiry_number text,
  status text,
  client_name text,
  address text,
  city text,
  postcode text,
  survey_id uuid,
  project_number text,
  survey_date date,
  rank int
)
language sql
stable
security invoker
set search_path = public, pg_temp
as $$
  with input as (
    select lower(btrim(left(btrim(coalesce(p_query, '')), 80))) as q
  ),
  words as (
    select t.w, regexp_replace(t.w, '[[:space:]-]', '', 'g') as compact
    from input i
    cross join lateral regexp_split_to_table(i.q, '[[:space:]]+') with ordinality as t(w, n)
    where length(i.q) >= 2 and t.w <> '' and t.n <= 6
  ),
  jobs as (
    select
      e.id,
      e.enquiry_number,
      e.status::text as status,
      e.client_name,
      concat_ws(', ', nullif(btrim(e.site_address_1), ''), nullif(btrim(e.site_address_2), '')) as address,
      e.site_city as city,
      e.site_postcode as postcode,
      e.created_at,
      s.id as survey_id,
      s.project_number,
      s.survey_date,
      -- One line per field, so a word can never match across two of them.
      lower(concat_ws(E'\n', e.client_name, e.site_address_1, e.site_address_2, e.site_city,
        e.site_postcode, e.enquiry_number, e.internal_reference, n.projects)) as text,
      lower(regexp_replace(coalesce(e.site_postcode, ''), '[[:space:]]', '', 'g')) as compact_postcode,
      lower(concat_ws(E'\n',
        regexp_replace(e.enquiry_number, '[[:space:]-]', '', 'g'),
        regexp_replace(e.internal_reference, '[[:space:]-]', '', 'g'),
        n.compact_projects)) as compact_numbers
    from enquiries e
    cross join lateral (
      select
        string_agg(p.project_number, E'\n') as projects,
        string_agg(regexp_replace(p.project_number, '[[:space:]-]', '', 'g'), E'\n') as compact_projects
      from surveys p
      where p.enquiry_id = e.id and (p_surveyor is null or p.surveyor_id = p_surveyor)
    ) n
    -- The same choice as pickSurvey in src/lib/today-rules.ts.
    left join lateral (
      select v.id, v.project_number, v.survey_date
      from surveys v
      where v.enquiry_id = e.id and (p_surveyor is null or v.surveyor_id = p_surveyor)
      order by coalesce(v.survey_completed, false) desc, v.created_at desc
      limit 1
    ) s on true
    where p_surveyor is null or s.id is not null
  ),
  matched as (
    select j.*
    from jobs j
    where exists (select 1 from words)
      and not exists (
        select 1
        from words w
        where not (
          position(w.w in j.text) > 0
          or (w.compact <> '' and (
            position(w.compact in j.compact_postcode) > 0
            or position(w.compact in j.compact_numbers) > 0
          ))
        )
      )
  )
  select
    m.id,
    m.enquiry_number,
    m.status,
    m.client_name,
    m.address,
    m.city,
    m.postcode,
    m.survey_id,
    m.project_number,
    coalesce(
      (select max(b.booking_date) from survey_bookings b
        where b.survey_id = m.survey_id and b.status <> 'cancelled'),
      m.survey_date
    ),
    case
      when regexp_replace(i.q, '[[:space:]-]', '', 'g') = any (string_to_array(m.compact_numbers, E'\n')) then 0
      when regexp_replace(i.q, '[[:space:]]', '', 'g') = m.compact_postcode then 1
      when position(i.q in lower(coalesce(m.client_name, ''))) = 1 then 2
      else 3
    end as rank
  from matched m
  cross join input i
  order by rank, m.created_at desc
  limit least(greatest(coalesce(p_limit, 12), 1), 50)
$$;

revoke all on function public.search_jobs(text, uuid, int) from public, anon, authenticated;
grant execute on function public.search_jobs(text, uuid, int) to service_role;
