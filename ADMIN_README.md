# Praise Center Picnic 2026 — update package

## Included
- Public registration page now displays Access Bank transfer details and a copy button.
- Admin sign-in page at `admin.html` using Supabase email magic links.
- Admin view for registrations, private receipt signed links, payment status, and attendance check-in.
- `ADMIN_SETUP.sql` adds the required fields and admin-only RLS policies without deleting existing records.

## Important setup
1. Keep `supabase-config.js` using your existing Supabase project URL and publishable key. Never put a service-role key in website files.
2. In Supabase SQL Editor, run `ADMIN_SETUP.sql`. It does not delete registrations.
3. In Supabase Authentication > URL Configuration, add `https://praise-center-picnic.vercel.app/admin.html` as an allowed redirect URL (and your localhost URL if testing locally).
4. Ensure the three administrator emails are enabled to sign in through Supabase Auth. Each administrator uses the email magic link.
5. Deploy the contents of this folder to the existing Vercel project.

## Current limitation to complete in the next backend deployment
Payment status and attendance changes made in this first admin interface update Supabase. Automatic mirroring of those administrator actions to the two Google Sheets requires the secure Supabase Edge Function + Apps Script admin webhook upgrade. The browser does not contain the webhook secret or service-role key. The existing registration webhook and email process must remain deployed.

No registration rows, payment evidence, or spreadsheet rows are deleted by this package.
