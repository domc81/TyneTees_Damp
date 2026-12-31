-- Close the anonymous read on quotations, quotation sections and payments,
-- and the anonymous listing of storage objects.
--
-- Found by the blueprint as-is audit (docs/audits/2026-12-31-blueprint-as-is-findings.md, 1.1 and 1.2).
-- The three table policies were named "by share token" but their rule was USING (true): anyone
-- holding the public anon key could read every row, including customer names, addresses, prices
-- and the share tokens themselves.
--
-- Nothing reads these tables as anon. The customer pages (/q/[token], /pay/[token]), the respond
-- route and the quotation PDF route all use the service role; staff use the authenticated role.
--
-- Storage: both buckets stay public, so existing photo and logo links keep working (a public
-- bucket serves /object/public/ without consulting these policies). Dropping the anon SELECT
-- policies stops anonymous listing and search of the buckets. Making survey photos private
-- needs signed links in the report, emails and the app, and is a separate build item.

begin;

drop policy if exists "Public read quotations by share token" on public.quotations;
drop policy if exists "Public read quotation sections" on public.quotation_sections;
drop policy if exists "Public read payments by token" on public.payments;

drop policy if exists "Public read access for survey photos" on storage.objects;
drop policy if exists "Public read access for company assets" on storage.objects;

commit;
