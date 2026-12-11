import React, { useRef, useState } from 'react';
import {
  CheckCircle2,
  FileDown,
  ImagePlus,
  ListChecks,
  RotateCcw,
  Trash2,
  XCircle,
} from 'lucide-react';
import type {
  DifficultyLevel,
  GeneratedMcqQuiz,
  McqQuizConfig,
  PaperLanguage,
  UploadedImage,
} from '../types/exam';
import { processUploadedImageFile } from '../utils/imageUtils';
import { computeMcqQuizSummary } from '../utils/quizScoring';

interface McqQuizPanelProps {
  quizConfig: McqQuizConfig;
  onChangeQuizConfig: React.Dispatch<React.SetStateAction<McqQuizConfig>>;
  images: UploadedImage[];
  onChangeImages: (images: UploadedImage[]) => void;
  quiz: GeneratedMcqQuiz | null;
  answers: Record<string, number>;
  onJumpToQuestion: (questionId: string) => void;
  onFinishQuiz: () => void;
  onResetQuiz: () => void;
  onDownloadPdf: (mode: 'questions' | 'with_key') => void;
}

const PRESET_COUNTS = [5, 10, 15, 20, 30];
const DIFFICULTIES: DifficultyLevel[] = ['Easy', 'Balanced', 'Challenging', 'Board Standard'];
const LANGUAGES: PaperLanguage[] = ['English', 'Hindi', 'Bilingual (English + Hindi)'];

export const McqQuizPanel: React.FC<McqQuizPanelProps> = ({
  quizConfig,
  onChangeQuizConfig,
  images,
  onChangeImages,
  quiz,
  answers,
  onJumpToQuestion,
  onFinishQuiz,
  onResetQuiz,
  onDownloadPdf,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const summary = quiz ? computeMcqQuizSummary(quiz, answers) : null;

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
      void handleFiles(files);
    }
  };

  const updateCount = (raw: number) => {
    const clamped = Math.min(50, Math.max(1, Math.round(Number.isFinite(raw) ? raw : 1)));
    onChangeQuizConfig((prev) => ({ ...prev, questionCount: clamped }));
  };

  return (
    <div className="space-y-6" onPaste={handlePaste}>
      <div>
        <div className="flex items-baseline justify-between mb-1.5">
          <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
            <ListChecks className="w-4 h-4 text-[#0F766E]" />
            Interactive MCQ Quiz Builder
          </h2>
          <span className="text-xs text-slate-500 font-mono-tabular">1–50 MCQs</span>
        </div>
        <p className="text-sm text-slate-600 leading-relaxed">
          Choose any custom number of MCQs, click options for instant scoring, view final remarks,
          and download a printable PDF.
        </p>
      </div>

      {/* Live Quiz Navigator when quiz exists */}
      {quiz && summary && (
        <div className="rounded-xl border border-[#99F6E4] bg-[#F0FDFA] p-4 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-[#0F766E]">
                Live Quiz Score
              </div>
              <div className="text-lg font-bold text-slate-900 font-mono-tabular">
                {summary.score} / {summary.totalMarks}{' '}
                <span className="text-xs font-medium text-slate-600">
                  ({summary.percentage}%)
                </span>
              </div>
            </div>
            <div className="text-right text-xs font-mono-tabular text-slate-700 space-y-0.5">
              <div className="flex items-center justify-end gap-1.5 text-[#0F766E] font-semibold">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{summary.correct} Correct</span>
              </div>
              <div className="flex items-center justify-end gap-1.5 text-red-700 font-medium">
                <XCircle className="w-3.5 h-3.5" />
                <span>{summary.wrong} Wrong</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-6 sm:grid-cols-8 gap-1.5">
            {quiz.questions.map((q) => {
              const picked = answers[q.id];
              const isAnswered = typeof picked === 'number';
              const isRight = isAnswered && picked === q.correctIndex;
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => onJumpToQuestion(q.id)}
                  className={`py-1 rounded text-xs font-semibold font-mono-tabular border transition-colors ${
                    !isAnswered
                      ? 'bg-white border-[#DCE4E1] text-slate-700 hover:border-[#0F766E]'
                      : isRight
                        ? 'bg-[#0F766E] border-[#0F766E] text-white'
                        : 'bg-red-600 border-red-600 text-white'
                  }`}
                >
                  {q.questionNumber}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              onClick={onFinishQuiz}
              className="px-3 py-2 rounded-lg text-xs font-semibold bg-[#0F766E] text-white hover:bg-[#115E59] transition-colors"
            >
              View Result Remarks
            </button>
            <button
              type="button"
              onClick={onResetQuiz}
              className="px-3 py-2 rounded-lg text-xs font-semibold bg-white border border-[#DCE4E1] text-slate-700 hover:border-[#0F766E] hover:text-[#0F766E] inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Attempt
            </button>
            <button
              type="button"
              onClick={() => onDownloadPdf('questions')}
              className="px-3 py-2 rounded-lg text-xs font-semibold bg-white border border-[#DCE4E1] text-slate-800 hover:border-[#0F766E] hover:text-[#0F766E] inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              <FileDown className="w-3.5 h-3.5" />
              MCQs PDF
            </button>
            <button
              type="button"
              onClick={() => onDownloadPdf('with_key')}
              className="px-3 py-2 rounded-lg text-xs font-semibold bg-white border border-[#DCE4E1] text-slate-800 hover:border-[#0F766E] hover:text-[#0F766E] inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              <FileDown className="w-3.5 h-3.5" />
              MCQs + Key PDF
            </button>
          </div>
        </div>
      )}

      {/* Custom Number of MCQs */}
      <div className="space-y-2.5 p-4 rounded-xl border border-[#DCE4E1] bg-white">
        <div className="flex items-center justify-between gap-3">
          <label
            htmlFor="mcq-custom-count"
            className="text-xs font-semibold text-slate-800"
          >
            Number of MCQs (Custom)
          </label>
          <div className="flex items-center gap-1.5">
            <input
              id="mcq-custom-count"
              type="number"
              min={1}
              max={50}
              value={quizConfig.questionCount}
              onChange={(e) => updateCount(Number(e.target.value))}
              className="w-20 px-2.5 py-1.5 text-sm font-semibold font-mono-tabular text-center rounded-lg border border-slate-300 bg-[#F7FAF9] text-slate-900"
            />
            <span className="text-xs text-slate-500">MCQs</span>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {PRESET_COUNTS.map((count) => (
            <button
              key={count}
              type="button"
              onClick={() => updateCount(count)}
              className={`px-2.5 py-1 rounded-md text-xs font-semibold font-mono-tabular border transition-colors ${
                quizConfig.questionCount === count
                  ? 'bg-[#0F766E] border-[#0F766E] text-white'
                  : 'bg-[#F7FAF9] border-[#DCE4E1] text-slate-700 hover:border-[#0F766E]'
              }`}
            >
              {count} Qs
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100">
          <div>
            <label
              htmlFor="mcq-marks-per-q"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              Marks per MCQ
            </label>
            <input
              id="mcq-marks-per-q"
              type="number"
              min={0.5}
              max={10}
              step={0.5}
              value={quizConfig.marksPerQuestion}
              onChange={(e) =>
                onChangeQuizConfig((prev) => ({
                  ...prev,
                  marksPerQuestion: Math.max(0.5, Number(e.target.value) || 1),
                }))
              }
              className="w-full px-2.5 py-1.5 text-xs font-mono-tabular rounded-lg border border-slate-200 bg-white text-slate-900"
            />
          </div>
          <div>
            <label
              htmlFor="mcq-negative-marks"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              Negative Marking
            </label>
            <select
              id="mcq-negative-marks"
              value={quizConfig.negativeMarks}
              onChange={(e) =>
                onChangeQuizConfig((prev) => ({
                  ...prev,
                  negativeMarks: Number(e.target.value) || 0,
                }))
              }
              className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 bg-white text-slate-900"
            >
              <option value={0}>None (0)</option>
              <option value={0.25}>-0.25 per wrong</option>
              <option value={0.33}>-0.33 per wrong</option>
              <option value={0.5}>-0.50 per wrong</option>
              <option value={1}>-1.00 per wrong</option>
            </select>
          </div>
        </div>
      </div>

      {/* Quiz Details & Settings */}
      <div className="space-y-3 p-4 rounded-xl border border-[#DCE4E1] bg-white">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="mcq-title" className="block text-xs font-medium text-slate-700 mb-1">
              Quiz Title
            </label>
            <input
              id="mcq-title"
              type="text"
              value={quizConfig.title}
              onChange={(e) =>
                onChangeQuizConfig((prev) => ({ ...prev, title: e.target.value }))
              }
              placeholder="e.g., Chapter 4 Practice Quiz"
              className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 bg-white text-slate-900"
            />
          </div>
          <div>
            <label htmlFor="mcq-subject" className="block text-xs font-medium text-slate-700 mb-1">
              Subject
            </label>
            <input
              id="mcq-subject"
              type="text"
              value={quizConfig.subject}
              onChange={(e) =>
                onChangeQuizConfig((prev) => ({ ...prev, subject: e.target.value }))
              }
              placeholder="e.g., Science / History"
              className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 bg-white text-slate-900"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="mcq-difficulty" className="block text-xs font-medium text-slate-700 mb-1">
              Difficulty
            </label>
            <select
              id="mcq-difficulty"
              value={quizConfig.difficulty}
              onChange={(e) =>
                onChangeQuizConfig((prev) => ({
                  ...prev,
                  difficulty: e.target.value as DifficultyLevel,
                }))
              }
              className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 bg-white text-slate-900"
            >
              {DIFFICULTIES.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="mcq-language" className="block text-xs font-medium text-slate-700 mb-1">
              Language
            </label>
            <select
              id="mcq-language"
              value={quizConfig.language}
              onChange={(e) =>
                onChangeQuizConfig((prev) => ({
                  ...prev,
                  language: e.target.value as PaperLanguage,
                }))
              }
              className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 bg-white text-slate-900"
            >
              {LANGUAGES.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="mcq-topic" className="block text-xs font-medium text-slate-700 mb-1">
            Topic / Chapter Focus (Works with or without photos)
          </label>
          <textarea
            id="mcq-topic"
            rows={3}
            value={quizConfig.topicFocus}
            onChange={(e) =>
              onChangeQuizConfig((prev) => ({ ...prev, topicFocus: e.target.value }))
            }
            placeholder="e.g., Light Reflection & Refraction numericals and conceptual MCQs, or Class 10 Acids Bases Salts..."
            className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 bg-white text-slate-900 resize-y"
          />
        </div>
      </div>

      {/* Study Photos Attachment (Shared with Create Paper) */}
      <div className="space-y-3 p-4 rounded-xl border border-[#DCE4E1] bg-white">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-800">
            Study Photos (Optional if topic entered)
          </span>
          <span className="text-xs text-slate-500 font-mono-tabular">
            {images.length} {images.length === 1 ? 'photo' : 'photos'}
          </span>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => {
            if (e.target.files?.length) {
              void handleFiles(e.target.files);
              e.target.value = '';
            }
          }}
        />

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="w-full border border-dashed border-slate-300 rounded-lg px-4 py-3 text-xs text-slate-700 bg-[#F7FAF9] hover:border-[#0F766E] hover:bg-[#F0FDFA] flex items-center justify-center gap-2 transition-colors"
        >
          <ImagePlus className="w-4 h-4 text-[#0F766E]" />
          <span>
            {isProcessing
              ? 'Processing photos...'
              : 'Upload textbook / notes photos (or Ctrl+V paste)'}
          </span>
        </button>

        {uploadError && <p className="text-xs text-red-700 font-medium">{uploadError}</p>}

        {images.length > 0 && (
          <div className="flex flex-wrap gap-2 pt-1">
            {images.map((img, idx) => (
              <div
                key={img.id}
                className="relative group w-14 h-16 rounded border border-slate-200 overflow-hidden bg-slate-100"
              >
                <img
                  src={img.previewUrl}
                  alt={img.name || `Page ${idx + 1}`}
                  className="w-full h-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => onChangeImages(images.filter((i) => i.id !== img.id))}
                  aria-label="Remove photo"
                  className="absolute top-0.5 right-0.5 p-0.5 rounded bg-white/90 text-slate-700 hover:text-red-700 shadow-xs"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
