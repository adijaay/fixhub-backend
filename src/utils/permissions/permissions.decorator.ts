import { SetMetadata } from '@nestjs/common';

/**
 * Decorator untuk menentukan izin (module dan aksi) yang dibutuhkan
 * @param module - Nama modul (e.g., 'users', 'posts')
 * @param action - Aksi yang diizinkan (e.g., 'c', 'r', 'u', 'd')
 */

export const PERMISSION_KEY = 'permission';
export const Permission = (module: string, action: string) =>
  SetMetadata(PERMISSION_KEY, { module, action });
