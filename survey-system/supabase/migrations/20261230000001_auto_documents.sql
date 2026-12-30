-- Automatic draft quotation and report after a survey is submitted.

CREATE TABLE IF NOT EXISTS survey_documents (
  survey_id    uuid PRIMARY KEY REFERENCES surveys(id) ON DELETE CASCADE,
  status       text NOT NULL CHECK (status IN ('running', 'ready', 'failed')),
  started_at   timestamptz NOT NULL DEFAULT now(),
  finished_at  timestamptz,
  error        text,
  quotation_id uuid REFERENCES quotations(id) ON DELETE SET NULL,
  report_id    uuid REFERENCES survey_reports(id) ON DELETE SET NULL,
  input_hash   text,  -- survey contents the drafted quotation was priced from
  report_hash  text   -- survey contents the report was written from
);

ALTER TABLE survey_documents ENABLE ROW LEVEL SECURITY;

CREATE UNIQUE INDEX IF NOT EXISTS quotations_survey_version_key ON quotations (survey_id, version);

CREATE OR REPLACE FUNCTION replace_draft_quotation(p_quotation_id uuid, p_totals jsonb, p_sections jsonb)
RETURNS boolean
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  PERFORM 1 FROM quotations
    WHERE id = p_quotation_id AND status = 'draft' AND sent_at IS NULL
    FOR UPDATE;
  IF NOT FOUND THEN
    RETURN false;
  END IF;

  UPDATE quotations q SET
    (subtotal_mandatory, subtotal_optional, subtotal_combined, pso_total, vat_rate,
     vat_amount, total_incl_vat, deposit_percentage, deposit_amount, updated_at)
    = (SELECT t.subtotal_mandatory, t.subtotal_optional, t.subtotal_combined, t.pso_total, t.vat_rate,
              t.vat_amount, t.total_incl_vat, t.deposit_percentage, t.deposit_amount, now()
         FROM jsonb_populate_record(NULL::quotations, p_totals) t)
  WHERE q.id = p_quotation_id;

  DELETE FROM quotation_sections WHERE quotation_id = p_quotation_id;
  INSERT INTO quotation_sections
    (quotation_id, survey_type, section_key, display_name, display_order,
     material_total, labour_total, section_total, is_optional, is_included)
  SELECT p_quotation_id, s.survey_type, s.section_key, s.display_name, s.display_order,
         s.material_total, s.labour_total, s.section_total, s.is_optional, s.is_included
    FROM jsonb_populate_recordset(NULL::quotation_sections, p_sections) s;

  RETURN true;
END;
$$;

REVOKE EXECUTE ON FUNCTION replace_draft_quotation(uuid, jsonb, jsonb) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION replace_draft_quotation(uuid, jsonb, jsonb) TO service_role;

NOTIFY pgrst, 'reload schema';
