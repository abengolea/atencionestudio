'use client';

import { useState, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Paperclip, X, FileText, Image, Loader2 } from 'lucide-react';

type FileUploadProps = {
  leadId: string;
  onUploadComplete?: (file: { name: string; url: string; type: string }) => void;
  disabled?: boolean;
};

const ALLOWED_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/jpg'];
const MAX_SIZE = 10 * 1024 * 1024; // 10MB

export function FileUpload({ leadId, onUploadComplete, disabled }: FileUploadProps) {
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);

    if (!ALLOWED_TYPES.includes(file.type)) {
      setError('Solo se aceptan archivos PDF, JPG y PNG.');
      return;
    }

    if (file.size > MAX_SIZE) {
      setError('El archivo no puede superar los 10MB.');
      return;
    }

    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append('leadId', leadId);
      formData.append('file', file);

      const response = await fetch('/api/intake/upload', {
        method: 'POST',
        body: formData,
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.error || 'Error al subir el archivo.');
        return;
      }

      onUploadComplete?.(data.file);
    } catch {
      setError('Error de conexión al subir el archivo.');
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  return (
    <div className="relative">
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.jpg,.jpeg,.png"
        onChange={handleFileSelect}
        className="hidden"
        disabled={disabled || isUploading}
      />
      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={() => fileInputRef.current?.click()}
        disabled={disabled || isUploading}
        title="Adjuntar archivo (PDF, JPG, PNG - máx 10MB)"
      >
        {isUploading ? (
          <Loader2 className="h-5 w-5 animate-spin" />
        ) : (
          <Paperclip className="h-5 w-5" />
        )}
      </Button>
      {error && (
        <div className="absolute bottom-full left-0 mb-2 bg-destructive text-destructive-foreground text-xs rounded-md px-3 py-2 whitespace-nowrap">
          {error}
          <button
            onClick={() => setError(null)}
            className="ml-2 hover:opacity-75"
          >
            <X size={12} />
          </button>
        </div>
      )}
    </div>
  );
}
