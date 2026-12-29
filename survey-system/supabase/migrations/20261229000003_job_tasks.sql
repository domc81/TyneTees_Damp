-- Dismiss/snooze state for the office Today list. Service role only, via API routes.
CREATE TABLE IF NOT EXISTS job_task_state (
  enquiry_id uuid REFERENCES enquiries(id) ON DELETE CASCADE,
  task_key text,
  snoozed_until timestamptz,
  dismissed_at timestamptz,
  updated_by uuid REFERENCES user_profiles(id),
  PRIMARY KEY (enquiry_id, task_key)
);
ALTER TABLE job_task_state ENABLE ROW LEVEL SECURITY;

NOTIFY pgrst, 'reload schema';
