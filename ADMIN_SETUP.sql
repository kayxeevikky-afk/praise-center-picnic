-- PRAISE CENTER PICNIC: ADMIN DASHBOARD DATABASE SETUP
-- Run in Supabase SQL Editor. This does NOT delete or modify existing registration rows.

ALTER TABLE public.registrations
  ADD COLUMN IF NOT EXISTS payment_status text NOT NULL DEFAULT 'Awaiting Verification',
  ADD COLUMN IF NOT EXISTS guests_present integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS attendance_status text NOT NULL DEFAULT 'Not Checked In',
  ADD COLUMN IF NOT EXISTS checked_in_at timestamptz,
  ADD COLUMN IF NOT EXISTS checked_in_by text;

ALTER TABLE public.registrations ENABLE ROW LEVEL SECURITY;

-- Admin-only read/update policies. The browser can never delete registration rows.
DROP POLICY IF EXISTS "picnic_admin_read_registrations" ON public.registrations;
CREATE POLICY "picnic_admin_read_registrations" ON public.registrations
FOR SELECT TO authenticated
USING ((auth.jwt() ->> 'email') IN ('olayemiseunpaul@gmail.com','akeenloluh@gmail.com','praisecentreintlministries@gmail.com'));

DROP POLICY IF EXISTS "picnic_admin_update_registrations" ON public.registrations;
CREATE POLICY "picnic_admin_update_registrations" ON public.registrations
FOR UPDATE TO authenticated
USING ((auth.jwt() ->> 'email') IN ('olayemiseunpaul@gmail.com','akeenloluh@gmail.com','praisecentreintlministries@gmail.com'))
WITH CHECK ((auth.jwt() ->> 'email') IN ('olayemiseunpaul@gmail.com','akeenloluh@gmail.com','praisecentreintlministries@gmail.com'));

-- Allow authorised administrators to read private receipt objects via signed URLs.
DROP POLICY IF EXISTS "picnic_admin_read_payment_evidence" ON storage.objects;
CREATE POLICY "picnic_admin_read_payment_evidence" ON storage.objects
FOR SELECT TO authenticated
USING (bucket_id = 'payment-evidence' AND (auth.jwt() ->> 'email') IN ('olayemiseunpaul@gmail.com','akeenloluh@gmail.com','praisecentreintlministries@gmail.com'));
