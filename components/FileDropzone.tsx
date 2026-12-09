import React, { useCallback, useState } from 'react';
import { Upload, X } from 'lucide-react';
import { Button } from './Button';
import styles from './FileDropzone.module.css';

export interface FileDropzoneProps {
  className?: string;
  accept?: string;
  maxFiles?: number;
  maxSize?: number; // in bytes
  onFilesSelected?: (files: File[]) => void;
  disabled?: boolean;
  icon?: React.ReactNode;
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
}

export const FileDropzone: React.FC<FileDropzoneProps> = ({
  className = '',
  accept,
  maxFiles = 1,
  maxSize,
  onFilesSelected,
  disabled = false,
  icon = <Upload size={48} />,
  title = "Click to upload or drag and drop",
  subtitle,
}) => {
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const handleDrag = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    
    if (disabled) return;
    
    if (e.type === "dragenter" || e.type === "dragover") {
      setIsDragging(true);
    } else if (e.type === "dragleave") {
      setIsDragging(false);
    }
  }, [disabled]);

  const validateFiles = useCallback((fileList: FileList | null): File[] => {
    if (!fileList) return [];
    
    const files = Array.from(fileList);
    
    if (files.length > maxFiles) {
      setError(`Maximum ${maxFiles} file${maxFiles === 1 ? '' : 's'} allowed`);
      return [];
    }

    if (accept) {
      const acceptedTypes = accept.split(',').map(type => type.trim());
      const imageExtensions = /\\.(png|jpe?g|webp|gif|bmp|avif|heic|heif|tif?f)$/i;
      const invalidFiles = files.filter(file =>
        !acceptedTypes.some(type => {
          if (type.startsWith('.')) return file.name.toLowerCase().endsWith(type.toLowerCase());
          if (type === "image/*") return file.type.startsWith("image/") || imageExtensions.test(file.name);
          if (type === "application/pdf") return file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
          if (type === "*/*") return true;
          return file.type.match(new RegExp(type.replace('*', '.*')));
        })
      );
      
      if (invalidFiles.length > 0) {
        setError(`Invalid file type. Accepted: ${accept}`);
        return [];
      }
    }

    if (maxSize) {
      const oversizedFiles = files.filter(file => file.size > maxSize);
      if (oversizedFiles.length > 0) {
        setError(`File size exceeds ${Math.round(maxSize/1024/1024)}MB limit`);
        return [];
      }
    }

    setError(null);
    return files;
  }, [accept, maxFiles, maxSize]);

  // Snapshot file bytes immediately while Android's document-picker permission is active.
  const snapshotFiles = useCallback(async (files: File[]) => {
    try {
      const copies = await Promise.all(files.map(async file => {
        const bytes = await file.arrayBuffer();
        if (!bytes.byteLength) throw new Error(`File ${file.name} kosong atau tidak dapat dibaca.`);
        return new File([bytes], file.name, { type: file.type, lastModified: file.lastModified });
      }));
      onFilesSelected?.(copies);
    } catch (cause) {
      console.error("[Qualified Zone] File snapshot failed:", cause);
      setError("File tidak dapat dibaca dari penyimpanan perangkat. Pilih ulang file dari folder Download atau Galeri, lalu coba lagi.");
    }
  }, [onFilesSelected]);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    
    if (disabled) return;
    
    setIsDragging(false);
    
    const files = validateFiles(e.dataTransfer.files);
    if (files.length > 0) void snapshotFiles(files);
  }, [disabled, validateFiles, snapshotFiles]);

  const handleFileInput = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    if (disabled) return;
    
    const files = validateFiles(e.target.files);
    if (files.length > 0) void snapshotFiles(files);
    // Clear after selection, not on click, so Android can finish resolving the picker handle.
    e.currentTarget.value = "";
  }, [disabled, validateFiles, snapshotFiles]);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  const defaultSubtitle = (accept || maxFiles > 1) && (
    <>
      {accept && `Accepted types: ${accept}`}
      {maxFiles > 1 && ` (Up to ${maxFiles} files)`}
    </>
  );

  return (
    <div className={`${styles.container} ${className ?? ""}`}>
      <label
        className={`
          ${styles.dropzone}
          ${isDragging ? styles.dragging : ''}
          ${disabled ? styles.disabled : ''}
        `}
        onDragEnter={handleDrag}
        onDragLeave={handleDrag}
        onDragOver={handleDrag}
        onDrop={handleDrop}
      >
        <input
          type="file"
          onChange={handleFileInput}
          accept={accept}
          multiple={maxFiles > 1}
          disabled={disabled}
          aria-label="File upload"
        />
        
        <span className={styles.icon}>{icon}</span>
        <span className={styles.title}>{title}</span>
        {(subtitle || defaultSubtitle) && (
          <span className={styles.subtitle}>{subtitle || defaultSubtitle}</span>
        )}
      </label>

      {error && (
        <div className={styles.error} role="alert">
          <span>{error}</span>
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={clearError}
            aria-label="Clear error"
          >
            <X size={16} />
          </Button>
        </div>
      )}
    </div>
  );
};

