ALTER TABLE ethn.bookings ADD COLUMN IF NOT EXISTS remarks text;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'ethn.bookings'::regclass AND conname = 'bookings_remarks_length') THEN
    ALTER TABLE ethn.bookings ADD CONSTRAINT bookings_remarks_length CHECK (remarks IS NULL OR char_length(remarks) <= 500);
  END IF;
END $$;

GRANT SELECT (remarks) ON ethn.bookings TO ethn_checkout;
GRANT INSERT (remarks) ON ethn.bookings TO ethn_checkout;
