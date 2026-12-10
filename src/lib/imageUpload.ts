/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { supabase, isSupabaseConfigured } from './supabase';

export interface ProcessedImage {
  blob: Blob;
  dataUrl: string;
}

export async function compressImageToJpeg(
  file: File,
  maxDimension = 1200,
  quality = 0.82
): Promise<ProcessedImage> {
  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = (err) => reject(err);
    reader.readAsDataURL(file);
  });

  // Load into Image element to resize and re-encode as compact JPEG
  return new Promise<ProcessedImage>((resolve) => {
    const img = new Image();
    img.onload = () => {
      let { width, height } = img;
      if (width > maxDimension || height > maxDimension) {
        if (width >= height) {
          height = Math.round((height * maxDimension) / width);
          width = maxDimension;
        } else {
          width = Math.round((width * maxDimension) / height);
          height = maxDimension;
        }
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve({ blob: file, dataUrl: rawDataUrl });
        return;
      }

      ctx.drawImage(img, 0, 0, width, height);
      const compressedDataUrl = canvas.toDataURL('image/jpeg', quality);
      canvas.toBlob(
        (blob) => {
          resolve({
            blob: blob || file,
            dataUrl: compressedDataUrl,
          });
        },
        'image/jpeg',
        quality
      );
    };
    img.onerror = () => {
      resolve({ blob: file, dataUrl: rawDataUrl });
    };
    img.src = rawDataUrl;
  });
}

export async function uploadImageWithFallback(
  file: File,
  folderOwnerId: string,
  subFolder = 'items'
): Promise<{ url: string; usedStorage: boolean; storageError?: string }> {
  const processed = await compressImageToJpeg(file, 1200, 0.82);

  if (isSupabaseConfigured && supabase) {
    try {
      const { data: authData } = await supabase.auth.getUser();
      const effectiveOwnerId = authData?.user?.id || folderOwnerId;
      const cleanBase = file.name.replace(/\.[^/.]+$/, '').replace(/[^a-zA-Z0-9-_]/g, '_').slice(0, 40) || 'photo';
      const filePath = `${effectiveOwnerId}/${subFolder}/${Date.now()}-${Math.random().toString(36).slice(2, 7)}-${cleanBase}.jpg`;

      const { data, error } = await supabase.storage
        .from('product-images')
        .upload(filePath, processed.blob, {
          contentType: 'image/jpeg',
          cacheControl: '3600',
          upsert: false,
        });

      if (!error && data) {
        const { data: publicUrlData } = supabase.storage
          .from('product-images')
          .getPublicUrl(filePath);

        if (publicUrlData?.publicUrl) {
          return { url: publicUrlData.publicUrl, usedStorage: true };
        }
      } else if (error) {
        console.warn('[Supabase Storage] Upload warning:', error.message);
        return {
          url: processed.dataUrl,
          usedStorage: false,
          storageError: error.message,
        };
      }
    } catch (err: any) {
      console.warn('[Supabase Storage] Upload exception:', err?.message || err);
      return {
        url: processed.dataUrl,
        usedStorage: false,
        storageError: err?.message || 'Storage upload failed',
      };
    }
  }

  return { url: processed.dataUrl, usedStorage: false };
}
