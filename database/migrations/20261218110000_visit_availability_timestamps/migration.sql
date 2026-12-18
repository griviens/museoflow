-- Convert the previously inclusive DATE range to explicit UTC timestamp bounds.
-- Preserve every previously available calendar day by moving the inclusive end
-- date to the following midnight, which is the new exclusive upper bound.
ALTER TABLE visit_types
  DROP CONSTRAINT IF EXISTS visit_type_availability_range;

ALTER TABLE visit_types
  ALTER COLUMN availability_start_date TYPE timestamptz(3)
    USING availability_start_date::timestamp AT TIME ZONE 'UTC',
  ALTER COLUMN availability_end_date TYPE timestamptz(3)
    USING (availability_end_date + 1)::timestamp AT TIME ZONE 'UTC';

ALTER TABLE visit_types
  ADD CONSTRAINT visit_type_availability_range
    CHECK (availability_end_date > availability_start_date);
