BEGIN;

CREATE TABLE IF NOT EXISTS users (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name TEXT NOT NULL CHECK (char_length(trim(name)) BETWEEN 2 AND 100),
  email TEXT NOT NULL UNIQUE CHECK (email = lower(trim(email))),
  password_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE users ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'patient'
  CHECK (role IN ('patient', 'doctor'));
ALTER TABLE users ADD COLUMN IF NOT EXISTS report_version UUID NOT NULL DEFAULT gen_random_uuid();

CREATE TABLE IF NOT EXISTS doctor_assignments (
  patient_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  doctor_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  granted_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (patient_id, doctor_id),
  CHECK (patient_id <> doctor_id)
);

CREATE INDEX IF NOT EXISTS doctor_assignments_doctor_idx ON doctor_assignments (doctor_id, patient_id);

CREATE TABLE IF NOT EXISTS readings (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reading_date DATE NOT NULL,
  time_slot SMALLINT NOT NULL CHECK (time_slot BETWEEN 1 AND 4),
  glucose_value INTEGER NOT NULL CHECK (glucose_value BETWEEN 40 AND 600),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT readings_user_date_slot_key UNIQUE (user_id, reading_date, time_slot)
);

CREATE INDEX IF NOT EXISTS readings_history_idx
  ON readings (user_id, reading_date DESC, time_slot ASC);

CREATE OR REPLACE FUNCTION bump_reading_report_version() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  old_owner INTEGER;
  new_owner INTEGER;
BEGIN
  IF TG_OP <> 'INSERT' THEN old_owner := OLD.user_id; END IF;
  IF TG_OP <> 'DELETE' THEN new_owner := NEW.user_id; END IF;
  UPDATE users SET report_version = gen_random_uuid() WHERE id IN (old_owner, new_owner);
  RETURN NULL;
END;
$$;

CREATE OR REPLACE TRIGGER readings_report_version
  AFTER INSERT OR UPDATE OR DELETE ON readings
  FOR EACH ROW EXECUTE FUNCTION bump_reading_report_version();

CREATE TABLE IF NOT EXISTS reminder_runs (
  run_date DATE PRIMARY KEY,
  evaluated_count INTEGER NOT NULL CHECK (evaluated_count >= 0),
  reminder_count INTEGER NOT NULL CHECK (reminder_count BETWEEN 0 AND evaluated_count),
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

COMMIT;
