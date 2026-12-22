-- Move originals and previews behind expiring signed URLs.
update storage.buckets
set public = false
where id = 'gallery-photos';

-- Remove anonymous direct object-read policies. The app's server endpoint
-- signs URLs for public galleries and password-protected galleries only after
-- validating the password. Authenticated studio users retain their admin read
-- policy and can create signed URLs in the dashboard.
drop policy if exists "Public read published gallery photos" on storage.objects;
drop policy if exists "Public read gallery photos" on storage.objects;
