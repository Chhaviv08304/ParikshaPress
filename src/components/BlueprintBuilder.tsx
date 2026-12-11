import React from 'react';
import { Plus, Trash2, ArrowUp, ArrowDown, Copy } from 'lucide-react';
import type { QuestionType, SectionBlueprint } from '../types/exam';
import {
  BLUEPRINT_PRESETS,
  MARKS_PRESETS,
  QUESTION_TYPE_OPTIONS,
} from '../data/presets';

interface BlueprintBuilderProps {
  targetTotalMarks: number;
  onChangeTargetTotalMarks: (marks: number) => void;
  sections: SectionBlueprint[];
  onChangeSections: (sections: SectionBlueprint[]) => void;
  onApplyPreset: (presetId: string) => void;
}

export const BlueprintBuilder: React.FC<BlueprintBuilderProps> = ({
  targetTotalMarks,
  onChangeTargetTotalMarks,
  sections,
  onChangeSections,
  onApplyPreset,
}) => {
  const configuredTotal = sections.reduce(
    (sum, s) => sum + s.attemptCount * s.marksPerQuestion,
    0
  );
  const totalQuestionsCount = sections.reduce((sum, s) => sum + s.questionCount, 0);
  const marksMatch = Math.abs(configuredTotal - targetTotalMarks) < 0.01;

  const updateSection = (id: string, patch: Partial<SectionBlueprint>) => {
    onChangeSections(
      sections.map((s) => {
        if (s.id !== id) return s;
        const next = { ...s, ...patch };
        if (next.attemptCount > next.questionCount) {
          next.attemptCount = next.questionCount;
        }
        if (next.attemptCount < 1 && next.questionCount >= 1) {
          next.attemptCount = 1;
        }
        return next;
      })
    );
  };

  const handleTypeChange = (id: string, questionType: QuestionType) => {
    const meta = QUESTION_TYPE_OPTIONS.find((q) => q.value === questionType);
    const current = sections.find((s) => s.id === id);
    if (!current || !meta) return;
    updateSection(id, {
      questionType,
      title: meta.label,
      instructions: meta.defaultInstruction,
      marksPerQuestion: current.marksPerQuestion || meta.defaultMarks,
    });
  };

  const addSection = () => {
    const nextLetter = String.fromCharCode(65 + sections.length);
    const newSec: SectionBlueprint = {
      id: `sec-${Date.now()}`,
      code: `Section ${nextLetter}`,
      title: 'Short Answer Questions',
      questionType: 'short',
      questionCount: 4,
      attemptCount: 4,
      marksPerQuestion: 2,
      instructions: 'Answer each question briefly in 30–50 words.',
      topicHint: '',
    };
    onChangeSections([...sections, newSec]);
  };

  const duplicateSection = (sec: SectionBlueprint) => {
    const nextLetter = String.fromCharCode(65 + sections.length);
    const copy: SectionBlueprint = {
      ...sec,
      id: `sec-${Date.now()}`,
      code: `Section ${nextLetter}`,
    };
    onChangeSections([...sections, copy]);
  };

  const removeSection = (id: string) => {
    if (sections.length <= 1) return;
    onChangeSections(sections.filter((s) => s.id !== id));
  };

  const moveSection = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= sections.length) return;
    const next = [...sections];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    onChangeSections(next);
  };

  return (
    <div className="space-y-6">
      {/* Total Marks & Blueprint Presets */}
      <div className="space-y-3">
        <div className="flex items-baseline justify-between">
          <h2 className="text-base font-semibold text-slate-900">
            Total Marks &amp; Quick Templates
          </h2>
          <span className="text-xs text-slate-500 font-mono-tabular">
            {sections.length} {sections.length === 1 ? 'section' : 'sections'} ·{' '}
            {totalQuestionsCount} questions
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {MARKS_PRESETS.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => onChangeTargetTotalMarks(m)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 font-mono-tabular ${
                targetTotalMarks === m
                  ? 'bg-[#0F766E] text-white border-[#0F766E] shadow-xs'
                  : 'bg-white text-slate-700 border-[#DCE4E1] hover:border-[#0F766E] hover:text-[#0F766E]'
              }`}
            >
              {m} Marks
            </button>
          ))}
          <div className="flex items-center gap-1.5 ml-1">
            <label htmlFor="custom-target-marks" className="text-xs text-slate-600">
              Custom:
            </label>
            <input
              id="custom-target-marks"
              type="number"
              min={5}
              max={500}
              value={targetTotalMarks}
              onChange={(e) => onChangeTargetTotalMarks(Math.max(1, Number(e.target.value) || 1))}
              className="w-16 text-xs font-mono-tabular px-2 py-1.5 rounded-md border border-slate-200 bg-white text-slate-900"
            />
          </div>
        </div>

        {/* Preset Exam Patterns */}
        <div className="pt-2">
          <p className="text-xs font-medium text-slate-600 mb-2">
            Load Standard Pattern (fully editable below):
          </p>
          <div className="grid grid-cols-2 gap-2">
            {BLUEPRINT_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => onApplyPreset(preset.id)}
                className="text-left p-2.5 rounded-lg border border-[#DCE4E1] bg-white hover:border-[#0F766E] hover:bg-[#F0FDFA]/50 transition-colors group"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-900 group-hover:text-[#0F766E] truncate">
                    {preset.name}
                  </span>
                  <span className="text-xs font-mono-tabular text-slate-500 shrink-0">
                    {preset.totalMarks}m
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 mt-1 line-clamp-1">
                  {preset.summary}
                </p>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Live Marks Summary Bar */}
      <div className="rounded-lg border border-slate-200 bg-slate-50/80 p-3 space-y-2">
        <div className="flex items-center justify-between gap-3">
          <div className="text-xs text-slate-700 font-mono-tabular">
            Configured Marks:{' '}
            <strong className="text-slate-900">{configuredTotal}</strong>
            <span className="text-slate-400 mx-1.5">/</span>
            Target: <strong className="text-slate-900">{targetTotalMarks}</strong>
          </div>
          {marksMatch ? (
            <span className="text-xs font-medium text-emerald-700 whitespace-nowrap shrink-0">
              Marks Matched
            </span>
          ) : (
            <button
              type="button"
              onClick={() => onChangeTargetTotalMarks(configuredTotal)}
              className="text-xs font-medium text-[#0F766E] underline underline-offset-2 hover:text-[#115E59] whitespace-nowrap shrink-0"
            >
              Sync target to {configuredTotal}m
            </button>
          )}
        </div>
        <div className="h-1.5 w-full bg-slate-200 rounded-full overflow-hidden">
          <div
            className={`h-full transition-all duration-200 ${
              marksMatch
                ? 'bg-emerald-600'
                : configuredTotal > targetTotalMarks
                  ? 'bg-amber-600'
                  : 'bg-[#0F766E]'
            }`}
            style={{
              width: `${Math.min(100, Math.round((configuredTotal / Math.max(1, targetTotalMarks)) * 100))}%`,
            }}
          />
        </div>
      </div>

      {/* Section-by-Section Builder */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900">
            Sections Breakdown (Section A, B, C...)
          </h3>
          <button
            type="button"
            onClick={addSection}
            className="btn-primary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 shadow-xs"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Section
          </button>
        </div>

        <div className="space-y-3">
          {sections.map((sec, idx) => {
            const secMarks = sec.attemptCount * sec.marksPerQuestion;
            return (
              <div
                key={sec.id}
                className="rounded-lg border border-slate-200 bg-white p-3.5 space-y-3"
              >
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    <input
                      type="text"
                      value={sec.code}
                      onChange={(e) => updateSection(sec.id, { code: e.target.value })}
                      aria-label="Section code"
                      className="w-28 text-xs font-semibold px-2 py-1 rounded border border-slate-200 bg-slate-50 text-slate-900 focus:bg-white"
                    />
                    <input
                      type="text"
                      value={sec.title}
                      onChange={(e) => updateSection(sec.id, { title: e.target.value })}
                      aria-label="Section title"
                      placeholder="Section heading"
                      className="flex-1 min-w-0 text-xs font-medium px-2 py-1 rounded border border-slate-200 bg-slate-50 text-slate-900 focus:bg-white"
                    />
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <span className="text-xs font-mono-tabular font-semibold text-[#0F766E] mr-1.5">
                      {secMarks}m
                    </span>
                    <button
                      type="button"
                      onClick={() => moveSection(idx, -1)}
                      disabled={idx === 0}
                      aria-label="Move section up"
                      className="p-1 rounded text-slate-500 hover:text-[#0F766E] hover:bg-[#F0FDFA] disabled:opacity-30"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveSection(idx, 1)}
                      disabled={idx === sections.length - 1}
                      aria-label="Move section down"
                      className="p-1 rounded text-slate-500 hover:text-[#0F766E] hover:bg-[#F0FDFA] disabled:opacity-30"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => duplicateSection(sec)}
                      aria-label="Duplicate section"
                      className="p-1 rounded text-slate-500 hover:text-[#0F766E] hover:bg-[#F0FDFA]"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeSection(sec.id)}
                      disabled={sections.length <= 1}
                      aria-label="Delete section"
                      className="p-1 rounded text-slate-500 hover:text-red-700 hover:bg-red-50 disabled:opacity-30"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-12 gap-2.5">
                  <div className="col-span-12 sm:col-span-5">
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      Question Format
                    </label>
                    <select
                      value={sec.questionType}
                      onChange={(e) =>
                        handleTypeChange(sec.id, e.target.value as QuestionType)
                      }
                      className="w-full text-xs px-2.5 py-1.5 rounded border border-slate-200 bg-white text-slate-900"
                    >
                      {QUESTION_TYPE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="col-span-4 sm:col-span-2">
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      Total Qs
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={40}
                      value={sec.questionCount}
                      onChange={(e) => {
                        const count = Math.max(1, Math.min(40, Number(e.target.value) || 1));
                        const wasMatching = sec.attemptCount === sec.questionCount;
                        updateSection(sec.id, {
                          questionCount: count,
                          attemptCount: wasMatching
                            ? count
                            : Math.min(sec.attemptCount, count),
                        });
                      }}
                      className="w-full text-xs font-mono-tabular px-2 py-1.5 rounded border border-slate-200 bg-white text-slate-900"
                    />
                  </div>

                  <div className="col-span-4 sm:col-span-2">
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      Attempt
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={sec.questionCount}
                      value={sec.attemptCount}
                      onChange={(e) =>
                        updateSection(sec.id, {
                          attemptCount: Math.max(
                            1,
                            Math.min(sec.questionCount, Number(e.target.value) || 1)
                          ),
                        })
                      }
                      className="w-full text-xs font-mono-tabular px-2 py-1.5 rounded border border-slate-200 bg-white text-slate-900"
                    />
                  </div>

                  <div className="col-span-4 sm:col-span-3">
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      Marks / Q
                    </label>
                    <input
                      type="number"
                      min={0.5}
                      max={25}
                      step={0.5}
                      value={sec.marksPerQuestion}
                      onChange={(e) =>
                        updateSection(sec.id, {
                          marksPerQuestion: Math.max(0.5, Number(e.target.value) || 1),
                        })
                      }
                      className="w-full text-xs font-mono-tabular px-2 py-1.5 rounded border border-slate-200 bg-white text-slate-900"
                    />
                  </div>
                </div>

                {sec.attemptCount < sec.questionCount && (
                  <p className="text-[11px] text-[#0F766E] font-medium">
                    Internal choice enabled: students attempt any {sec.attemptCount} out of{' '}
                    {sec.questionCount} questions ({sec.attemptCount} × {sec.marksPerQuestion} ={' '}
                    {secMarks} marks).
                  </p>
                )}

                <div className="grid grid-cols-1 gap-2">
                  <input
                    type="text"
                    value={sec.instructions}
                    onChange={(e) => updateSection(sec.id, { instructions: e.target.value })}
                    placeholder="Section instructions printed on paper"
                    className="w-full text-xs px-2.5 py-1.5 rounded border border-slate-200 bg-slate-50 text-slate-800 placeholder:text-slate-400 focus:bg-white"
                  />
                  <input
                    type="text"
                    value={sec.topicHint}
                    onChange={(e) => updateSection(sec.id, { topicHint: e.target.value })}
                    placeholder="Optional AI focus for this section (e.g., Formulas only / Definitions)"
                    className="w-full text-xs px-2.5 py-1.5 rounded border border-slate-200 bg-white text-slate-800 placeholder:text-slate-400"
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
