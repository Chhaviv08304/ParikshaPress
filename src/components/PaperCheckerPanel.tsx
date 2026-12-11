import React, { useRef, useState } from 'react';
import {
  Upload,
  Trash2,
  ArrowUp,
  ArrowDown,
  FileCheck,
  CheckCircle2,
  AlertCircle,
  XCircle,
  MinusCircle,
} from 'lucide-react';
import type {
  CheckedPaperReport,
  CheckedQuestionResult,
  CheckingStrictness,
  CheckStatus,
  PaperLanguage,
  SavedTestRecord,
  UploadedImage,
} from '../types/exam';
import { processUploadedImageFile } from '../utils/imageUtils';

interface PaperCheckerPanelProps {
  solvedImages: UploadedImage[];
  onChangeSolvedImages: (imgs: UploadedImage[]) => void;
  referenceImages: UploadedImage[];
  onChangeReferenceImages: (imgs: UploadedImage[]) => void;
  useSavedTest: boolean;
  onChangeUseSavedTest: (val: boolean) => void;
  savedTests: SavedTestRecord[];
  selectedSavedTestId: string | null;
  onSelectSavedTestId: (id: string) => void;
  onGoToMyTests: () => void;
  studentName: string;
  onChangeStudentName: (val: string) => void;
  strictness: CheckingStrictness;
  onChangeStrictness: (val: CheckingStrictness) => void;
  feedbackLanguage: PaperLanguage;
  onChangeFeedbackLanguage: (val: PaperLanguage) => void;
  customMaxMarks: number;
  onChangeCustomMaxMarks: (val: number) => void;
  teacherNote: string;
  onChangeTeacherNote: (val: string) => void;
  report: CheckedPaperReport | null;
  onChangeReport: (next: CheckedPaperReport) => void;
}

export const PaperCheckerPanel: React.FC<PaperCheckerPanelProps> = ({
  solvedImages,
  onChangeSolvedImages,
  referenceImages,
  onChangeReferenceImages,
  useSavedTest,
  onChangeUseSavedTest,
  savedTests,
  selectedSavedTestId,
  onSelectSavedTestId,
  onGoToMyTests,
  studentName,
  onChangeStudentName,
  strictness,
  onChangeStrictness,
  feedbackLanguage,
  onChangeFeedbackLanguage,
  customMaxMarks,
  onChangeCustomMaxMarks,
  teacherNote,
  onChangeTeacherNote,
  report,
  onChangeReport,
}) => {
  const selectedSavedTest =
    savedTests.find((t) => t.id === selectedSavedTestId) || savedTests[0] || null;
  const hasSavedTests = savedTests.length > 0;
  const solvedInputRef = useRef<HTMLInputElement>(null);
  const refInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const handleFiles = async (
    files: FileList | File[],
    target: 'solved' | 'reference'
  ) => {
    const valid = Array.from(files).filter((f) => f.type.startsWith('image/'));
    if (valid.length === 0) {
      setUploadError('Please select valid image files (JPG, PNG, WEBP).');
      return;
    }
    setUploadError(null);
    setIsProcessing(true);
    try {
      const processed = await Promise.all(valid.map(processUploadedImageFile));
      if (target === 'solved') {
        onChangeSolvedImages([...solvedImages, ...processed]);
      } else {
        onChangeReferenceImages([...referenceImages, ...processed]);
      }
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
      if (items[i].type.startsWith('image/')) {
        const f = items[i].getAsFile();
        if (f) files.push(f);
      }
    }
    if (files.length > 0) {
      e.preventDefault();
      handleFiles(files, 'solved');
    }
  };

  const moveSolved = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= solvedImages.length) return;
    const next = [...solvedImages];
    const [item] = next.splice(idx, 1);
    next.splice(target, 0, item);
    onChangeSolvedImages(next);
  };

  const updateQuestionResult = (
    qId: string,
    patch: Partial<CheckedQuestionResult>
  ) => {
    if (!report) return;
    const nextResults = report.questionResults.map((q) => {
      if (q.id !== qId) return q;
      const updated = { ...q, ...patch };
      if (updated.marksAwarded > updated.maxMarks) {
        updated.marksAwarded = updated.maxMarks;
      }
      if (updated.marksAwarded < 0) {
        updated.marksAwarded = 0;
      }
      return updated;
    });

    const newTotal =
      Math.round(
        nextResults.reduce((sum, item) => sum + Number(item.marksAwarded || 0), 0) *
          100
      ) / 100;

    onChangeReport({
      ...report,
      totalAwarded: newTotal,
      questionResults: nextResults,
    });
  };

  const statusIcon = (status: CheckStatus) => {
    if (status === 'correct') return <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />;
    if (status === 'partial') return <AlertCircle className="w-3.5 h-3.5 text-amber-700" />;
    if (status === 'unattempted') return <MinusCircle className="w-3.5 h-3.5 text-slate-400" />;
    return <XCircle className="w-3.5 h-3.5 text-red-700" />;
  };

  return (
    <div className="space-y-6" onPaste={handlePaste}>
      {/* Mode Selection: Against Saved Test vs External */}
      <div className="space-y-3">
        <div className="flex items-baseline justify-between">
          <h2 className="text-base font-semibold text-slate-900">
            Solved Paper Checker
          </h2>
          <span className="text-xs text-slate-500 font-mono-tabular">
            {solvedImages.length} {solvedImages.length === 1 ? 'sheet' : 'sheets'} uploaded
          </span>
        </div>

        <p className="text-sm text-slate-600 leading-relaxed">
          Upload photos of a student&apos;s solved test or handwritten answer sheets.
          Gemini will read every answer, grade step-by-step, and generate a B&amp;W checked report.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <button
            type="button"
            disabled={!hasSavedTests}
            onClick={() => onChangeUseSavedTest(true)}
            className={`text-left p-3 rounded-lg border transition-colors ${
              useSavedTest && hasSavedTests
                ? 'border-[#0F766E] bg-[#0F766E] text-white shadow-xs'
                : 'border-[#DCE4E1] bg-white text-slate-800 hover:border-[#0F766E]/60 disabled:opacity-45 disabled:cursor-not-allowed'
            }`}
          >
            <div className="flex items-center gap-1.5 text-xs font-semibold">
              <FileCheck className="w-3.5 h-3.5 shrink-0" />
              Load from My Tests
            </div>
            <p
              className={`text-[11px] mt-1 ${
                useSavedTest && hasSavedTests ? 'text-teal-100' : 'text-slate-500'
              }`}
            >
              {hasSavedTests
                ? `${savedTests.length} saved ${savedTests.length === 1 ? 'test' : 'tests'} available`
                : 'No saved tests yet — generate one or upload test'}
            </p>
          </button>

          <button
            type="button"
            onClick={() => onChangeUseSavedTest(false)}
            className={`text-left p-3 rounded-lg border transition-colors ${
              !useSavedTest || !hasSavedTests
                ? 'border-[#0F766E] bg-[#0F766E] text-white shadow-xs'
                : 'border-[#DCE4E1] bg-white text-slate-800 hover:border-[#0F766E]/60'
            }`}
          >
            <div className="text-xs font-semibold">Upload External Test</div>
            <p
              className={`text-[11px] mt-1 ${
                !useSavedTest || !hasSavedTests ? 'text-teal-100' : 'text-slate-500'
              }`}
            >
              Upload any external question paper &amp; solved sheet photos
            </p>
          </button>
        </div>

        {useSavedTest && hasSavedTests && (
          <div className="rounded-lg border border-[#99F6E4] bg-[#F0FDFA]/70 p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="saved-test-select"
                className="text-xs font-semibold text-slate-800"
              >
                Select Test from My Tests
              </label>
              <button
                type="button"
                onClick={onGoToMyTests}
                className="text-[11px] font-medium text-[#0F766E] hover:text-[#115E59] hover:underline whitespace-nowrap shrink-0"
              >
                Browse My Tests
              </button>
            </div>
            <select
              id="saved-test-select"
              value={selectedSavedTest?.id || ''}
              onChange={(e) => onSelectSavedTestId(e.target.value)}
              className="w-full text-xs px-2.5 py-2 rounded-md border border-slate-200 bg-white text-slate-900"
            >
              {savedTests.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title} — {t.subject || 'General'} ({t.totalMarks} Marks · {t.questionCount} Qs)
                </option>
              ))}
            </select>
            {selectedSavedTest && (
              <p className="text-[11px] text-slate-600 font-mono-tabular">
                Checking against: {selectedSavedTest.paper.sections.length} sections ·{' '}
                {selectedSavedTest.questionCount} questions · {selectedSavedTest.totalMarks} marks
              </p>
            )}
          </div>
        )}
      </div>

      {/* Solved Answer Sheet Uploader */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <label className="text-xs font-semibold text-slate-800">
            1. Student&apos;s Solved Sheet Photos
          </label>
          {solvedImages.length > 0 && (
            <button
              type="button"
              onClick={() => onChangeSolvedImages([])}
              className="text-xs text-slate-500 hover:text-red-700"
            >
              Clear all
            </button>
          )}
        </div>

        <input
          ref={solvedInputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => {
            if (e.target.files?.length) {
              handleFiles(e.target.files, 'solved');
              e.target.value = '';
            }
          }}
        />

        <div
          role="button"
          tabIndex={0}
          onClick={() => solvedInputRef.current?.click()}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              solvedInputRef.current?.click();
            }
          }}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            if (e.dataTransfer.files?.length) {
              handleFiles(e.dataTransfer.files, 'solved');
            }
          }}
          className={`border border-dashed rounded-lg p-5 text-center cursor-pointer transition-colors ${
            isDragging
              ? 'border-[#0F766E] bg-[#F0FDFA]'
              : 'border-slate-300 bg-[#F7FAF9] hover:border-[#0F766E]/70 hover:bg-[#F0FDFA]/50'
          }`}
        >
          <div className="mx-auto w-9 h-9 rounded-lg border border-[#99F6E4] bg-[#F0FDFA] flex items-center justify-center mb-2 text-[#0F766E]">
            <Upload className="w-4 h-4" />
          </div>
          <p className="text-xs font-medium text-slate-900">
            {isProcessing
              ? 'Processing uploaded sheets...'
              : 'Upload solved answer sheet photos (or drag & paste)'}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            Supports multiple pages in order · Handwritten or printed
          </p>
        </div>

        {uploadError && (
          <p className="text-xs text-red-700 font-medium">{uploadError}</p>
        )}

        {solvedImages.length > 0 && (
          <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg bg-white">
            {solvedImages.map((img, idx) => (
              <div key={img.id} className="p-2.5 flex items-center gap-3">
                <img
                  src={img.previewUrl}
                  alt={`Solved sheet ${idx + 1}`}
                  className="w-12 h-14 object-cover rounded border border-slate-200 shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium text-slate-900 truncate">
                    Answer Sheet Page {idx + 1} · {img.name}
                  </p>
                  <input
                    type="text"
                    value={img.note}
                    onChange={(e) =>
                      onChangeSolvedImages(
                        solvedImages.map((s) =>
                          s.id === img.id ? { ...s, note: e.target.value } : s
                        )
                      )
                    }
                    placeholder="Optional note (e.g., Contains Q5 to Q10)"
                    className="mt-1 w-full text-[11px] px-2 py-1 rounded border border-slate-200 bg-slate-50 text-slate-900 focus:bg-white"
                  />
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => moveSolved(idx, -1)}
                    disabled={idx === 0}
                    aria-label="Move sheet up"
                    className="p-1 rounded text-slate-500 hover:text-[#0F766E] disabled:opacity-30"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveSolved(idx, 1)}
                    disabled={idx === solvedImages.length - 1}
                    aria-label="Move sheet down"
                    className="p-1 rounded text-slate-500 hover:text-[#0F766E] disabled:opacity-30"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onChangeSolvedImages(solvedImages.filter((s) => s.id !== img.id))
                    }
                    aria-label="Remove sheet"
                    className="p-1 rounded text-slate-500 hover:text-red-700"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Optional Reference Question Paper Upload when in External Mode */}
      {(!useSavedTest || !hasSavedTests) && (
        <div className="space-y-2 pt-2 border-t border-slate-200">
          <div className="flex items-center justify-between">
            <label className="text-xs font-semibold text-slate-800">
              2. Upload Question Paper / Answer Key (Optional)
            </label>
            <input
              ref={refInputRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => {
                if (e.target.files?.length) {
                  handleFiles(e.target.files, 'reference');
                  e.target.value = '';
                }
              }}
            />
            <button
              type="button"
              onClick={() => refInputRef.current?.click()}
              className="text-xs font-medium text-[#0F766E] hover:text-[#115E59] hover:underline whitespace-nowrap shrink-0"
            >
              + Add Reference Pics
            </button>
          </div>
          <p className="text-[11px] text-slate-500">
            If the questions aren&apos;t written on the answer sheet, upload the question paper or answer key photos here.
          </p>
          {referenceImages.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-1">
              {referenceImages.map((img, idx) => (
                <div
                  key={img.id}
                  className="relative group border border-slate-200 rounded p-1 bg-white flex items-center gap-2"
                >
                  <img
                    src={img.previewUrl}
                    alt={`Ref ${idx + 1}`}
                    className="w-10 h-12 object-cover rounded"
                  />
                  <span className="text-[11px] text-slate-700 max-w-[100px] truncate">
                    Ref {idx + 1}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onChangeReferenceImages(
                        referenceImages.filter((r) => r.id !== img.id)
                      )
                    }
                    aria-label="Remove reference"
                    className="p-1 text-slate-400 hover:text-red-700"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Checking Configuration */}
      <div className="space-y-3 pt-3 border-t border-slate-200">
        <h3 className="text-xs font-semibold text-slate-800">
          Checking Rules &amp; Student Details
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              Student Name (Optional)
            </label>
            <input
              type="text"
              value={studentName}
              onChange={(e) => onChangeStudentName(e.target.value)}
              placeholder="Auto-detect or enter name"
              className="w-full text-xs px-2.5 py-1.5 rounded border border-slate-200 bg-white text-slate-900"
            />
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              Total Max Marks
            </label>
            <input
              type="number"
              min={1}
              max={500}
              disabled={useSavedTest && hasSavedTests}
              value={
                useSavedTest && hasSavedTests && selectedSavedTest
                  ? selectedSavedTest.totalMarks
                  : customMaxMarks
              }
              onChange={(e) =>
                onChangeCustomMaxMarks(Math.max(1, Number(e.target.value) || 20))
              }
              className="w-full text-xs font-mono-tabular px-2.5 py-1.5 rounded border border-slate-200 bg-white text-slate-900 disabled:bg-slate-100"
            />
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              Checking Strictness
            </label>
            <select
              value={strictness}
              onChange={(e) =>
                onChangeStrictness(e.target.value as CheckingStrictness)
              }
              className="w-full text-xs px-2.5 py-1.5 rounded border border-slate-200 bg-white text-slate-900"
            >
              <option value="Lenient">Lenient (Concept-focused)</option>
              <option value="Balanced">Balanced (Step Marking)</option>
              <option value="Strict">Strict (Board Checking)</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              Feedback Language
            </label>
            <select
              value={feedbackLanguage}
              onChange={(e) =>
                onChangeFeedbackLanguage(e.target.value as PaperLanguage)
              }
              className="w-full text-xs px-2.5 py-1.5 rounded border border-slate-200 bg-white text-slate-900"
            >
              <option value="English">English</option>
              <option value="Hindi">Hindi (Devanagari)</option>
              <option value="Bilingual (English + Hindi)">
                Bilingual (English + Hindi)
              </option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-medium text-slate-600 mb-1">
            Special Checking Instruction (Optional)
          </label>
          <input
            type="text"
            value={teacherNote}
            onChange={(e) => onChangeTeacherNote(e.target.value)}
            placeholder="e.g., Deduct 0.5m for missing SI units, check steps carefully"
            className="w-full text-xs px-2.5 py-1.5 rounded border border-slate-200 bg-white text-slate-900"
          />
        </div>
      </div>

      {/* Editable Teacher Review List once Checked */}
      {report && (
        <div className="space-y-3 pt-4 border-t border-slate-200">
          <div className="flex items-baseline justify-between">
            <h3 className="text-sm font-semibold text-slate-900">
              Teacher Marks Review &amp; Adjustments
            </h3>
            <span className="text-xs font-mono-tabular font-semibold text-[#0F766E]">
              {report.totalAwarded} / {report.totalMaxMarks}
            </span>
          </div>

          <div className="space-y-2.5">
            {report.questionResults.map((q) => (
              <div
                key={q.id}
                className="rounded-lg border border-slate-200 bg-white p-3 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    {statusIcon(q.status)}
                    <span className="text-xs font-semibold text-slate-900 truncate">
                      {q.questionNumber}. {q.questionSummary}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0 font-mono-tabular">
                    <input
                      type="number"
                      step={0.5}
                      min={0}
                      max={q.maxMarks}
                      value={q.marksAwarded}
                      onChange={(e) => {
                        const val = Number(e.target.value) || 0;
                        const nextStatus: CheckStatus =
                          val >= q.maxMarks
                            ? 'correct'
                            : val > 0
                              ? 'partial'
                              : 'incorrect';
                        updateQuestionResult(q.id, {
                          marksAwarded: val,
                          status: nextStatus,
                        });
                      }}
                      className="w-14 text-xs px-1.5 py-0.5 rounded border border-slate-200 bg-slate-50 text-slate-900 focus:bg-white"
                    />
                    <span className="text-xs text-slate-500">/ {q.maxMarks}</span>
                  </div>
                </div>

                <textarea
                  rows={2}
                  value={q.feedback}
                  onChange={(e) =>
                    updateQuestionResult(q.id, { feedback: e.target.value })
                  }
                  className="w-full text-xs px-2.5 py-1.5 rounded border border-slate-200 bg-slate-50 text-slate-800 focus:bg-white"
                />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
