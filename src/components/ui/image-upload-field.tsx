'use client';

import React, { useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { ImageIcon, Trash2, Upload, AlertCircle } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import {
  validateImageFileMetadata,
  MAX_IMAGE_SIZE_BYTES,
} from '@/domain/image/image-rules';

export interface ImageUploadFieldProps {
  id?: string;
  label?: string;
  helperText?: string;
  value?: string | null;
  fileInputName?: string;
  urlInputName?: string;
  removeInputName?: string;
  aspectRatio?: 'square' | 'video';
  cropShape?: 'square' | 'rounded-full';
  onChange?: (file: File | null, previewUrl: string | null) => void;
  onRemove?: () => void;
  disabled?: boolean;
}

export function ImageUploadField({
  id = 'image-upload',
  label,
  helperText,
  value,
  fileInputName = 'imageFile',
  urlInputName = 'imageUrl',
  removeInputName = 'removeImage',
  aspectRatio = 'square',
  cropShape = 'square',
  onChange,
  onRemove,
  disabled = false,
}: ImageUploadFieldProps) {
  const t = useTranslations('ImageUpload');
  const inputRef = useRef<HTMLInputElement>(null);

  const [previewUrl, setPreviewUrl] = useState<string | null>(value ?? null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isRemoved, setIsRemoved] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState<boolean>(false);

  const handleFile = (file: File) => {
    setError(null);

    const validation = validateImageFileMetadata(
      {
        size: file.size,
        mimeType: file.type,
        name: file.name,
      },
      MAX_IMAGE_SIZE_BYTES
    );

    if (!validation.ok) {
      if (validation.error.message === 'file_too_large') {
        setError(t('fileTooLarge'));
      } else if (validation.error.message === 'invalid_file_type') {
        setError(t('invalidFileType'));
      } else {
        setError(t('uploadError'));
      }
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    setSelectedFile(file);
    setPreviewUrl(objectUrl);
    setIsRemoved(false);
    onChange?.(file, objectUrl);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      handleFile(file);
    }
  };

  const handleRemove = (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    if (previewUrl && previewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(previewUrl);
    }
    setPreviewUrl(null);
    setSelectedFile(null);
    setIsRemoved(true);
    setError(null);
    if (inputRef.current) {
      inputRef.current.value = '';
    }
    onChange?.(null, null);
    onRemove?.();
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    if (!disabled) setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (disabled) return;
    const file = e.dataTransfer.files?.[0];
    if (file) {
      handleFile(file);
    }
  };

  const triggerBrowse = () => {
    if (!disabled && inputRef.current) {
      inputRef.current.click();
    }
  };

  return (
    <div className="flex flex-col gap-2 w-full">
      {label && (
        <Label htmlFor={id} className="text-xs font-semibold text-foreground">
          {label}
        </Label>
      )}

      {/* Hidden file input for native form submission */}
      <input
        ref={inputRef}
        id={id}
        name={fileInputName}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        className="hidden"
        disabled={disabled}
        onChange={handleInputChange}
      />

      {/* Hidden form fields tracking removal and raw fallback URL */}
      <input
        type="hidden"
        name={removeInputName}
        value={isRemoved ? 'true' : 'false'}
      />
      <input
        type="hidden"
        name={urlInputName}
        value={!isRemoved && !selectedFile && previewUrl ? previewUrl : ''}
      />

      {previewUrl ? (
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 p-4 rounded-2xl border border-border/40 bg-card/40 backdrop-blur-[2px]">
          {/* Image Thumbnail */}
          <div
            className={`relative shrink-0 overflow-hidden border border-border/60 bg-muted/20 ${
              cropShape === 'rounded-full' ? 'rounded-full' : 'rounded-xl'
            } ${
              aspectRatio === 'video'
                ? 'w-full sm:w-44 aspect-video'
                : 'size-20 sm:size-24'
            }`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={previewUrl}
              alt={label || 'Uploaded preview'}
              className="size-full object-cover"
            />
          </div>

          {/* Action Clearance Controls */}
          <div className="flex flex-col gap-2 min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={triggerBrowse}
                disabled={disabled}
                className="h-9 px-3 text-xs font-semibold rounded-xl border-border/60 hover:bg-muted/30 shadow-xs gap-1.5"
              >
                <Upload className="size-3.5 text-muted-foreground" />
                <span>{t('changeImage')}</span>
              </Button>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleRemove}
                disabled={disabled}
                className="h-9 px-3 text-xs font-semibold rounded-xl border-border/60 text-destructive hover:bg-destructive/10 hover:border-destructive/30 shadow-xs gap-1.5"
              >
                <Trash2 className="size-3.5 text-destructive" />
                <span>{t('removeImage')}</span>
              </Button>
            </div>

            <span className="text-[11px] text-muted-foreground">
              {helperText || t('limitsHint')}
            </span>
          </div>
        </div>
      ) : (
        /* Empty / Upload Dropzone State */
        <div
          role="button"
          tabIndex={0}
          onClick={triggerBrowse}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              triggerBrowse();
            }
          }}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`flex flex-col items-center justify-center gap-2.5 p-6 rounded-2xl border border-dashed transition-all cursor-pointer select-none text-center ${
            isDragging
              ? 'border-primary bg-primary/10'
              : 'border-border/60 hover:border-border hover:bg-muted/15 bg-card/30'
          } ${disabled ? 'opacity-50 pointer-events-none' : ''}`}
        >
          <ImageIcon className="size-7 text-muted-foreground" />

          <div className="flex flex-col gap-0.5">
            <span className="text-xs sm:text-sm font-semibold text-foreground">
              {t('uploadTitle')}
            </span>
            <span className="text-[11px] text-muted-foreground">
              {helperText || t('uploadSubtitle')}
            </span>
          </div>
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 p-2.5 rounded-xl bg-destructive/10 border border-destructive/30 text-destructive text-xs font-semibold">
          <AlertCircle className="size-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
}
