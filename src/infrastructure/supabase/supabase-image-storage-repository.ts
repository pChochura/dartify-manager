import { SupabaseClient } from '@supabase/supabase-js';
import { Database } from '@/types/database';
import { ok, err, type Result } from '@/lib/result';
import type {
  ImageStoragePort,
  ImageReferenceLookupPort,
  StoredImageItem,
} from '@/application/image/image-ports';

async function listRecursively(
  client: SupabaseClient<Database>,
  bucket: string,
  prefix = ''
): Promise<StoredImageItem[]> {
  const { data, error } = await client.storage.from(bucket).list(prefix, { limit: 1000 });
  if (error || !data) return [];

  const items: StoredImageItem[] = [];
  for (const entry of data) {
    const fullPath = prefix ? `${prefix}/${entry.name}` : entry.name;
    // In Supabase Storage, directory entries have id === null
    if (entry.id === null) {
      const subItems = await listRecursively(client, bucket, fullPath);
      items.push(...subItems);
    } else {
      items.push({
        name: entry.name,
        path: fullPath,
        createdAt: entry.created_at || undefined,
        metadata: (entry.metadata as Record<string, unknown>) || undefined,
      });
    }
  }
  return items;
}

export function createSupabaseImageStorageRepository(
  client: SupabaseClient<Database>
): ImageStoragePort {
  return {
    async uploadImage({ bucket, path, fileBuffer, contentType }) {
      const { error } = await client.storage.from(bucket).upload(path, fileBuffer, {
        contentType,
        upsert: true,
      });

      if (error) {
        return err('unexpected', error.message);
      }

      const { data: urlData } = client.storage.from(bucket).getPublicUrl(path);
      return ok({
        publicUrl: urlData.publicUrl,
        path,
      });
    },

    async deleteImage({ bucket, path }) {
      const { error } = await client.storage.from(bucket).remove([path]);
      if (error) {
        return err('unexpected', error.message);
      }
      return ok(undefined);
    },

    async deleteImages({ bucket, paths }) {
      if (paths.length === 0) {
        return ok({ deletedCount: 0 });
      }
      const { data, error } = await client.storage.from(bucket).remove(paths);
      if (error) {
        return err('unexpected', error.message);
      }
      return ok({ deletedCount: data?.length ?? paths.length });
    },

    async listImages({ bucket, prefix = '' }) {
      try {
        const items = await listRecursively(client, bucket, prefix);
        return ok(items);
      } catch (e: unknown) {
        return err('unexpected', e instanceof Error ? e.message : 'Failed to list images');
      }
    },

    getPublicUrl({ bucket, path }) {
      const { data } = client.storage.from(bucket).getPublicUrl(path);
      return data.publicUrl;
    },
  };
}

export function createSupabaseImageReferenceLookup(
  client: SupabaseClient<Database>
): ImageReferenceLookupPort {
  return {
    async getAllReferencedImageUrls(): Promise<Result<string[]>> {
      try {
        const urls: string[] = [];

        // 1. Club logos
        const { data: clubs, error: clubsError } = await client
          .from('clubs')
          .select('logo_url')
          .not('logo_url', 'is', null);

        if (!clubsError && clubs) {
          for (const c of clubs) {
            if (c.logo_url) urls.push(c.logo_url);
          }
        }

        // 2. Profile venue images and avatars
        const { data: profiles, error: profilesError } = await client
          .from('profiles')
          .select('venue_image_url, avatar_url');

        if (!profilesError && profiles) {
          for (const p of profiles) {
            if (p.venue_image_url) urls.push(p.venue_image_url);
            if (p.avatar_url) urls.push(p.avatar_url);
          }
        }

        // 3. League logos
        const { data: leagues, error: leaguesError } = await client
          .from('leagues')
          .select('logo_url')
          .not('logo_url', 'is', null);

        if (!leaguesError && leagues) {
          for (const l of leagues) {
            if (l.logo_url) urls.push(l.logo_url);
          }
        }

        return ok(urls);
      } catch (e: unknown) {
        return err('unexpected', e instanceof Error ? e.message : 'Failed to query referenced URLs');
      }
    },
  };
}
