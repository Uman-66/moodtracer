CREATE OR REPLACE FUNCTION moodtracer_reject_productivity_entry_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    RAISE EXCEPTION 'Productivity entries are permanent and cannot be changed or deleted'
        USING ERRCODE = 'integrity_constraint_violation';
END;
$$;

DROP TRIGGER IF EXISTS trg_productivity_entries_immutable ON productivity_entries;
CREATE TRIGGER trg_productivity_entries_immutable
    BEFORE UPDATE OR DELETE ON productivity_entries
    FOR EACH ROW
    EXECUTE FUNCTION moodtracer_reject_productivity_entry_mutation();
