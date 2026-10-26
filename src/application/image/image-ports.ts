import { Result } from '@/lib/result';

export interface StoredImageItem {
  name: string;
  path: string;
  createdAt?: string;
  metadata?: Record<string, unknown>;
}

export interface ImageStoragePort {
  uploadImage(params: {
    bucket: string;
    path: string;
    fileBuffer: ArrayBuffer | Uint8Array;
    contentType: string;
  }): Promise<Result<{ publicUrl: string; path: string }>>;

  deleteImage(params: {
    bucket: string;
    path: string;
  }): Promise<Result<void>>;

  deleteImages(params: {
    bucket: string;
    paths: string[];
  }): Promise<Result<{ deletedCount: number }>>;

  listImages(params: {
    bucket: string;
    prefix?: string;
  }): Promise<Result<StoredImageItem[]>>;

  getPublicUrl(params: {
    bucket: string;
    path: string;
  }): string;
}

export interface ImageReferenceLookupPort {
  /**
   * Retrieves all active image URLs stored in the database across clubs, profiles, and leagues.
   */
  getAllReferencedImageUrls(): Promise<Result<string[]>>;
}
