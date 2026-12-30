-- One row per reminder claimed or sent. The unique key stops two senders doubling up.
-- Service role only, via API routes.
CREATE TABLE IF NOT EXISTS quote_reminders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  quotation_id uuid NOT NULL REFERENCES quotations(id) ON DELETE CASCADE,
  reminder_key text NOT NULL,
  sent_at timestamptz,
  created_by uuid REFERENCES user_profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (quotation_id, reminder_key)
);
ALTER TABLE quote_reminders ENABLE ROW LEVEL SECURITY;

NOTIFY pgrst, 'reload schema';
