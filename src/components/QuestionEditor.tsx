import React, { useState } from 'react';
import {
  RefreshCw,
  Trash2,
  Plus,
  ArrowUp,
  ArrowDown,
  ChevronDown,
  ChevronRight,
} from 'lucide-react';
import type {
  GeneratedExamPaper,
  GeneratedQuestion,
  GeneratedSection,
} from '../types/exam';

interface QuestionEditorProps {
  paper: GeneratedExamPaper | null;
  onChangePaper: (next: GeneratedExamPaper) => void;
  onRegenerateQuestion: (
    sectionId: string,
    questionId: string,
    instruction?: string
  ) => Promise<void>;
  regeneratingQuestionId: string | null;
  onGoToGenerate: () => void;
}

function renumberQuestions(sections: GeneratedSection[]): GeneratedSection[] {
  let num = 1;
  return sections.map((sec) => ({
    ...sec,
    questions: sec.questions.map((q) => ({
      ...q,
      questionNumber: num++,
    })),
  }));
}

export const QuestionEditor: React.FC<QuestionEditorProps> = ({
  paper,
  onChangePaper,
  onRegenerateQuestion,
  regeneratingQuestionId,
  onGoToGenerate,
}) => {
  const [expandedAnswerIds, setExpandedAnswerIds] = useState<Record<string, boolean>>({});
  const [regenNoteId, setRegenNoteId] = useState<string | null>(null);
  const [regenInstruction, setRegenInstruction] = useState('');

  if (!paper) {
    return (
      <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50/80 p-8 text-center space-y-3">
        <p className="text-sm font-semibold text-slate-900">
          No questions generated yet
        </p>
        <p className="text-xs text-slate-600 max-w-sm mx-auto leading-relaxed">
          Upload your study material photos and configure your marks &amp; sections,
          then click Generate Test Paper to create and edit questions here.
        </p>
        <button
          type="button"
          onClick={onGoToGenerate}
          className="btn-primary px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 shadow-xs"
        >
          Go to Source Photos
        </button>
      </div>
    );
  }

  const updateQuestion = (
    sectionId: string,
    questionId: string,
    patch: Partial<GeneratedQuestion>
  ) => {
    const nextSections = paper.sections.map((sec) => {
      if (sec.id !== sectionId) return sec;
      return {
        ...sec,
        questions: sec.questions.map((q) =>
          q.id === questionId ? { ...q, ...patch } : q
        ),
      };
    });
    onChangePaper({ ...paper, sections: nextSections });
  };

  const deleteQuestion = (sectionId: string, questionId: string) => {
    const nextSections = paper.sections.map((sec) => {
      if (sec.id !== sectionId) return sec;
      return {
        ...sec,
        questions: sec.questions.filter((q) => q.id !== questionId),
      };
    });
    onChangePaper({
      ...paper,
      sections: renumberQuestions(nextSections),
    });
  };

  const moveQuestion = (sectionId: string, qIdx: number, dir: -1 | 1) => {
    const nextSections = paper.sections.map((sec) => {
      if (sec.id !== sectionId) return sec;
      const target = qIdx + dir;
      if (target < 0 || target >= sec.questions.length) return sec;
      const qs = [...sec.questions];
      const [moved] = qs.splice(qIdx, 1);
      qs.splice(target, 0, moved);
      return { ...sec, questions: qs };
    });
    onChangePaper({
      ...paper,
      sections: renumberQuestions(nextSections),
    });
  };

  const addManualQuestion = (section: GeneratedSection) => {
    const newQ: GeneratedQuestion = {
      id: `${section.id}-manual-${Date.now()}`,
      questionNumber: 1,
      type: section.questionType,
      marks: section.marksPerQuestion,
      prompt: 'Write your custom question here...',
      options:
        section.questionType === 'mcq' || section.questionType === 'assertion_reason'
          ? ['Option A', 'Option B', 'Option C', 'Option D']
          : undefined,
      subQuestions:
        section.questionType === 'case_study' ? ['Sub-question (i)', 'Sub-question (ii)'] : undefined,
      passage:
        section.questionType === 'case_study' ? 'Enter case study passage here...' : undefined,
      matchPairs:
        section.questionType === 'match_following'
          ? [
              { left: 'Item 1', right: 'Match 1' },
              { left: 'Item 2', right: 'Match 2' },
            ]
          : undefined,
      answer: 'Model answer / key',
    };

    const nextSections = paper.sections.map((sec) =>
      sec.id === section.id
        ? { ...sec, questions: [...sec.questions, newQ] }
        : sec
    );
    onChangePaper({
      ...paper,
      sections: renumberQuestions(nextSections),
    });
  };

  const toggleAnswer = (qId: string) => {
    setExpandedAnswerIds((prev) => ({ ...prev, [qId]: !prev[qId] }));
  };

  return (
    <div className="space-y-5">
      <div className="border-b border-slate-200 pb-3">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="text-base font-semibold text-slate-900">
            Edit Questions &amp; Answer Key
          </h2>
          <span className="text-xs font-mono-tabular font-semibold text-[#0F766E]">
            {paper.totalMarks} Marks Total
          </span>
        </div>
        {paper.sourceSummary && (
          <p className="text-xs text-slate-600 mt-1 leading-relaxed">
            Detected material: {paper.sourceSummary}
          </p>
        )}
      </div>

      {paper.sections.map((section) => (
        <div key={section.id} className="space-y-2.5">
          <div className="flex items-center justify-between gap-2 pt-1">
            <div>
              <h3 className="text-xs font-semibold text-slate-900">
                {section.code} — {section.title}
              </h3>
              <p className="text-[11px] text-slate-500 font-mono-tabular">
                {section.questions.length} questions · {section.marksPerQuestion}m each
              </p>
            </div>
            <button
              type="button"
              onClick={() => addManualQuestion(section)}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded border border-[#DCE4E1] bg-white text-slate-700 hover:border-[#0F766E] hover:text-[#0F766E] transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3 h-3" />
              Add Q
            </button>
          </div>

          <div className="space-y-2.5">
            {section.questions.map((q, qIdx) => {
              const isRegenBusy = regeneratingQuestionId === q.id;
              const showAns = Boolean(expandedAnswerIds[q.id]);
              const isRegenOpen = regenNoteId === q.id;

              return (
                <div
                  key={q.id}
                  className="rounded-lg border border-slate-200 bg-white p-3 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono-tabular font-semibold text-[#0F766E]">
                        Q{q.questionNumber}
                      </span>
                      <span className="text-xs text-slate-400">·</span>
                      <input
                        type="number"
                        step={0.5}
                        min={0.5}
                        value={q.marks}
                        onChange={(e) =>
                          updateQuestion(section.id, q.id, {
                            marks: Math.max(0.5, Number(e.target.value) || 1),
                          })
                        }
                        aria-label={`Marks for question ${q.questionNumber}`}
                        className="w-14 text-xs font-mono-tabular px-1.5 py-0.5 rounded border border-slate-200 bg-slate-50 text-slate-900 focus:bg-white"
                      />
                      <span className="text-[11px] text-slate-500">marks</span>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => moveQuestion(section.id, qIdx, -1)}
                        disabled={qIdx === 0}
                        aria-label="Move question up"
                        className="p-1 rounded text-slate-500 hover:text-[#0F766E] hover:bg-[#F0FDFA] disabled:opacity-30"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveQuestion(section.id, qIdx, 1)}
                        disabled={qIdx === section.questions.length - 1}
                        aria-label="Move question down"
                        className="p-1 rounded text-slate-500 hover:text-[#0F766E] hover:bg-[#F0FDFA] disabled:opacity-30"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setRegenNoteId(isRegenOpen ? null : q.id);
                          setRegenInstruction('');
                        }}
                        disabled={isRegenBusy}
                        title="Regenerate this question with Gemini"
                        className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded border border-[#DCE4E1] text-slate-700 hover:border-[#0F766E] hover:text-[#0F766E] disabled:opacity-50 whitespace-nowrap shrink-0"
                      >
                        <RefreshCw
                          className={`w-3 h-3 ${isRegenBusy ? 'animate-spin' : ''}`}
                        />
                        {isRegenBusy ? 'Updating...' : 'Replace'}
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteQuestion(section.id, q.id)}
                        aria-label="Delete question"
                        className="p-1 rounded text-slate-400 hover:text-red-700 hover:bg-red-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {isRegenOpen && (
                    <div className="flex items-center gap-2 p-2 rounded bg-[#F0FDFA]/70 border border-[#99F6E4]">
                      <input
                        type="text"
                        value={regenInstruction}
                        onChange={(e) => setRegenInstruction(e.target.value)}
                        placeholder="Optional: e.g. Make it harder / Ask a numerical instead"
                        className="flex-1 text-xs px-2 py-1 rounded border border-slate-200 bg-white text-slate-900"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          await onRegenerateQuestion(section.id, q.id, regenInstruction);
                          setRegenNoteId(null);
                        }}
                        disabled={isRegenBusy}
                        className="btn-primary px-2.5 py-1 text-xs font-medium rounded whitespace-nowrap shrink-0"
                      >
                        Regenerate
                      </button>
                    </div>
                  )}

                  {q.passage !== undefined && (
                    <div>
                      <label className="block text-[11px] font-medium text-slate-500 mb-1">
                        Case Study Passage
                      </label>
                      <textarea
                        rows={2}
                        value={q.passage}
                        onChange={(e) =>
                          updateQuestion(section.id, q.id, { passage: e.target.value })
                        }
                        className="w-full text-xs px-2.5 py-1.5 rounded border border-slate-200 bg-slate-50 text-slate-900 focus:bg-white"
                      />
                    </div>
                  )}

                  <textarea
                    rows={2}
                    value={q.prompt}
                    onChange={(e) =>
                      updateQuestion(section.id, q.id, { prompt: e.target.value })
                    }
                    className="w-full text-xs px-2.5 py-1.5 rounded border border-slate-200 bg-white text-slate-900 leading-relaxed"
                  />

                  {q.options && q.options.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {q.options.map((opt, oIdx) => (
                        <div key={oIdx} className="flex items-center gap-1.5">
                          <span className="text-[11px] font-mono-tabular text-slate-500 w-5 shrink-0">
                            ({String.fromCharCode(97 + oIdx)})
                          </span>
                          <input
                            type="text"
                            value={opt}
                            onChange={(e) => {
                              const nextOpts = [...(q.options || [])];
                              nextOpts[oIdx] = e.target.value;
                              updateQuestion(section.id, q.id, { options: nextOpts });
                            }}
                            className="flex-1 text-xs px-2 py-1 rounded border border-slate-200 bg-slate-50 text-slate-900 focus:bg-white"
                          />
                        </div>
                      ))}
                    </div>
                  )}

                  {q.subQuestions && q.subQuestions.length > 0 && (
                    <div className="space-y-1.5">
                      {q.subQuestions.map((sq, sIdx) => (
                        <div key={sIdx} className="flex items-center gap-1.5">
                          <span className="text-[11px] font-mono-tabular text-slate-500 w-6 shrink-0">
                            ({sIdx + 1})
                          </span>
                          <input
                            type="text"
                            value={sq}
                            onChange={(e) => {
                              const nextSq = [...(q.subQuestions || [])];
                              nextSq[sIdx] = e.target.value;
                              updateQuestion(section.id, q.id, { subQuestions: nextSq });
                            }}
                            className="flex-1 text-xs px-2 py-1 rounded border border-slate-200 bg-slate-50 text-slate-900 focus:bg-white"
                          />
                        </div>
                      ))}
                    </div>
                  )}

                  {q.matchPairs && q.matchPairs.length > 0 && (
                    <div className="space-y-1.5">
                      {q.matchPairs.map((pair, pIdx) => (
                        <div key={pIdx} className="grid grid-cols-2 gap-2">
                          <input
                            type="text"
                            value={pair.left}
                            onChange={(e) => {
                              const nextPairs = [...(q.matchPairs || [])];
                              nextPairs[pIdx] = { ...pair, left: e.target.value };
                              updateQuestion(section.id, q.id, { matchPairs: nextPairs });
                            }}
                            className="text-xs px-2 py-1 rounded border border-slate-200 bg-slate-50 text-slate-900 focus:bg-white"
                          />
                          <input
                            type="text"
                            value={pair.right}
                            onChange={(e) => {
                              const nextPairs = [...(q.matchPairs || [])];
                              nextPairs[pIdx] = { ...pair, right: e.target.value };
                              updateQuestion(section.id, q.id, { matchPairs: nextPairs });
                            }}
                            className="text-xs px-2 py-1 rounded border border-slate-200 bg-slate-50 text-slate-900 focus:bg-white"
                          />
                        </div>
                      ))}
                    </div>
                  )}

                  <div>
                    <button
                      type="button"
                      onClick={() => toggleAnswer(q.id)}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[#0F766E] hover:text-[#115E59]"
                    >
                      {showAns ? (
                        <ChevronDown className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronRight className="w-3.5 h-3.5" />
                      )}
                      Answer Key &amp; Marking Hint
                    </button>

                    {showAns && (
                      <div className="mt-2 space-y-1.5 pt-2 border-t border-slate-100">
                        <textarea
                          rows={2}
                          value={q.answer}
                          onChange={(e) =>
                            updateQuestion(section.id, q.id, { answer: e.target.value })
                          }
                          placeholder="Model answer"
                          className="w-full text-xs px-2.5 py-1.5 rounded border border-slate-200 bg-slate-50 text-slate-900 focus:bg-white"
                        />
                        <input
                          type="text"
                          value={q.markingHint || ''}
                          onChange={(e) =>
                            updateQuestion(section.id, q.id, {
                              markingHint: e.target.value,
                            })
                          }
                          placeholder="Optional marking breakdown (e.g., 1m formula + 1m result)"
                          className="w-full text-xs px-2.5 py-1 rounded border border-slate-200 bg-slate-50 text-slate-700 focus:bg-white"
                        />
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
};
