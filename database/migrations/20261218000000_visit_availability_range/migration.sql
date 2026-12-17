ALTER TABLE visit_types
  ADD COLUMN availability_start_date date,
  ADD COLUMN availability_end_date date;

UPDATE visit_types AS visit
SET availability_start_date = COALESCE(
      (SELECT MIN((slot.starts_at AT TIME ZONE 'Europe/Rome')::date)
       FROM visit_slots AS slot WHERE slot.visit_type_id = visit.id),
      CURRENT_DATE
    ),
    availability_end_date = COALESCE(
      (SELECT MAX((slot.starts_at AT TIME ZONE 'Europe/Rome')::date)
       FROM visit_slots AS slot WHERE slot.visit_type_id = visit.id),
      CURRENT_DATE + 30
    );

ALTER TABLE visit_types
  ALTER COLUMN availability_start_date SET NOT NULL,
  ALTER COLUMN availability_end_date SET NOT NULL,
  ADD CONSTRAINT visit_type_availability_range
    CHECK (availability_end_date >= availability_start_date);
