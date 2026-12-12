-- Todo rows can be assigned to a 30-minute start slot in the selected workday.
ALTER TABLE todos ADD COLUMN planned_slot_start TEXT;
