-- MuseoFlow · Schema logico PostgreSQL · progettazione tecnica v2.0
-- In implementazione il DDL sarà versionato con migration Prisma.
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  display_name varchar(120) NOT NULL,
  password_hash text NOT NULL,
  role varchar(12) NOT NULL CHECK (role IN ('VISITOR','OPERATOR','ADMIN')),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX users_email_ci_uq ON users ((lower(email)));

CREATE TABLE auth_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  refresh_token_hash char(64) NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  rotated_at timestamptz,
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  CONSTRAINT auth_session_validity CHECK (expires_at > created_at)
);
CREATE INDEX auth_sessions_user_idx ON auth_sessions(user_id);
CREATE INDEX auth_sessions_valid_idx ON auth_sessions(user_id,expires_at) WHERE revoked_at IS NULL;

CREATE TABLE refresh_token_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES auth_sessions(id) ON DELETE CASCADE,
  token_hash char(64) NOT NULL UNIQUE,
  rotated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX refresh_token_history_session_idx ON refresh_token_history(session_id);

CREATE TABLE visit_types (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title varchar(160) NOT NULL,
  description text NOT NULL DEFAULT '',
  duration_minutes integer NOT NULL CHECK (duration_minutes > 0),
  availability_start_date timestamptz NOT NULL,
  availability_end_date timestamptz NOT NULL,
  status varchar(12) NOT NULL DEFAULT 'DRAFT'
    CHECK (status IN ('DRAFT','PUBLISHED','ARCHIVED')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT visit_type_availability_range CHECK (availability_end_date > availability_start_date)
);

CREATE TABLE visit_slots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  visit_type_id uuid NOT NULL REFERENCES visit_types(id) ON DELETE RESTRICT,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  capacity integer NOT NULL CHECK (capacity > 0),
  status varchar(12) NOT NULL DEFAULT 'OPEN'
    CHECK (status IN ('OPEN','CLOSED','CANCELLED')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT visit_slot_times CHECK (ends_at > starts_at),
  CONSTRAINT visit_slot_unique UNIQUE (visit_type_id, starts_at)
);
CREATE INDEX visit_slots_search_idx ON visit_slots(visit_type_id, starts_at, status);

CREATE TABLE bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  visitor_user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  slot_id uuid NOT NULL REFERENCES visit_slots(id) ON DELETE RESTRICT,
  reference_code varchar(32) NOT NULL UNIQUE,
  participants integer NOT NULL CHECK (participants > 0),
  status varchar(12) NOT NULL DEFAULT 'CONFIRMED'
    CHECK (status IN ('CONFIRMED','CHECKED_IN','CANCELLED')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  cancelled_at timestamptz,
  checked_in_at timestamptz,
  CONSTRAINT booking_cancelled_consistency CHECK ((status = 'CANCELLED') = (cancelled_at IS NOT NULL)),
  CONSTRAINT booking_checkin_consistency CHECK ((status = 'CHECKED_IN') = (checked_in_at IS NOT NULL))
);
CREATE INDEX bookings_owner_idx ON bookings(visitor_user_id, created_at DESC);
CREATE INDEX bookings_slot_status_idx ON bookings(slot_id, status);

CREATE TABLE check_ins (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id uuid NOT NULL UNIQUE REFERENCES bookings(id) ON DELETE RESTRICT,
  operator_user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  method varchar(8) NOT NULL CHECK (method IN ('QR','MANUAL')),
  checked_in_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX check_ins_operator_idx ON check_ins(operator_user_id,checked_in_at);

CREATE TABLE booking_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id uuid NOT NULL REFERENCES bookings(id) ON DELETE RESTRICT,
  event_type varchar(22) NOT NULL
    CHECK (event_type IN ('BOOKING_CREATED','BOOKING_CANCELLED','CHECK_IN_CONFIRMED')),
  actor_user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  occurred_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX booking_events_booking_time_idx ON booking_events(booking_id, occurred_at);
