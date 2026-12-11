import React, { useState } from 'react';
import { Download, Printer, FileCheck2 } from 'lucide-react';
import type { ExamConfig, GeneratedExamPaper } from '../types/exam';
import { deterministicShuffleRight, exportExamToPdf } from '../utils/pdfExport';

interface PaperPreviewProps {
  config: ExamConfig;
  paper: GeneratedExamPaper | null;
  isGenerating: boolean;
}

export const PaperPreview: React.FC<PaperPreviewProps> = ({
  config,
  paper,
  isGenerating,
}) => {
  const [viewMode, setViewMode] = useState<'paper' | 'answer_key'>('paper');
  const [zoom, setZoom] = useState<number>(1);

  const calculatedTotal = paper
    ? paper.totalMarks
    : config.sections.reduce(
        (sum, s) => sum + s.attemptCount * s.marksPerQuestion,
        0
      );

  const fontClass =
    config.layout.fontStyle === 'serif' ? 'font-paper-serif' : 'font-paper-sans';

  const densityClass =
    config.layout.fontSize === 'compact'
      ? 'text-[12px] leading-[1.45]'
      : config.layout.fontSize === 'large'
        ? 'text-[14.5px] leading-[1.6]'
        : 'text-[13px] leading-[1.52]';

  const frameClass =
    config.layout.borderStyle === 'single'
      ? 'border border-black p-7 sm:p-9'
      : config.layout.borderStyle === 'double'
        ? 'border-[3px] border-double border-black p-7 sm:p-9'
        : 'p-6 sm:p-9';

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="flex flex-col h-full">
      {/* Preview Toolbar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 px-5 py-2.5 bg-white border-b border-[#DCE4E1]">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1 p-0.5 bg-[#EEF3F1] rounded-md">
            <button
              type="button"
              onClick={() => setViewMode('paper')}
              className={`px-3 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                viewMode === 'paper'
                  ? 'bg-white text-[#0F766E] font-semibold shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Question Paper
            </button>
            <button
              type="button"
              onClick={() => setViewMode('answer_key')}
              disabled={!paper}
              className={`px-3 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 disabled:opacity-40 ${
                viewMode === 'answer_key'
                  ? 'bg-white text-[#0F766E] font-semibold shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Answer Key
            </button>
          </div>

          <span className="hidden xl:inline text-xs text-slate-500 font-mono-tabular">
            {paper ? 'Ready to print' : 'Live blueprint'} · {calculatedTotal} Marks
          </span>
        </div>

        <div className="flex items-center gap-2">
          <div className="hidden sm:flex items-center gap-0.5 border border-[#DCE4E1] rounded-md p-0.5 bg-[#F5F8F7]">
            {[0.8, 0.9, 1].map((z) => (
              <button
                key={z}
                type="button"
                onClick={() => setZoom(z)}
                className={`px-2 py-1 text-[11px] font-mono-tabular rounded transition-colors ${
                  zoom === z
                    ? 'bg-white text-[#0F766E] font-semibold shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {Math.round(z * 100)}%
              </button>
            ))}
          </div>

          {paper && (
            <>
              <button
                type="button"
                onClick={() => exportExamToPdf(paper, config, 'answer_key')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-[#DCE4E1] bg-white text-slate-700 hover:border-[#0F766E] hover:text-[#0F766E] transition-colors whitespace-nowrap shrink-0"
              >
                <FileCheck2 className="w-3.5 h-3.5" />
                Key PDF
              </button>
              <button
                type="button"
                onClick={handlePrint}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-[#DCE4E1] bg-white text-slate-700 hover:border-[#0F766E] hover:text-[#0F766E] transition-colors whitespace-nowrap shrink-0"
              >
                <Printer className="w-3.5 h-3.5" />
                Print
              </button>
              <button
                type="button"
                onClick={() =>
                  exportExamToPdf(
                    paper,
                    config,
                    config.layout.includeAnswerKeyInPdf ? 'combined' : 'paper'
                  )
                }
                className="btn-primary inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 shadow-xs"
              >
                <Download className="w-3.5 h-3.5" />
                Download B&amp;W PDF
              </button>
            </>
          )}
        </div>
      </div>

      {/* Drafting Desk Canvas */}
      <div className="print-only-container flex-1 overflow-auto drafting-desk p-5 sm:p-8">
        <div
          className="mx-auto transition-[zoom] duration-150"
          style={{
            width: '794px',
            maxWidth: '100%',
            zoom,
          }}
        >
          {/* Pure Black & White A4 Paper Sheet */}
          <div
            className={`a4-paper-sheet bg-white text-black shadow-[0_2px_16px_rgba(0,0,0,0.07),0_1px_3px_rgba(0,0,0,0.08)] border border-neutral-300/80 min-h-[1080px] p-6 sm:p-8 ${fontClass} ${densityClass}`}
          >
            <div className={`min-h-[1010px] flex flex-col justify-between ${frameClass}`}>
              <div>
                {/* Formal B&W Paper Header */}
                <div className="text-center space-y-1 pb-3 border-b-2 border-black">
                  {config.header.institutionName.trim() && (
                    <h1 className="text-[18px] font-bold tracking-wide uppercase text-black">
                      {config.header.institutionName}
                    </h1>
                  )}
                  <p className="text-[14.5px] font-bold text-black">
                    {viewMode === 'answer_key'
                      ? `${config.header.examTitle || 'Examination'} — ANSWER KEY & MARKING SCHEME`
                      : config.header.examTitle || 'Examination Paper'}
                  </p>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 text-[12px] font-medium text-black">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      {config.header.subject && (
                        <span>
                          <strong>Subject:</strong> {config.header.subject}
                        </span>
                      )}
                      {config.header.grade && (
                        <span>
                          <strong>Class:</strong> {config.header.grade}
                        </span>
                      )}
                      {config.header.examDate && (
                        <span>
                          <strong>Date:</strong> {config.header.examDate}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-x-3 font-mono-tabular">
                      <span>
                        <strong>Time:</strong> {config.header.duration || '—'}
                      </span>
                      <span>
                        <strong>Max. Marks:</strong> {calculatedTotal}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Candidate Fill-in Line */}
                {viewMode === 'paper' && config.header.showCandidateFields && (
                  <div className="py-2.5 border-b border-black text-[11.5px] flex flex-wrap items-center justify-between gap-3">
                    <span>Student Name: ___________________________</span>
                    <span>Roll No.: ____________</span>
                    <span>Section: _______</span>
                  </div>
                )}

                {/* General Instructions */}
                {viewMode === 'paper' &&
                  config.header.generalInstructions.length > 0 && (
                    <div className="py-2.5 border-b border-black">
                      <p className="font-bold text-[12px] mb-1">
                        General Instructions:
                      </p>
                      <ol className="list-decimal list-inside space-y-0.5 text-[11.5px]">
                        {config.header.generalInstructions.map((inst, i) => (
                          <li key={i}>{inst}</li>
                        ))}
                      </ol>
                    </div>
                  )}

                {/* Generating State */}
                {isGenerating && (
                  <div className="py-16 text-center space-y-3">
                    <div className="inline-block w-6 h-6 border-2 border-black border-t-transparent rounded-full animate-spin" />
                    <p className="text-sm font-semibold text-black">
                      Analyzing uploaded study photos and setting questions...
                    </p>
                    <p className="text-xs text-neutral-700 max-w-md mx-auto">
                      Formatting {config.sections.length} sections for {calculatedTotal}{' '}
                      marks in crisp black &amp; white layout.
                    </p>
                  </div>
                )}

                {/* Live Blueprint Preview Before Generation */}
                {!isGenerating && !paper && (
                  <div className="pt-5 space-y-5">
                    {config.sections.map((sec, sIdx) => {
                      const secTotal = sec.attemptCount * sec.marksPerQuestion;
                      return (
                        <div key={sec.id} className="space-y-2">
                          <div className="flex items-baseline justify-between border-b border-black pb-1">
                            <h2 className="font-bold uppercase text-[13px]">
                              {sec.code}
                              {sec.title ? ` — ${sec.title}` : ''}
                            </h2>
                            <span className="font-bold text-[12px] font-mono-tabular">
                              [{sec.attemptCount} × {sec.marksPerQuestion} = {secTotal} Marks]
                            </span>
                          </div>
                          {sec.instructions && (
                            <p className="italic text-[11.5px]">{sec.instructions}</p>
                          )}
                          <div className="space-y-2 pl-1 pt-1">
                            {Array.from({ length: Math.min(sec.questionCount, 3) }).map(
                              (_, qIdx) => (
                                <div
                                  key={qIdx}
                                  className="flex items-baseline justify-between gap-4 text-neutral-500 text-[12px]"
                                >
                                  <span>
                                    Q{sIdx * 3 + qIdx + 1}. [
                                    {sec.questionType.replace('_', ' ')} question from
                                    uploaded pages]
                                  </span>
                                  {config.layout.showMarksPerQuestion && (
                                    <span className="font-mono-tabular">
                                      [{sec.marksPerQuestion}]
                                    </span>
                                  )}
                                </div>
                              )
                            )}
                            {sec.questionCount > 3 && (
                              <p className="text-[11px] text-neutral-500 italic">
                                ... plus {sec.questionCount - 3} more questions in this
                                section
                              </p>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Generated Question Paper */}
                {!isGenerating && paper && viewMode === 'paper' && (
                  <div className="pt-4 space-y-5">
                    {paper.sections.map((section) => {
                      const secTotal =
                        section.attemptCount * section.marksPerQuestion;
                      return (
                        <div key={section.id} className="space-y-2.5">
                          <div className="flex items-baseline justify-between border-b border-black pb-1">
                            <h2 className="font-bold uppercase text-[13px]">
                              {section.code}
                              {section.title ? ` — ${section.title}` : ''}
                            </h2>
                            <span className="font-bold text-[12px] font-mono-tabular">
                              [{secTotal} Marks]
                            </span>
                          </div>

                          {section.instructions && (
                            <p className="italic text-[11.5px]">
                              {section.instructions}
                            </p>
                          )}

                          <div className="space-y-3 pt-1">
                            {section.questions.map((q) => {
                              const shuffledRight = deterministicShuffleRight(q);
                              return (
                                <div key={q.id} className="question-block space-y-1.5">
                                  <div className="flex items-baseline justify-between gap-4">
                                    <div className="flex-1 whitespace-pre-line">
                                      {q.passage && (
                                        <div className="mb-1.5 p-2 border border-black/40 italic text-[12px]">
                                          {q.passage}
                                        </div>
                                      )}
                                      <span className="font-bold mr-1.5">
                                        Q{q.questionNumber}.
                                      </span>
                                      <span>{q.prompt}</span>
                                    </div>
                                    {config.layout.showMarksPerQuestion && (
                                      <span className="font-bold text-[11.5px] font-mono-tabular shrink-0">
                                        [{q.marks}]
                                      </span>
                                    )}
                                  </div>

                                  {q.options && q.options.length > 0 && (
                                    <div
                                      className={`pl-6 grid gap-x-6 gap-y-1 ${
                                        config.layout.mcqColumns === 2
                                          ? 'grid-cols-1 sm:grid-cols-2'
                                          : 'grid-cols-1'
                                      }`}
                                    >
                                      {q.options.map((opt, oIdx) => (
                                        <div key={oIdx}>
                                          <span className="mr-1.5">
                                            ({String.fromCharCode(97 + oIdx)})
                                          </span>
                                          <span>{opt}</span>
                                        </div>
                                      ))}
                                    </div>
                                  )}

                                  {q.subQuestions && q.subQuestions.length > 0 && (
                                    <ol className="pl-7 space-y-1 list-[lower-roman]">
                                      {q.subQuestions.map((sq, sIdx) => (
                                        <li key={sIdx}>{sq}</li>
                                      ))}
                                    </ol>
                                  )}

                                  {q.matchPairs && q.matchPairs.length > 0 && (
                                    <div className="pl-6 pt-1">
                                      <table className="w-full max-w-lg border-collapse border border-black text-[12px]">
                                        <thead>
                                          <tr className="border-b border-black">
                                            <th className="text-left px-2.5 py-1 border-r border-black font-bold">
                                              Column A
                                            </th>
                                            <th className="text-left px-2.5 py-1 font-bold">
                                              Column B
                                            </th>
                                          </tr>
                                        </thead>
                                        <tbody>
                                          {q.matchPairs.map((pair, pIdx) => (
                                            <tr
                                              key={pIdx}
                                              className="border-b border-black/40 last:border-b-0"
                                            >
                                              <td className="px-2.5 py-1 border-r border-black">
                                                {pIdx + 1}. {pair.left}
                                              </td>
                                              <td className="px-2.5 py-1">
                                                {String.fromCharCode(97 + pIdx)}){' '}
                                                {shuffledRight[pIdx]}
                                              </td>
                                            </tr>
                                          ))}
                                        </tbody>
                                      </table>
                                    </div>
                                  )}

                                  {config.layout.showAnswerLines &&
                                    (q.type === 'very_short' ||
                                      q.type === 'short' ||
                                      q.type === 'long' ||
                                      q.type === 'numerical') && (
                                      <div className="pl-6 pt-1 space-y-4">
                                        {Array.from({
                                          length:
                                            q.type === 'very_short'
                                              ? 1
                                              : q.type === 'short'
                                                ? 3
                                                : q.type === 'numerical'
                                                  ? 4
                                                  : 6,
                                        }).map((_, lineIdx) => (
                                          <div
                                            key={lineIdx}
                                            className="border-b border-black/40 h-3"
                                          />
                                        ))}
                                      </div>
                                    )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Generated Answer Key View */}
                {!isGenerating && paper && viewMode === 'answer_key' && (
                  <div className="pt-4 space-y-5">
                    {paper.sections.map((section) => (
                      <div key={section.id} className="space-y-2">
                        <h2 className="font-bold uppercase text-[13px] border-b border-black pb-1">
                          {section.code} — {section.title}
                        </h2>
                        <div className="space-y-2 pt-1">
                          {section.questions.map((q) => (
                            <div
                              key={q.id}
                              className="question-block flex items-baseline gap-2"
                            >
                              <span className="font-bold shrink-0">
                                Q{q.questionNumber}.
                              </span>
                              <div className="flex-1 whitespace-pre-line">
                                <span>{q.answer}</span>
                                {q.markingHint && (
                                  <span className="block italic text-[11.5px] mt-0.5">
                                    Marking scheme: {q.markingHint}
                                  </span>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Paper Footer */}
              <div className="pt-6 mt-8 border-t border-black flex items-center justify-between text-[11px]">
                <span>{config.layout.footerText || ''}</span>
                <span>
                  {config.header.subject ? `${config.header.subject} · ` : ''}
                  Max. Marks: {calculatedTotal}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
