-- A9 (MVP H6): operational booking statuses + cancellation record.
ALTER TYPE fase_a_booking_status ADD VALUE IF NOT EXISTS 'CHECKED_IN';
ALTER TYPE fase_a_booking_status ADD VALUE IF NOT EXISTS 'COMPLETED';

ALTER TABLE child_bookings ADD COLUMN cancelled_at timestamptz;
ALTER TABLE child_bookings ADD COLUMN cancel_note text;
