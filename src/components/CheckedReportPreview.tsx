import React from 'react';
import { Download, Printer } from 'lucide-react';
import type { CheckedPaperReport, ExamConfig } from '../types/exam';
import { exportCheckedReportToPdf } from '../utils/pdfExport';

interface CheckedReportPreviewProps {
  config: ExamConfig;
  report: CheckedPaperReport | null;
  isChecking: boolean;
}

export const CheckedReportPreview: React.FC<CheckedReportPreviewProps> = ({
  config,
  report,
  isChecking,
}) => {
  const pct =
    report && report.totalMaxMarks > 0
      ? Math.round((report.totalAwarded / report.totalMaxMarks) * 100)
      : 0;

  return (
    <div className="flex flex-col h-full">
      {/* Toolbar */}
      <div className="no-print flex items-center justify-between gap-3 px-5 py-2.5 bg-white border-b border-slate-200">
        <div className="text-xs font-medium text-slate-700">
          Checked Evaluation Sheet · Black &amp; White A4
        </div>

        {report && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 bg-white text-slate-700 hover:border-[#1D4ED8] hover:text-[#1D4ED8] transition-colors whitespace-nowrap shrink-0"
            >
              <Printer className="w-3.5 h-3.5" />
              Print
            </button>
            <button
              type="button"
              onClick={() =>
                exportCheckedReportToPdf(report, config.header.institutionName)
              }
              className="btn-primary inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 shadow-xs"
            >
              <Download className="w-3.5 h-3.5" />
              Download Report PDF
            </button>
          </div>
        )}
      </div>

      {/* A4 Drafting Desk */}
      <div className="print-only-container flex-1 overflow-auto drafting-desk p-5 sm:p-8">
        <div className="mx-auto" style={{ width: '794px', maxWidth: '100%' }}>
          <div className="a4-paper-sheet bg-white text-black shadow-[0_2px_16px_rgba(0,0,0,0.07),0_1px_3px_rgba(0,0,0,0.08)] border border-neutral-300/80 min-h-[1080px] p-6 sm:p-8 font-paper-serif text-[13px] leading-[1.52]">
            <div className="min-h-[1010px] border border-black p-6 sm:p-8 flex flex-col justify-between">
              <div>
                {/* Header */}
                <div className="text-center pb-3 border-b-2 border-black space-y-1">
                  {config.header.institutionName.trim() && (
                    <h1 className="text-[17px] font-bold uppercase tracking-wide">
                      {config.header.institutionName}
                    </h1>
                  )}
                  <p className="text-[14px] font-bold uppercase">
                    {report?.examTitle || config.header.examTitle || 'Examination'} —
                    Checked Evaluation Report
                  </p>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 text-[12px]">
                    <span>
                      <strong>Student:</strong> {report?.studentName || '—'} ·{' '}
                      <strong>Subject:</strong>{' '}
                      {report?.subject || config.header.subject || '—'}
                    </span>
                    <span className="font-mono-tabular font-bold">
                      {report
                        ? `Total Score: ${report.totalAwarded} / ${report.totalMaxMarks} (${pct}%) · Grade: ${report.overallGrade}`
                        : 'Awaiting evaluation'}
                    </span>
                  </div>
                </div>

                {isChecking && (
                  <div className="py-20 text-center space-y-3">
                    <div className="inline-block w-6 h-6 border-2 border-black border-t-transparent rounded-full animate-spin" />
                    <p className="text-sm font-semibold">
                      Reading answer sheet photos and checking responses...
                    </p>
                    <p className="text-xs text-neutral-600 max-w-md mx-auto">
                      Verifying handwriting, step-wise calculations, and awarding marks.
                    </p>
                  </div>
                )}

                {!isChecking && !report && (
                  <div className="py-20 text-center space-y-2 border border-dashed border-neutral-400 mt-6 p-6">
                    <p className="text-sm font-semibold">
                      No Solved Sheet Checked Yet
                    </p>
                    <p className="text-xs text-neutral-700 max-w-md mx-auto">
                      Upload photos of the student&apos;s solved paper on the left and
                      click <strong>Check Solved Paper</strong> to generate a full
                      question-by-question marks evaluation sheet here.
                    </p>
                  </div>
                )}

                {!isChecking && report && (
                  <div className="pt-4 space-y-5">
                    {/* Summary & Insights */}
                    <div className="border border-black p-3 space-y-2 text-[12px]">
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-black/30">
                        <span className="font-bold">Teacher Evaluation Summary</span>
                        <span className="font-mono-tabular font-bold">
                          Result: {report.totalAwarded} / {report.totalMaxMarks} ({pct}%)
                        </span>
                      </div>
                      {report.overallSummary && (
                        <p className="italic">{report.overallSummary}</p>
                      )}
                      {report.strengths.length > 0 && (
                        <p>
                          <strong>Strengths:</strong> {report.strengths.join(' · ')}
                        </p>
                      )}
                      {report.areasToImprove.length > 0 && (
                        <p>
                          <strong>Areas to Improve:</strong>{' '}
                          {report.areasToImprove.join(' · ')}
                        </p>
                      )}
                    </div>

                    {/* Question-by-Question Evaluation */}
                    <div className="space-y-3">
                      <h2 className="font-bold uppercase text-[13px] border-b border-black pb-1">
                        Question-Wise Checking &amp; Marks Breakdown
                      </h2>

                      {report.questionResults.map((q) => (
                        <div
                          key={q.id}
                          className="question-block border-b border-black/25 pb-2.5 space-y-1 text-[12px]"
                        >
                          <div className="flex items-baseline justify-between gap-3">
                            <span className="font-bold">
                              {q.questionNumber}. {q.questionSummary}
                            </span>
                            <span className="font-mono-tabular font-bold shrink-0">
                              [{q.marksAwarded} / {q.maxMarks} ·{' '}
                              {q.status.toUpperCase()}]
                            </span>
                          </div>
                          <p>
                            <strong>Student Answer:</strong> {q.studentAnswerRead}
                          </p>
                          <p className="italic">
                            <strong>Expected Answer:</strong> {q.correctAnswer}
                          </p>
                          <p>
                            <strong>Remarks:</strong> {q.feedback}
                          </p>
                          {q.stepBreakdown && (
                            <p className="text-[11.5px] text-neutral-800">
                              <strong>Marking Steps:</strong> {q.stepBreakdown}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="pt-6 mt-8 border-t border-black flex items-center justify-between text-[11px]">
                <span>Examiner Signature: ____________________</span>
                <span>
                  {report
                    ? `Final Marks: ${report.totalAwarded} / ${report.totalMaxMarks}`
                    : 'ParikshaPress Evaluation'}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
