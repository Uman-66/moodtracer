CREATE OR REPLACE FUNCTION moodtracer_reject_mood_entry_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    RAISE EXCEPTION 'Mood entries are permanent and cannot be changed or deleted'
        USING ERRCODE = 'integrity_constraint_violation';
END;
$$;

DROP TRIGGER IF EXISTS trg_daily_entries_immutable ON daily_entries;
CREATE TRIGGER trg_daily_entries_immutable
    BEFORE UPDATE OR DELETE ON daily_entries
    FOR EACH ROW
    EXECUTE FUNCTION moodtracer_reject_mood_entry_mutation();

CREATE OR REPLACE FUNCTION moodtracer_reject_saved_mood_tag_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    IF EXISTS (SELECT 1 FROM daily_entry_tags WHERE tag_id = OLD.id) THEN
        RAISE EXCEPTION 'Tags attached to saved mood entries are permanent'
            USING ERRCODE = 'integrity_constraint_violation';
    END IF;
    IF TG_OP = 'DELETE' THEN
        RETURN OLD;
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_referenced_tags_immutable ON tags;
CREATE TRIGGER trg_referenced_tags_immutable
    BEFORE UPDATE OR DELETE ON tags
    FOR EACH ROW
    EXECUTE FUNCTION moodtracer_reject_saved_mood_tag_mutation();

CREATE OR REPLACE FUNCTION moodtracer_reject_saved_mood_tag_link_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    RAISE EXCEPTION 'Tags attached to saved mood entries are permanent'
        USING ERRCODE = 'integrity_constraint_violation';
END;
$$;

DROP TRIGGER IF EXISTS trg_daily_entry_tags_immutable ON daily_entry_tags;
CREATE TRIGGER trg_daily_entry_tags_immutable
    BEFORE UPDATE OR DELETE ON daily_entry_tags
    FOR EACH ROW
    EXECUTE FUNCTION moodtracer_reject_saved_mood_tag_link_mutation();
