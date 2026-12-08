import React, { useRef, useState } from 'react';
import { ImagePlus, Trash2, ArrowUp, ArrowDown, FileText } from 'lucide-react';
import type { UploadedImage } from '../types/exam';
import { processUploadedImageFile } from '../utils/imageUtils';

interface SourceUploaderProps {
  images: UploadedImage[];
  onChangeImages: (images: UploadedImage[]) => void;
  topicFocus: string;
  onChangeTopicFocus: (val: string) => void;
}

export const SourceUploader: React.FC<SourceUploaderProps> = ({
  images,
  onChangeImages,
  topicFocus,
  onChangeTopicFocus,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const handleFiles = async (files: FileList | File[]) => {
    const fileArray = Array.from(files).filter((f) => f.type.startsWith('image/'));
    if (fileArray.length === 0) {
      setUploadError('Please select valid image files (JPG, PNG, WEBP).');
      return;
    }
    setUploadError(null);
    setIsProcessing(true);
    try {
      const processed = await Promise.all(fileArray.map(processUploadedImageFile));
      onChangeImages([...images, ...processed]);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Failed to process image.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files?.length) {
      handleFiles(e.dataTransfer.files);
    }
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    const files: File[] = [];
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) files.push(file);
      }
    }
    if (files.length > 0) {
      e.preventDefault();
      handleFiles(files);
    }
  };

  const updateNote = (id: string, note: string) => {
    onChangeImages(images.map((img) => (img.id === id ? { ...img, note } : img)));
  };

  const removeImage = (id: string) => {
    onChangeImages(images.filter((img) => img.id !== id));
  };

  const moveImage = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= images.length) return;
    const next = [...images];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    onChangeImages(next);
  };

  return (
    <div className="space-y-6" onPaste={handlePaste}>
      <div>
        <div className="flex items-baseline justify-between mb-2">
          <h2 className="text-base font-semibold text-slate-900">
            Study Material Photos
          </h2>
          <span className="text-xs text-slate-500 font-mono-tabular">
            {images.length} {images.length === 1 ? 'page' : 'pages'} attached
          </span>
        </div>
        <p className="text-sm text-slate-600 mb-4 leading-relaxed">
          Upload photos of textbook pages, handwritten notes, formulas, or worksheets.
          You can also paste screenshots directly here.
        </p>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => {
            if (e.target.files?.length) {
              handleFiles(e.target.files);
              e.target.value = '';
            }
          }}
        />

        <div
          role="button"
          tabIndex={0}
          onClick={() => fileInputRef.current?.click()}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              fileInputRef.current?.click();
            }
          }}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`border border-dashed rounded-lg p-6 text-center cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-[#1D4ED8] ${
            isDragging
              ? 'border-[#1D4ED8] bg-[#EFF6FF]'
              : 'border-slate-300 bg-slate-50/70 hover:border-[#1D4ED8]/70 hover:bg-[#EFF6FF]/40'
          }`}
        >
          <div className="mx-auto w-10 h-10 rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] flex items-center justify-center mb-3 text-[#1D4ED8]">
            <ImagePlus className="w-5 h-5" />
          </div>
          <p className="text-sm font-medium text-slate-900">
            {isProcessing ? 'Optimizing uploaded photos...' : 'Click to upload or drag & drop images'}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Supports multiple JPG, PNG, WEBP photos · Ctrl+V to paste from clipboard
          </p>
        </div>

        {uploadError && (
          <p className="mt-2 text-xs text-red-700 font-medium">{uploadError}</p>
        )}
      </div>

      {images.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between border-b border-slate-200 pb-2">
            <span className="text-xs font-semibold text-slate-700">
              Uploaded Pages
            </span>
            <button
              type="button"
              onClick={() => onChangeImages([])}
              className="text-xs text-slate-500 hover:text-red-700 transition-colors whitespace-nowrap shrink-0"
            >
              Clear all
            </button>
          </div>

          <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg bg-white">
            {images.map((img, idx) => (
              <div key={img.id} className="p-3 flex items-start gap-3">
                <img
                  src={img.previewUrl}
                  alt={img.name || `Source page ${idx + 1}`}
                  className="w-16 h-20 object-cover rounded border border-slate-200 bg-slate-100 shrink-0"
                />
                <div className="flex-1 min-w-0 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs text-slate-700 font-medium truncate">
                      Page {idx + 1} · {img.name}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => moveImage(idx, -1)}
                        disabled={idx === 0}
                        aria-label="Move page up"
                        className="p-1.5 rounded text-slate-500 hover:text-[#1D4ED8] hover:bg-slate-100 disabled:opacity-30 transition-colors"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveImage(idx, 1)}
                        disabled={idx === images.length - 1}
                        aria-label="Move page down"
                        className="p-1.5 rounded text-slate-500 hover:text-[#1D4ED8] hover:bg-slate-100 disabled:opacity-30 transition-colors"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeImage(img.id)}
                        aria-label="Remove page"
                        className="p-1.5 rounded text-slate-500 hover:text-red-700 hover:bg-red-50 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <input
                    type="text"
                    value={img.note}
                    onChange={(e) => updateNote(img.id, e.target.value)}
                    placeholder="Optional focus note (e.g., Make numericals from this page)"
                    className="w-full text-xs px-2.5 py-1.5 rounded border border-slate-200 bg-slate-50 text-slate-900 placeholder:text-slate-400 focus:bg-white"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="pt-2 border-t border-slate-200">
        <label
          htmlFor="topic-focus-input"
          className="flex items-center gap-2 text-xs font-semibold text-slate-800 mb-1.5"
        >
          <FileText className="w-3.5 h-3.5 text-[#1D4ED8]" />
          Additional Instructions / Topic Focus (Optional)
        </label>
        <textarea
          id="topic-focus-input"
          rows={3}
          value={topicFocus}
          onChange={(e) => onChangeTopicFocus(e.target.value)}
          placeholder="e.g., Focus more on Newton's laws and numericals, skip historical dates, include at least 2 application-based questions..."
          className="w-full text-sm px-3 py-2 rounded-lg border border-slate-200 bg-white text-slate-900 placeholder:text-slate-400 resize-y"
        />
      </div>
    </div>
  );
};
