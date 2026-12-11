import React from 'react';
import {
  Award,
  CheckCircle2,
  FileDown,
  HelpCircle,
  Loader2,
  RotateCcw,
  Sparkles,
  XCircle,
} from 'lucide-react';
import type { GeneratedMcqQuiz } from '../types/exam';
import { computeMcqQuizSummary } from '../utils/quizScoring';

interface McqQuizStageProps {
  quiz: GeneratedMcqQuiz | null;
  answers: Record<string, number>;
  showResultPanel: boolean;
  isGenerating: boolean;
  resultSectionRef: React.RefObject<HTMLDivElement | null>;
  onSelectOption: (questionId: string, optionIndex: number) => void;
  onFinishQuiz: () => void;
  onRetakeQuiz: () => void;
  onRetryWrongOnly: () => void;
  onGenerateQuiz: () => void;
  onDownloadPdf: (mode: 'questions' | 'with_key') => void;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D'];

export const McqQuizStage: React.FC<McqQuizStageProps> = ({
  quiz,
  answers,
  showResultPanel,
  isGenerating,
  resultSectionRef,
  onSelectOption,
  onFinishQuiz,
  onRetakeQuiz,
  onRetryWrongOnly,
  onGenerateQuiz,
  onDownloadPdf,
}) => {
  if (isGenerating) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 drafting-desk">
        <div className="bg-white border border-[#DCE4E1] rounded-xl px-8 py-7 max-w-md text-center shadow-xs space-y-3">
          <Loader2 className="w-8 h-8 animate-spin text-[#0F766E] mx-auto" />
          <h3 className="text-base font-semibold text-slate-900">
            Generating your MCQ Quiz...
          </h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            Preparing questions, 4 balanced options, verified answers, and clear explanations.
          </p>
        </div>
      </div>
    );
  }

  if (!quiz) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 drafting-desk">
        <div className="bg-white border border-[#DCE4E1] rounded-xl p-8 max-w-lg text-center shadow-xs space-y-4">
          <div className="mx-auto w-11 h-11 rounded-xl border border-[#99F6E4] bg-[#F0FDFA] flex items-center justify-center text-[#0F766E]">
            <HelpCircle className="w-5 h-5" />
          </div>
          <div className="space-y-1.5">
            <h3 className="text-base font-semibold text-slate-900">
              Interactive MCQ Practice Quiz
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Set any custom number of MCQs on the left, enter a topic or attach study photos,
              then click options here to see instant marks, right/wrong explanations, final
              remarks, and download the MCQ PDF.
            </p>
          </div>
          <button
            type="button"
            onClick={onGenerateQuiz}
            className="btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold rounded-lg shadow-xs transition-colors"
          >
            <Sparkles className="w-4 h-4" />
            Generate MCQ Quiz
          </button>
        </div>
      </div>
    );
  }

  const summary = computeMcqQuizSummary(quiz, answers);
  const allAnswered = summary.attempted === summary.totalQuestions;
  const shouldShowResult = showResultPanel || summary.attempted > 0;

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-[#E5ECE9]">
      {/* Top Interactive Toolbar */}
      <div className="no-print bg-white border-b border-[#DCE4E1] px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 min-w-0">
          <div className="text-xs sm:text-sm font-semibold text-slate-900 truncate max-w-[240px]">
            {quiz.title}
          </div>
          <div className="flex items-center gap-2 text-xs font-mono-tabular">
            <span className="px-2 py-0.5 rounded bg-[#F0FDFA] border border-[#99F6E4] text-[#0F766E] font-bold">
              Score: {summary.score} / {summary.totalMarks}
            </span>
            <span className="text-slate-600">
              {summary.attempted}/{summary.totalQuestions} Answered
            </span>
            {summary.attempted > 0 && (
              <span className="text-slate-700 font-semibold">{summary.percentage}%</span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onFinishQuiz}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#0F766E] text-white hover:bg-[#115E59] transition-colors whitespace-nowrap"
          >
            {allAnswered ? 'View Final Remarks' : 'Finish & Remarks'}
          </button>
          <button
            type="button"
            onClick={onRetakeQuiz}
            className="px-2.5 py-1.5 rounded-lg text-xs font-medium border border-[#DCE4E1] bg-white text-slate-700 hover:border-[#0F766E] hover:text-[#0F766E] inline-flex items-center gap-1 transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Retake
          </button>
          <button
            type="button"
            onClick={() => onDownloadPdf('questions')}
            className="px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-[#DCE4E1] bg-white text-slate-800 hover:border-[#0F766E] hover:text-[#0F766E] inline-flex items-center gap-1 transition-colors whitespace-nowrap"
          >
            <FileDown className="w-3.5 h-3.5" />
            MCQs PDF
          </button>
          <button
            type="button"
            onClick={() => onDownloadPdf('with_key')}
            className="px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-[#99F6E4] bg-[#F0FDFA] text-[#0F766E] hover:bg-[#CCFBF1] inline-flex items-center gap-1 transition-colors whitespace-nowrap"
          >
            <FileDown className="w-3.5 h-3.5" />
            MCQs + Key PDF
          </button>
        </div>
      </div>

      {/* Scrollable Quiz Questions + Final Result Card */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 drafting-desk">
        <div className="max-w-3xl mx-auto space-y-5">
          {/* Quiz Header Summary */}
          <div className="bg-white border border-[#DCE4E1] rounded-xl p-5 shadow-xs space-y-2">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h1 className="font-display text-lg font-bold text-slate-900">
                  {quiz.title}
                </h1>
                <p className="text-xs text-slate-600 mt-0.5">
                  Subject: <strong className="text-slate-800">{quiz.subject}</strong> ·{' '}
                  {quiz.questions.length} MCQs · +{quiz.marksPerQuestion} mark each
                  {quiz.negativeMarks > 0 ? ` · -${quiz.negativeMarks} negative` : ''}
                </p>
              </div>
              <span className="text-xs font-mono-tabular font-semibold text-[#0F766E] bg-[#F0FDFA] border border-[#99F6E4] px-2.5 py-1 rounded-md">
                Max Marks: {summary.totalMarks}
              </span>
            </div>
            {quiz.sourceSummary && (
              <p className="text-xs text-slate-600 border-t border-slate-100 pt-2">
                {quiz.sourceSummary}
              </p>
            )}
          </div>

          {/* Question Cards */}
          {quiz.questions.map((q) => {
            const pickedIndex = answers[q.id];
            const isAnswered = typeof pickedIndex === 'number';
            const isCorrect = isAnswered && pickedIndex === q.correctIndex;

            return (
              <div
                key={q.id}
                id={`mcq-q-${q.id}`}
                className="bg-white border border-[#DCE4E1] rounded-xl p-5 shadow-xs space-y-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1 flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono-tabular font-bold text-slate-900">
                        Question {q.questionNumber}
                      </span>
                      {q.topic && (
                        <>
                          <span>·</span>
                          <span className="text-slate-600">{q.topic}</span>
                        </>
                      )}
                    </div>
                    <p className="text-[15px] font-medium text-slate-900 leading-relaxed whitespace-pre-line">
                      {q.prompt}
                    </p>
                  </div>

                  <div className="shrink-0 text-xs font-mono-tabular font-semibold">
                    {!isAnswered ? (
                      <span className="text-slate-500">[{quiz.marksPerQuestion}M]</span>
                    ) : isCorrect ? (
                      <span className="inline-flex items-center gap-1 text-[#0F766E] bg-[#ECFDF5] border border-[#99F6E4] px-2 py-0.5 rounded">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        +{quiz.marksPerQuestion}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-red-700 bg-red-50 border border-red-200 px-2 py-0.5 rounded">
                        <XCircle className="w-3.5 h-3.5" />
                        {quiz.negativeMarks > 0 ? `-${quiz.negativeMarks}` : '0'}
                      </span>
                    )}
                  </div>
                </div>

                {/* Clickable Options */}
                <div className="space-y-2">
                  {q.options.map((opt, optIdx) => {
                    const letter = OPTION_LETTERS[optIdx] || String(optIdx + 1);
                    const isPickedOption = pickedIndex === optIdx;
                    const isTrueAnswer = q.correctIndex === optIdx;

                    let cardClass =
                      'border-[#DCE4E1] bg-white text-slate-800 hover:border-[#0F766E] hover:bg-[#F0FDFA] cursor-pointer';
                    let badgeClass =
                      'border-slate-300 bg-[#F7FAF9] text-slate-700';

                    if (isAnswered) {
                      if (isTrueAnswer) {
                        cardClass =
                          'border-[#0F766E] bg-[#ECFDF5] text-[#064E3B] cursor-default';
                        badgeClass =
                          'border-[#0F766E] bg-[#0F766E] text-white';
                      } else if (isPickedOption && !isTrueAnswer) {
                        cardClass =
                          'border-red-400 bg-red-50 text-red-950 cursor-default';
                        badgeClass =
                          'border-red-600 bg-red-600 text-white';
                      } else {
                        cardClass =
                          'border-slate-200 bg-slate-50/70 text-slate-500 opacity-75 cursor-default';
                        badgeClass =
                          'border-slate-200 bg-white text-slate-400';
                      }
                    }

                    return (
                      <button
                        key={optIdx}
                        type="button"
                        disabled={isAnswered}
                        onClick={() => onSelectOption(q.id, optIdx)}
                        className={`w-full text-left px-3.5 py-2.5 rounded-lg border transition-colors flex items-center justify-between gap-3 ${cardClass}`}
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <span
                            className={`w-6 h-6 rounded-md border text-xs font-bold font-mono-tabular flex items-center justify-center shrink-0 mt-0.5 ${badgeClass}`}
                          >
                            {letter}
                          </span>
                          <span className="text-sm leading-snug break-words">{opt}</span>
                        </div>

                        {isAnswered && isTrueAnswer && (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F766E] shrink-0">
                            <CheckCircle2 className="w-4 h-4" />
                            <span className="hidden sm:inline">Correct</span>
                          </span>
                        )}
                        {isAnswered && isPickedOption && !isTrueAnswer && (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-700 shrink-0">
                            <XCircle className="w-4 h-4" />
                            <span className="hidden sm:inline">Your choice</span>
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Explanation shown right after answering */}
                {isAnswered && (
                  <div className="rounded-lg border border-slate-200 bg-[#F7FAF9] px-3.5 py-2.5 text-xs text-slate-700 leading-relaxed">
                    <strong className="text-slate-900">Explanation:</strong> {q.explanation}
                  </div>
                )}
              </div>
            );
          })}

          {/* Final Result & Performance Remarks Card */}
          {shouldShowResult && (
            <div
              ref={resultSectionRef}
              id="mcq-quiz-result"
              className="bg-white border-2 border-[#0F766E] rounded-xl p-6 shadow-xs space-y-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#DCE4E1] pb-4">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#F0FDFA] border border-[#99F6E4] flex items-center justify-center text-[#0F766E] shrink-0">
                    <Award className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-xs font-semibold uppercase tracking-wider text-[#0F766E]">
                      Final Quiz Result & Remarks
                    </div>
                    <h2 className="font-display text-lg font-bold text-slate-900 mt-0.5">
                      {summary.standing}
                    </h2>
                  </div>
                </div>

                <div className="text-right font-mono-tabular">
                  <div className="text-2xl font-bold text-[#0F766E]">
                    {summary.score} / {summary.totalMarks}
                  </div>
                  <div className="text-xs text-slate-600">
                    Accuracy: <strong>{summary.percentage}%</strong>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono-tabular">
                <div className="rounded-lg border border-[#DCE4E1] bg-[#F7FAF9] p-3">
                  <div className="text-[11px] text-slate-500 uppercase">Attempted</div>
                  <div className="text-base font-bold text-slate-900 mt-0.5">
                    {summary.attempted}/{summary.totalQuestions}
                  </div>
                </div>
                <div className="rounded-lg border border-[#99F6E4] bg-[#F0FDFA] p-3">
                  <div className="text-[11px] text-[#0F766E] uppercase">Correct</div>
                  <div className="text-base font-bold text-[#0F766E] mt-0.5">
                    {summary.correct}
                  </div>
                </div>
                <div className="rounded-lg border border-red-200 bg-red-50 p-3">
                  <div className="text-[11px] text-red-700 uppercase">Wrong</div>
                  <div className="text-base font-bold text-red-700 mt-0.5">
                    {summary.wrong}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 bg-white p-3">
                  <div className="text-[11px] text-slate-500 uppercase">Skipped</div>
                  <div className="text-base font-bold text-slate-700 mt-0.5">
                    {summary.skipped}
                  </div>
                </div>
              </div>

              <div className="rounded-lg border border-[#DCE4E1] bg-[#F7FAF9] p-4 space-y-2">
                <div className="text-xs font-semibold text-slate-800 uppercase tracking-wider">
                  Performance Remarks
                </div>
                <p className="text-sm text-slate-700 leading-relaxed">{summary.remarks}</p>
                {summary.weakTopics.length > 0 && (
                  <p className="text-xs text-slate-600 pt-1">
                    <strong>Topics to revise:</strong> {summary.weakTopics.join(', ')}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={onRetakeQuiz}
                  className="px-4 py-2 rounded-lg text-xs font-semibold border border-[#DCE4E1] bg-white text-slate-800 hover:border-[#0F766E] hover:text-[#0F766E] inline-flex items-center gap-1.5 transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Retake Full Quiz
                </button>
                {summary.wrong > 0 && (
                  <button
                    type="button"
                    onClick={onRetryWrongOnly}
                    className="px-4 py-2 rounded-lg text-xs font-semibold border border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100 inline-flex items-center gap-1.5 transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Retry {summary.wrong} Wrong MCQ{summary.wrong > 1 ? 's' : ''}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onDownloadPdf('questions')}
                  className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#0F766E] text-white hover:bg-[#115E59] inline-flex items-center gap-1.5 transition-colors"
                >
                  <FileDown className="w-3.5 h-3.5" />
                  Download MCQs PDF
                </button>
                <button
                  type="button"
                  onClick={() => onDownloadPdf('with_key')}
                  className="px-4 py-2 rounded-lg text-xs font-semibold border border-[#99F6E4] bg-[#F0FDFA] text-[#0F766E] hover:bg-[#CCFBF1] inline-flex items-center gap-1.5 transition-colors"
                >
                  <FileDown className="w-3.5 h-3.5" />
                  Download MCQs + Key & Result PDF
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
