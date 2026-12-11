import React from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type {
  DifficultyLevel,
  ExamConfig,
  PaperBorderStyle,
  PaperFontSize,
  PaperFontStyle,
  PaperLanguage,
} from '../types/exam';

interface PaperSettingsPanelProps {
  config: ExamConfig;
  onChangeConfig: (next: ExamConfig) => void;
}

export const PaperSettingsPanel: React.FC<PaperSettingsPanelProps> = ({
  config,
  onChangeConfig,
}) => {
  const updateHeader = (patch: Partial<ExamConfig['header']>) => {
    onChangeConfig({
      ...config,
      header: { ...config.header, ...patch },
    });
  };

  const updateLayout = (patch: Partial<ExamConfig['layout']>) => {
    onChangeConfig({
      ...config,
      layout: { ...config.layout, ...patch },
    });
  };

  const updateInstruction = (idx: number, val: string) => {
    const next = [...config.header.generalInstructions];
    next[idx] = val;
    updateHeader({ generalInstructions: next });
  };

  const addInstruction = () => {
    updateHeader({
      generalInstructions: [...config.header.generalInstructions, ''],
    });
  };

  const removeInstruction = (idx: number) => {
    updateHeader({
      generalInstructions: config.header.generalInstructions.filter((_, i) => i !== idx),
    });
  };

  return (
    <div className="space-y-6">
      {/* Header Information */}
      <div className="space-y-3">
        <h2 className="text-base font-semibold text-slate-900">
          Paper Header &amp; Details
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-600 mb-1">
              School / Institute Name
            </label>
            <input
              type="text"
              value={config.header.institutionName}
              onChange={(e) => updateHeader({ institutionName: e.target.value })}
              placeholder="e.g., Delhi Public School"
              className="w-full text-sm px-3 py-2 rounded-lg border border-slate-200 bg-white text-slate-900"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Exam Title
            </label>
            <input
              type="text"
              value={config.header.examTitle}
              onChange={(e) => updateHeader({ examTitle: e.target.value })}
              placeholder="e.g., Half-Yearly Examination 2026"
              className="w-full text-sm px-3 py-2 rounded-lg border border-slate-200 bg-white text-slate-900"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Subject
            </label>
            <input
              type="text"
              value={config.header.subject}
              onChange={(e) => updateHeader({ subject: e.target.value })}
              placeholder="e.g., Physics / Mathematics"
              className="w-full text-sm px-3 py-2 rounded-lg border border-slate-200 bg-white text-slate-900"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Class / Grade
            </label>
            <input
              type="text"
              value={config.header.grade}
              onChange={(e) => updateHeader({ grade: e.target.value })}
              placeholder="e.g., Class X / B.Sc Sem 2"
              className="w-full text-sm px-3 py-2 rounded-lg border border-slate-200 bg-white text-slate-900"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Time Allowed
            </label>
            <input
              type="text"
              value={config.header.duration}
              onChange={(e) => updateHeader({ duration: e.target.value })}
              placeholder="e.g., 1 Hour 30 Minutes"
              className="w-full text-sm px-3 py-2 rounded-lg border border-slate-200 bg-white text-slate-900"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Exam Date (Optional)
            </label>
            <input
              type="text"
              value={config.header.examDate}
              onChange={(e) => updateHeader({ examDate: e.target.value })}
              placeholder="e.g., 15 Dec 2026"
              className="w-full text-sm px-3 py-2 rounded-lg border border-slate-200 bg-white text-slate-900"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Paper Language
            </label>
            <select
              value={config.language}
              onChange={(e) =>
                onChangeConfig({ ...config, language: e.target.value as PaperLanguage })
              }
              className="w-full text-sm px-3 py-2 rounded-lg border border-slate-200 bg-white text-slate-900"
            >
              <option value="English">English</option>
              <option value="Hindi">Hindi (Devanagari)</option>
              <option value="Bilingual (English + Hindi)">Bilingual (English + Hindi)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Difficulty Level
            </label>
            <select
              value={config.difficulty}
              onChange={(e) =>
                onChangeConfig({
                  ...config,
                  difficulty: e.target.value as DifficultyLevel,
                })
              }
              className="w-full text-sm px-3 py-2 rounded-lg border border-slate-200 bg-white text-slate-900"
            >
              <option value="Easy">Easy / Foundational</option>
              <option value="Balanced">Balanced</option>
              <option value="Challenging">Challenging / HOTS</option>
              <option value="Board Standard">Board Exam Standard</option>
            </select>
          </div>
        </div>
      </div>

      {/* General Instructions */}
      <div className="space-y-2.5 pt-4 border-t border-slate-200">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900">
            General Instructions
          </h3>
          <button
            type="button"
            onClick={addInstruction}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#0F766E] hover:text-[#115E59] whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Line
          </button>
        </div>

        <div className="space-y-2">
          {config.header.generalInstructions.map((inst, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <span className="text-xs font-mono-tabular text-slate-400 w-4 shrink-0">
                {idx + 1}.
              </span>
              <input
                type="text"
                value={inst}
                onChange={(e) => updateInstruction(idx, e.target.value)}
                placeholder="Instruction text"
                className="flex-1 text-xs px-2.5 py-1.5 rounded border border-slate-200 bg-white text-slate-900"
              />
              <button
                type="button"
                onClick={() => removeInstruction(idx)}
                aria-label="Delete instruction"
                className="p-1.5 rounded text-slate-400 hover:text-red-700 hover:bg-red-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Black & White PDF Formatting */}
      <div className="space-y-3 pt-4 border-t border-slate-200">
        <h3 className="text-sm font-semibold text-slate-900">
          Black &amp; White PDF Layout
        </h3>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Typography
            </label>
            <select
              value={config.layout.fontStyle}
              onChange={(e) =>
                updateLayout({ fontStyle: e.target.value as PaperFontStyle })
              }
              className="w-full text-xs px-2.5 py-2 rounded-lg border border-slate-200 bg-white text-slate-900"
            >
              <option value="serif">Classic Exam Serif</option>
              <option value="sans">Clean Academic Sans</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Text Density
            </label>
            <select
              value={config.layout.fontSize}
              onChange={(e) =>
                updateLayout({ fontSize: e.target.value as PaperFontSize })
              }
              className="w-full text-xs px-2.5 py-2 rounded-lg border border-slate-200 bg-white text-slate-900"
            >
              <option value="compact">Compact (Fits more per page)</option>
              <option value="standard">Standard (11pt)</option>
              <option value="large">Large (Easy reading)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Page Border
            </label>
            <select
              value={config.layout.borderStyle}
              onChange={(e) =>
                updateLayout({ borderStyle: e.target.value as PaperBorderStyle })
              }
              className="w-full text-xs px-2.5 py-2 rounded-lg border border-slate-200 bg-white text-slate-900"
            >
              <option value="none">No Border</option>
              <option value="single">Single Black Frame</option>
              <option value="double">Double Exam Border</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              MCQ Option Layout
            </label>
            <select
              value={config.layout.mcqColumns}
              onChange={(e) =>
                updateLayout({ mcqColumns: Number(e.target.value) as 1 | 2 })
              }
              className="w-full text-xs px-2.5 py-2 rounded-lg border border-slate-200 bg-white text-slate-900"
            >
              <option value={2}>2 Columns (Compact)</option>
              <option value={1}>1 Column (Stacked)</option>
            </select>
          </div>

          <div className="col-span-2">
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Footer Text
            </label>
            <input
              type="text"
              value={config.layout.footerText}
              onChange={(e) => updateLayout({ footerText: e.target.value })}
              placeholder="e.g., All the Best · Turn Over"
              className="w-full text-xs px-2.5 py-2 rounded-lg border border-slate-200 bg-white text-slate-900"
            />
          </div>
        </div>

        <div className="space-y-2 pt-1">
          <label className="flex items-center gap-2.5 text-xs text-slate-800 cursor-pointer">
            <input
              type="checkbox"
              checked={config.header.showCandidateFields}
              onChange={(e) =>
                updateHeader({ showCandidateFields: e.target.checked })
              }
              className="rounded border-slate-300 accent-[#0F766E]"
            />
            Show Student Name / Roll No. / Section fill-in line
          </label>

          <label className="flex items-center gap-2.5 text-xs text-slate-800 cursor-pointer">
            <input
              type="checkbox"
              checked={config.layout.showMarksPerQuestion}
              onChange={(e) =>
                updateLayout({ showMarksPerQuestion: e.target.checked })
              }
              className="rounded border-slate-300 accent-[#0F766E]"
            />
            Show individual question marks on right margin (e.g., [2])
          </label>

          <label className="flex items-center gap-2.5 text-xs text-slate-800 cursor-pointer">
            <input
              type="checkbox"
              checked={config.layout.showAnswerLines}
              onChange={(e) =>
                updateLayout({ showAnswerLines: e.target.checked })
              }
              className="rounded border-slate-300 accent-[#0F766E]"
            />
            Print blank ruled lines after descriptive questions (Worksheet mode)
          </label>

          <label className="flex items-center gap-2.5 text-xs text-slate-800 cursor-pointer">
            <input
              type="checkbox"
              checked={config.layout.includeAnswerKeyInPdf}
              onChange={(e) =>
                updateLayout({ includeAnswerKeyInPdf: e.target.checked })
              }
              className="rounded border-slate-300 accent-[#0F766E]"
            />
            Append Answer Key &amp; Marking Scheme on final page of PDF
          </label>
        </div>
      </div>
    </div>
  );
};
