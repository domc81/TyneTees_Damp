-- Build switches in the EXISTING platform_settings table (20260302000007): value is
-- TEXT, RLS is on with no policies (service role only), and the table also holds
-- API keys. Always select by key, never `select *`.
ALTER TABLE platform_settings ADD COLUMN IF NOT EXISTS updated_by uuid REFERENCES user_profiles(id);

-- quote_chaser_enabled stays false until the owner activates it (D17).
INSERT INTO platform_settings (key, value, description) VALUES
  ('quote_chaser_enabled', 'false', 'Automatic quotation chaser emails: true or false'),
  ('quote_chaser_days', '[3,7]', 'Days after sending at which a quotation is chased (JSON array)'),
  ('auto_documents_enabled', 'true', 'Draft quotation and report on survey completion: true or false')
ON CONFLICT (key) DO UPDATE SET description = EXCLUDED.description;

NOTIFY pgrst, 'reload schema';
