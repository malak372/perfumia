import {
  BadRequestException,
  Injectable,
} from '@nestjs/common';

import { SupabaseService } from '../supabase/supabase.service.js';

/**
 * Provides shared file-storage operations through Supabase Storage, including upload, deletion, signed URLs, and public URLs.
 *
 * @author Malak
 */
@Injectable()
export class StorageService {
  constructor(
    private readonly supabase: SupabaseService,
  ) {}

  /**
   * Uploads binary content to the configured Supabase Storage bucket.
   */
  async uploadFile(params: {
    bucket: string;
    path: string;
    buffer: Buffer;
    contentType: string;
    upsert?: boolean;
  }) {
    const {
      bucket,
      path,
      buffer,
      contentType,
      upsert = false,
    } = params;

    const {
      data,
      error,
    } =
      await this.supabase.adminClient
        .storage
        .from(bucket)
        .upload(
          path,
          buffer,
          {
            contentType,
            upsert,
          },
        );

    if (error) {
      throw new BadRequestException(
        error.message,
      );
    }

    return data;
  }

  /**
   * Removes a stored object from Supabase Storage.
   */
  async removeFile(
    bucket: string,
    path: string,
  ) {
    const {
      data,
      error,
    } =
      await this.supabase.adminClient
        .storage
        .from(bucket)
        .remove([
          path,
        ]);

    if (error) {
      throw new BadRequestException(
        error.message,
      );
    }

    return data;
  }

  /**
   * Creates a temporary signed URL for a private stored object.
   */
  async createSignedUrl(
    bucket: string,
    path: string,
    expiresIn = 3600,
  ) {
    const {
      data,
      error,
    } =
      await this.supabase.adminClient
        .storage
        .from(bucket)
        .createSignedUrl(
          path,
          expiresIn,
        );

    if (error) {
      throw new BadRequestException(
        error.message,
      );
    }

    return data;
  }

  /**
   * Returns the public URL for an object stored in a public bucket.
   */
  getPublicUrl(
    bucket: string,
    path: string,
  ) {
    const {
      data,
    } =
      this.supabase.adminClient
        .storage
        .from(bucket)
        .getPublicUrl(path);

    return data;
  }
}