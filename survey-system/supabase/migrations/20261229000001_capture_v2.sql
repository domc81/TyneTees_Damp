-- Capture v2 (docs/specs/zero-training.md, D10/D11). Additive only: survey_data and
-- survey_rooms.room_data remain the costing source of truth.
ALTER TABLE surveys ADD COLUMN IF NOT EXISTS capture_data jsonb;
ALTER TABLE surveys ADD COLUMN IF NOT EXISTS capture_source text;   -- 'native' | 'web' | null
ALTER TABLE surveys ADD COLUMN IF NOT EXISTS plan_svg_path text;    -- storage path of the generated sketch plan

NOTIFY pgrst, 'reload schema';
