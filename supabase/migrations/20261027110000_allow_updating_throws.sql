-- Allow correcting recorded throws from the scorer (in-place score edit)
CREATE POLICY "Allow updating throws for score edits" ON "public"."throws" FOR UPDATE USING (true) WITH CHECK (true);
