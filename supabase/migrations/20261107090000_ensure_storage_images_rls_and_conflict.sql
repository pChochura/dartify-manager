-- Migration: Ensure images bucket exists and configure RLS policies on storage.objects

-- 1. Ensure 'images' bucket exists and is public
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'images',
  'images',
  true,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- 2. Ensure conflict resolution index for storage upsert (avoids error 42P10)
CREATE UNIQUE INDEX IF NOT EXISTS bucketid_objname ON storage.objects (name, bucket_id);

-- 3. RLS policies on storage.objects for the images bucket
DROP POLICY IF EXISTS "Public image access" ON storage.objects;
CREATE POLICY "Public image access"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'images');

DROP POLICY IF EXISTS "Authenticated users can upload images" ON storage.objects;
CREATE POLICY "Authenticated users can upload images"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'images');

DROP POLICY IF EXISTS "Users can update own images" ON storage.objects;
CREATE POLICY "Users can update own images"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (bucket_id = 'images')
  WITH CHECK (bucket_id = 'images');

DROP POLICY IF EXISTS "Users and admins can delete images" ON storage.objects;
CREATE POLICY "Users and admins can delete images"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'images'
    AND (
      auth.uid() = owner
      OR auth.uid()::text = owner_id
      OR auth.uid()::text = (storage.foldername(name))[2]
      OR public.is_admin(auth.uid())
    )
  );
