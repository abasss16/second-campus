/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef } from 'react';
import { 
  X, Upload, Plus, AlertCircle, ArrowRight, CheckCircle2, 
  Image as ImageIcon, Loader2, Trash2, CloudUpload 
} from 'lucide-react';
import { Product, ProductCategory, ProductCondition, Profile } from '../types';
import { appStore } from '../lib/store';
import { supabase } from '../lib/supabase';

interface ProductFormModalProps {
  currentUser: Profile | null;
  productToEdit?: Product;
  onClose: () => void;
  onSuccess: (newProduct: Product) => void;
  onOpenAuth: () => void;
}

interface SelectedImageItem {
  id: string;
  file?: File;
  previewUrl: string;
  uploadedUrl?: string;
  isExisting?: boolean;
  fileName?: string;
}

const CATEGORY_OPTIONS: { id: ProductCategory; name: string }[] = [
  { id: 'buku', name: 'Buku & Alat Tulis' },
  { id: 'elektronik', name: 'Elektronik' },
  { id: 'fashion', name: 'Fashion' },
  { id: 'perlengkapan-kos', name: 'Perlengkapan Kos' },
  { id: 'peralatan-kuliah', name: 'Peralatan Kuliah' },
  { id: 'hobi-olahraga', name: 'Hobi & Olahraga' },
  { id: 'lainnya', name: 'Lainnya' },
];

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = (err) => reject(err);
    reader.readAsDataURL(file);
  });
}

export const ProductFormModal: React.FC<ProductFormModalProps> = ({
  currentUser,
  productToEdit,
  onClose,
  onSuccess,
  onOpenAuth,
}) => {
  const [name, setName] = useState(productToEdit?.name || '');
  const [description, setDescription] = useState(productToEdit?.description || '');
  const [category, setCategory] = useState<ProductCategory>(productToEdit?.category || 'buku');
  const [condition, setCondition] = useState<ProductCondition>(productToEdit?.condition || 'Baik');
  const [originalPrice, setOriginalPrice] = useState<number>(productToEdit?.original_price || 0);
  const [allowCod, setAllowCod] = useState<boolean>(productToEdit ? productToEdit.allow_cod : true);
  const [allowPickup, setAllowPickup] = useState<boolean>(productToEdit ? productToEdit.allow_pickup : true);
  const [allowDelivery, setAllowDelivery] = useState<boolean>(productToEdit ? productToEdit.allow_delivery : true);
  const [locationNote, setLocationNote] = useState<string>(productToEdit?.location_note || '');
  
  // Image files & preview state
  const [imageItems, setImageItems] = useState<SelectedImageItem[]>(() => {
    if (productToEdit && productToEdit.images && productToEdit.images.length > 0) {
      return productToEdit.images.map((url, idx) => ({
        id: `existing_${idx}_${Date.now()}`,
        previewUrl: url,
        uploadedUrl: url,
        isExisting: true,
        fileName: `Foto ${idx + 1}`,
      }));
    }
    return [];
  });

  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Uploading progress & status
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{
    current: number;
    total: number;
    percentage: number;
    message: string;
  }>({ current: 0, total: 0, percentage: 0, message: '' });

  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // File selection handler
  const handleFilesAdded = (files: FileList | File[]) => {
    const fileArray = Array.from(files).filter(f => f.type.startsWith('image/'));
    if (fileArray.length === 0) return;

    const newItems: SelectedImageItem[] = fileArray.map(file => ({
      id: `file_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`,
      file,
      previewUrl: URL.createObjectURL(file),
      fileName: file.name,
    }));

    setImageItems(prev => [...prev, ...newItems]);
    setErrorMessage(null);
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      handleFilesAdded(e.target.files);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFilesAdded(e.dataTransfer.files);
    }
  };

  const handleRemoveImage = (idToRemove: string) => {
    setImageItems(prev => {
      const itemToRemove = prev.find(i => i.id === idToRemove);
      if (itemToRemove && itemToRemove.file && itemToRemove.previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(itemToRemove.previewUrl);
      }
      return prev.filter(i => i.id !== idToRemove);
    });
  };

  // Submit Handler with Supabase Storage Integration
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      onOpenAuth();
      return;
    }

    if (!name.trim()) {
      setErrorMessage('Nama barang wajib diisi.');
      return;
    }

    if (!description.trim()) {
      setErrorMessage('Deskripsi barang wajib diisi.');
      return;
    }

    if (originalPrice <= 0 || !Number.isInteger(originalPrice)) {
      setErrorMessage('Harga harus berupa angka bulat positif dalam Rupiah.');
      return;
    }

    if (imageItems.length === 0) {
      setErrorMessage('Silakan unggah minimal 1 foto barang dari penyimpanan perangkat Anda.');
      return;
    }

    if (!allowCod && !allowPickup && !allowDelivery) {
      setErrorMessage('Pilih minimal satu metode penyerahan barang yang Anda izinkan.');
      return;
    }

    setErrorMessage(null);
    setIsUploading(true);

    try {
      const finalImageUrls: string[] = [];
      const totalCount = imageItems.length;

      for (let i = 0; i < imageItems.length; i++) {
        const item = imageItems[i];
        const progressPct = Math.round(((i + 1) / totalCount) * 100);
        setUploadProgress({
          current: i + 1,
          total: totalCount,
          percentage: progressPct,
          message: `Mengunggah gambar ${i + 1} dari ${totalCount}...`,
        });

        if (item.isExisting && item.uploadedUrl) {
          finalImageUrls.push(item.uploadedUrl);
        } else if (item.file) {
          let uploadedPublicUrl: string | null = null;

          // Attempt Supabase Storage Upload to bucket 'product-images'
          if (supabase) {
            try {
              const cleanName = item.file.name.replace(/[^a-zA-Z0-9.-]/g, '_');
              const filePath = `${currentUser.id}/${Date.now()}-${cleanName}`;

              const { data, error } = await supabase.storage
                .from('product-images')
                .upload(filePath, item.file, {
                  cacheControl: '3600',
                  upsert: true,
                });

              if (!error && data) {
                const { data: publicUrlData } = supabase.storage
                  .from('product-images')
                  .getPublicUrl(filePath);

                if (publicUrlData && publicUrlData.publicUrl) {
                  uploadedPublicUrl = publicUrlData.publicUrl;
                }
              } else if (error) {
                console.warn('[Supabase Storage] Storage upload warning:', error.message);
              }
            } catch (storageErr) {
              console.warn('[Supabase Storage] Storage call failed:', storageErr);
            }
          }

          // Fail-safe Fallback to Data URL if Supabase bucket isn't set up yet or fails
          if (!uploadedPublicUrl) {
            uploadedPublicUrl = await fileToDataUrl(item.file);
          }

          finalImageUrls.push(uploadedPublicUrl);
        }
      }

      const catObj = CATEGORY_OPTIONS.find(c => c.id === category);
      const catName = catObj ? catObj.name : 'Lainnya';

      if (productToEdit) {
        await appStore.updateProduct(productToEdit.id, {
          name: name.trim(),
          description: description.trim(),
          category,
          category_name: catName,
          condition,
          original_price: Math.round(originalPrice),
          images: finalImageUrls,
          allow_cod: allowCod,
          allow_pickup: allowPickup,
          allow_delivery: allowDelivery,
          location_note: locationNote.trim(),
        });
        const updated = appStore.getProductById(productToEdit.id);
        setIsUploading(false);
        if (updated) {
          onSuccess(updated);
        } else {
          throw new Error('Gagal memperbarui produk.');
        }
      } else {
        const created = await appStore.addProduct({
          name: name.trim(),
          description: description.trim(),
          category,
          category_name: catName,
          condition,
          original_price: Math.round(originalPrice),
          images: finalImageUrls,
          allow_cod: allowCod,
          allow_pickup: allowPickup,
          allow_delivery: allowDelivery,
          location_note: locationNote.trim(),
        });
        setIsUploading(false);
        if (created) {
          onSuccess(created);
        } else {
          throw new Error('Gagal menyimpan produk.');
        }
      }
    } catch (err: any) {
      setIsUploading(false);
      setErrorMessage(err.message || 'Gagal menyimpan produk.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/50 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 animate-in fade-in duration-200">
      <div className="relative bg-[#FAF6F0] border border-[#EFECE6] w-full max-w-2xl rounded-3xl shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        
        {/* Header */}
        <div className="bg-[#FAF6F0]/95 backdrop-blur-md px-6 py-4 border-b border-[#EFECE6] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-[#C5A880]/20 text-[#B8860B]">
              {productToEdit ? 'Edit Barang' : 'Jual Barang Bekas Kampus'}
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isUploading}
            className="w-8 h-8 rounded-full bg-white border border-[#EFECE6] flex items-center justify-center text-[#6B6560] hover:text-[#1A1818] hover:bg-[#FAF6F0] transition-colors disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="overflow-y-auto p-6 space-y-4">
          
          {errorMessage && (
            <div className="bg-red-50 border border-red-200 text-red-700 p-3 rounded-xl text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Uploading Progress Indicator */}
          {isUploading && (
            <div className="bg-[#C5A880]/15 border border-[#C5A880]/30 p-4 rounded-2xl space-y-2 animate-pulse">
              <div className="flex items-center justify-between text-xs font-bold text-[#B8860B]">
                <span className="flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{uploadProgress.message}</span>
                </span>
                <span>{uploadProgress.percentage}%</span>
              </div>
              <div className="w-full bg-[#E8E2D5] h-2.5 rounded-full overflow-hidden">
                <div
                  className="bg-[#B8860B] h-full transition-all duration-300 rounded-full"
                  style={{ width: `${uploadProgress.percentage}%` }}
                />
              </div>
              <p className="text-[11px] text-[#6B6560] text-center">
                Mohon tidak menutup modal saat proses pengungahan foto ke Supabase Storage berlangsung...
              </p>
            </div>
          )}

          {/* Nama Produk */}
          <div>
            <label className="block text-xs font-bold text-[#1A1818] mb-1">
              Nama Barang <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              disabled={isUploading}
              placeholder="Contoh: Buku , Sepatu"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full p-2.5 bg-white border border-[#EFECE6] rounded-xl text-xs text-[#1A1818] focus:outline-none focus:border-[#B8860B] disabled:opacity-60"
            />
          </div>

          {/* Kategori & Kondisi */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#1A1818] mb-1">
                Kategori <span className="text-red-500">*</span>
              </label>
              <select
                disabled={isUploading}
                value={category}
                onChange={(e) => setCategory(e.target.value as ProductCategory)}
                className="w-full p-2.5 bg-white border border-[#EFECE6] rounded-xl text-xs text-[#1A1818] focus:outline-none focus:border-[#B8860B] disabled:opacity-60"
              >
                {CATEGORY_OPTIONS.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#1A1818] mb-1">
                Kondisi Barang <span className="text-red-500">*</span>
              </label>
              <select
                disabled={isUploading}
                value={condition}
                onChange={(e) => setCondition(e.target.value as ProductCondition)}
                className="w-full p-2.5 bg-white border border-[#EFECE6] rounded-xl text-xs text-[#1A1818] focus:outline-none focus:border-[#B8860B] disabled:opacity-60"
              >
                <option value="Baru">Baru (Belum pernah dipakai)</option>
                <option value="Seperti Baru">Seperti Baru (Mulus 95%+)</option>
                <option value="Baik">Baik (Berfungsi normal, lecet wajar)</option>
                <option value="Cukup">Cukup (Layak pakai, ada tanda pemakaian)</option>
              </select>
            </div>
          </div>

          {/* Harga Awal */}
          <div>
            <label className="block text-xs font-bold text-[#1A1818] mb-1">
              Harga Jual (Rp) <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-[#6B6560]">Rp</span>
              <input
                type="number"
                min="1000"
                step="500"
                required
                disabled={isUploading}
                value={originalPrice}
                onChange={(e) => setOriginalPrice(Number(e.target.value))}
                className="w-full pl-10 pr-4 py-2.5 bg-white border border-[#EFECE6] rounded-xl text-sm font-bold text-[#B8860B] focus:outline-none focus:border-[#B8860B] disabled:opacity-60"
              />
            </div>
            <p className="text-[11px] text-[#6B6560] mt-1">
              Komisi platform Second Campus otomatis terhitung secara bertingkat saat barang terjual.
            </p>
          </div>

          {/* Deskripsi */}
          <div>
            <label className="block text-xs font-bold text-[#1A1818] mb-1">
              Deskripsi Barang <span className="text-red-500">*</span>
            </label>
            <textarea
              required
              rows={3}
              disabled={isUploading}
              placeholder="Ceritakan kondisi detail barang, alasan dijual, kelengkapan minus jika ada..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full p-2.5 bg-white border border-[#EFECE6] rounded-xl text-xs text-[#1A1818] focus:outline-none focus:border-[#B8860B] leading-relaxed disabled:opacity-60"
            />
          </div>

          {/* Foto Produk: Glassmorphism Dropzone Upload Box & Thumbnail Previews */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-bold text-[#1A1818]">
                Unggah Foto Barang <span className="text-red-500">*</span>
              </label>
              <span className="text-[11px] text-[#6B6560] font-medium">
                {imageItems.length} foto terpilih
              </span>
            </div>

            {/* Hidden File Input */}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              disabled={isUploading}
              onChange={handleFileInputChange}
              className="hidden"
            />

            {/* Glassmorphism Dropzone Area */}
            <div
              onClick={() => !isUploading && fileInputRef.current?.click()}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              className={`bg-white/80 backdrop-blur-md border-2 border-dashed transition-all rounded-2xl p-5 text-center cursor-pointer group relative overflow-hidden ${
                isDragOver 
                  ? 'border-[#B8860B] bg-[#C5A880]/20 scale-[1.01]' 
                  : 'border-[#C5A880]/40 hover:border-[#B8860B] hover:bg-[#C5A880]/15'
              } ${isUploading ? 'pointer-events-none opacity-60' : ''}`}
            >
              <div className="flex flex-col items-center justify-center space-y-2">
                <div className="w-12 h-12 rounded-2xl bg-[#C5A880]/20 text-[#B8860B] flex items-center justify-center shadow-xs group-hover:scale-110 transition-transform">
                  <CloudUpload className="w-6 h-6" />
                </div>
                <div>
                  <p className="font-bold text-xs text-[#1A1818]">
                    Pilih File Foto dari Perangkat (HP / Laptop)
                  </p>
                  <p className="text-[11px] text-[#6B6560] mt-0.5">
                    Klik di sini atau seret file gambar langsung (PNG, JPG, WEBP, HEIC)
                  </p>
                </div>
              </div>
            </div>

            {/* Preview Gambar Grid dengan tombol Hapus */}
            {imageItems.length > 0 && (
              <div className="mt-3">
                <p className="text-[11px] font-semibold text-[#6B6560] mb-2">
                  Pratinjau Foto ({imageItems.length}):
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {imageItems.map((item, idx) => (
                    <div
                      key={item.id}
                      className="relative group/thumb rounded-2xl overflow-hidden border border-[#EFECE6] bg-white shadow-xs aspect-square flex items-center justify-center"
                    >
                      <img
                        src={item.previewUrl}
                        alt={`Pratinjau foto ${idx + 1}`}
                        className="w-full h-full object-cover"
                      />

                      {/* Tag Foto Utama */}
                      {idx === 0 && (
                        <span className="absolute top-1.5 left-1.5 bg-[#B8860B] text-white text-[9px] font-bold px-1.5 py-0.5 rounded-md shadow-xs">
                          Foto Utama
                        </span>
                      )}

                      {/* Tombol Hapus Foto */}
                      <button
                        type="button"
                        disabled={isUploading}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleRemoveImage(item.id);
                        }}
                        className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-red-500/80 hover:bg-red-600 text-white flex items-center justify-center transition-colors shadow-md cursor-pointer disabled:opacity-50"
                        title="Hapus foto dari daftar"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>

                      {/* Nama File */}
                      <span className="absolute bottom-1 left-1 right-1 text-[9px] text-white bg-black/60 px-1.5 py-0.5 rounded-md backdrop-blur-xs truncate text-center">
                        {item.fileName || `Foto ${idx + 1}`}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Opsi Distribusi yang Diizinkan */}
          <div className="bg-white/90 p-3.5 rounded-2xl border border-[#EFECE6] space-y-2 shadow-xs">
            <label className="block text-xs font-bold text-[#1A1818]">
              Metode Penyerahan yang Anda Sediakan:
            </label>
            <div className="grid grid-cols-3 gap-2 text-xs">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={isUploading}
                  checked={allowCod}
                  onChange={(e) => setAllowCod(e.target.checked)}
                  className="accent-[#B8860B]"
                />
                <span className="text-[#1A1818]">COD Langsung</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={isUploading}
                  checked={allowPickup}
                  onChange={(e) => setAllowPickup(e.target.checked)}
                  className="accent-[#B8860B]"
                />
                <span className="text-[#1A1818]">Titip di Hub SC</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={isUploading}
                  checked={allowDelivery}
                  onChange={(e) => setAllowDelivery(e.target.checked)}
                  className="accent-[#B8860B]"
                />
                <span className="text-[#1A1818]">Kurir Kampus</span>
              </label>
            </div>

            <div className="pt-2">
              <label className="block text-[11px] text-[#6B6560] mb-1">
                Catatan Lokasi / Spot Favorit Anda:
              </label>
              <input
                type="text"
                disabled={isUploading}
                value={locationNote}
                onChange={(e) => setLocationNote(e.target.value)}
                placeholder="Contoh: Lobby FTS"
                className="w-full p-2 bg-[#FAF6F0] border border-[#EFECE6] rounded-xl text-xs text-[#1A1818] focus:outline-none focus:border-[#B8860B] disabled:opacity-60"
              />
            </div>
          </div>

          {/* Submit Button */}
          <div className="pt-2">
            <button
              type="submit"
              disabled={isUploading}
              className="w-full py-3.5 rounded-full bg-[#C5A880] hover:bg-[#B8860B] text-white font-semibold text-sm transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {isUploading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Mengunggah Foto & Menyimpan...</span>
                </>
              ) : (
                <>
                  <span>{productToEdit ? 'Simpan Perubahan' : 'Tayangkan Barang Sekarang'}</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </div>

        </form>

      </div>
    </div>
  );
};

