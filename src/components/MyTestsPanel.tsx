import React, { useMemo, useState } from 'react';
import {
  Search,
  FolderOpen,
  Download,
  FileCheck,
  Trash2,
  BookmarkPlus,
  Loader2,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import type { GeneratedExamPaper, SavedTestRecord } from '../types/exam';
import { exportExamToPdf } from '../utils/pdfExport';

interface MyTestsPanelProps {
  savedTests: SavedTestRecord[];
  activeSavedTestId: string | null;
  currentPaper: GeneratedExamPaper | null;
  isLoadingTests: boolean;
  isSavingTest: boolean;
  syncError: string | null;
  saveFeedback: string | null;
  onRetrySync: () => void;
  onSaveCurrentPaper: () => void;
  onLoadTest: (record: SavedTestRecord) => void;
  onCheckWithTest: (record: SavedTestRecord) => void;
  onDeleteTest: (id: string) => void;
  onGoToCreate: () => void;
}

export const MyTestsPanel: React.FC<MyTestsPanelProps> = ({
  savedTests,
  activeSavedTestId,
  currentPaper,
  isLoadingTests,
  isSavingTest,
  syncError,
  saveFeedback,
  onRetrySync,
  onSaveCurrentPaper,
  onLoadTest,
  onCheckWithTest,
  onDeleteTest,
  onGoToCreate,
}) => {
  const [searchQuery, setSearchQuery] = useState('');

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return savedTests;
    return savedTests.filter((t) =>
      [t.title, t.subject, t.grade, String(t.totalMarks)]
        .join(' ')
        .toLowerCase()
        .includes(q)
    );
  }, [savedTests, searchQuery]);

  const formatDate = (iso: string) => {
    try {
      return new Date(iso).toLocaleDateString(undefined, {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
    } catch {
      return '';
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            My Saved Tests
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            All tests you generate are saved here. Open to edit, export PDF, or load into Check Paper.
          </p>
        </div>

        {currentPaper && (
          <button
            type="button"
            onClick={onSaveCurrentPaper}
            disabled={isSavingTest}
            className="btn-primary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 shadow-xs"
          >
            {isSavingTest ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <BookmarkPlus className="w-3.5 h-3.5" />
            )}
            {isSavingTest ? 'Saving...' : 'Save Current Copy'}
          </button>
        )}
      </div>

      {syncError && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 flex items-start justify-between gap-3">
          <div className="flex items-start gap-2 text-xs text-red-900">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <span>{syncError}</span>
          </div>
          <button
            type="button"
            onClick={onRetrySync}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded border border-red-300 bg-white text-red-800 hover:bg-red-100 whitespace-nowrap shrink-0"
          >
            <RefreshCw className="w-3 h-3" />
            Retry
          </button>
        </div>
      )}

      {saveFeedback && !syncError && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 flex items-center gap-2 text-xs text-emerald-900">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
          <span>{saveFeedback}</span>
        </div>
      )}

      {savedTests.length > 0 && (
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by test title, subject, class, or marks..."
            className="w-full text-xs pl-8 pr-3 py-2 rounded-lg border border-slate-200 bg-white text-slate-900 placeholder:text-slate-400"
          />
        </div>
      )}

      {isLoadingTests && savedTests.length === 0 ? (
        <div className="rounded-lg border border-slate-200 bg-slate-50/80 p-8 text-center space-y-2">
          <Loader2 className="w-5 h-5 animate-spin text-[#0F766E] mx-auto" />
          <p className="text-xs font-medium text-slate-600">
            Loading your saved tests...
          </p>
        </div>
      ) : savedTests.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50/80 p-8 text-center space-y-3">
          <p className="text-sm font-semibold text-slate-900">
            No saved tests yet
          </p>
          <p className="text-xs text-slate-600 max-w-sm mx-auto leading-relaxed">
            Generate a test paper from your study photos and it will automatically appear here for future editing, printing, and paper checking.
          </p>
          <button
            type="button"
            onClick={onGoToCreate}
            className="btn-primary px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 shadow-xs"
          >
            Create Your First Test
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-600">
          No saved tests match &ldquo;{searchQuery}&rdquo;.
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((item) => {
            const isActive = activeSavedTestId === item.id;
            return (
              <div
                key={item.id}
                className={`rounded-lg border p-3.5 space-y-3 transition-colors ${
                  isActive
                    ? 'border-[#0F766E] bg-[#F0FDFA]/60'
                    : 'border-[#DCE4E1] bg-white'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-semibold text-slate-900 truncate">
                        {item.title || 'Untitled Test'}
                      </h3>
                      {isActive && (
                        <span className="text-[11px] font-semibold text-[#0F766E] shrink-0">
                          · Open
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-slate-500 mt-1 font-mono-tabular">
                      <span>{item.totalMarks} Marks</span>
                      <span>·</span>
                      <span>{item.paper.sections.length} Sec</span>
                      <span>·</span>
                      <span>{item.questionCount} Qs</span>
                      {item.subject && (
                        <>
                          <span>·</span>
                          <span className="font-sans">{item.subject}</span>
                        </>
                      )}
                      {item.grade && (
                        <>
                          <span>·</span>
                          <span className="font-sans">{item.grade}</span>
                        </>
                      )}
                      <span>·</span>
                      <span className="font-sans">{formatDate(item.updatedAt)}</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onDeleteTest(item.id)}
                    aria-label="Delete saved test"
                    className="p-1.5 rounded text-slate-400 hover:text-red-700 hover:bg-red-50 shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => onLoadTest(item)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border border-[#DCE4E1] bg-white text-slate-800 hover:border-[#0F766E] hover:text-[#0F766E] transition-colors whitespace-nowrap shrink-0"
                  >
                    <FolderOpen className="w-3.5 h-3.5" />
                    Open &amp; Edit
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      exportExamToPdf(
                        item.paper,
                        item.config,
                        item.config.layout.includeAnswerKeyInPdf
                          ? 'combined'
                          : 'paper'
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border border-[#DCE4E1] bg-white text-slate-800 hover:border-[#0F766E] hover:text-[#0F766E] transition-colors whitespace-nowrap shrink-0"
                  >
                    <Download className="w-3.5 h-3.5" />
                    B&amp;W PDF
                  </button>

                  <button
                    type="button"
                    onClick={() => onCheckWithTest(item)}
                    className="btn-primary inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0"
                  >
                    <FileCheck className="w-3.5 h-3.5" />
                    Check Sheet with This
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
