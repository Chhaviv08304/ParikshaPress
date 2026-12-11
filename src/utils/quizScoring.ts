import type { GeneratedMcqQuiz, McqQuizQuestion } from '../types/exam';

export interface McqQuizScoreSummary {
  totalQuestions: number;
  attempted: number;
  correct: number;
  wrong: number;
  skipped: number;
  score: number;
  totalMarks: number;
  percentage: number;
  standing: string;
  remarks: string;
  weakTopics: string[];
}

export function computeMcqQuizSummary(
  quiz: GeneratedMcqQuiz,
  answers: Record<string, number>
): McqQuizScoreSummary {
  const totalQuestions = quiz.questions.length;
  const totalMarks = Math.round(totalQuestions * quiz.marksPerQuestion * 100) / 100;

  let attempted = 0;
  let correct = 0;
  let wrong = 0;
  const topicErrors = new Map<string, number>();

  for (const q of quiz.questions) {
    const picked = answers[q.id];
    if (typeof picked === 'number') {
      attempted += 1;
      if (picked === q.correctIndex) {
        correct += 1;
      } else {
        wrong += 1;
        if (q.topic?.trim()) {
          topicErrors.set(q.topic.trim(), (topicErrors.get(q.topic.trim()) || 0) + 1);
        }
      }
    }
  }

  const skipped = totalQuestions - attempted;
  const rawScore = correct * quiz.marksPerQuestion - wrong * quiz.negativeMarks;
  const score = Math.round(rawScore * 100) / 100;
  const percentage = totalMarks > 0 ? Math.max(0, Math.round((score / totalMarks) * 100)) : 0;

  const weakTopics = Array.from(topicErrors.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([topic]) => topic);

  let standing = 'In Progress';
  let remarks = 'Attempt all questions and click Finish Quiz to generate your complete performance remarks.';

  if (attempted > 0) {
    if (percentage >= 90) {
      standing = 'Outstanding Mastery';
      remarks =
        wrong === 0
          ? `Excellent accuracy! You answered all ${correct} attempted MCQs correctly without a single error.`
          : `Strong command over ${quiz.subject || 'the material'} (${percentage}%). Just review the ${wrong} missed question${wrong > 1 ? 's' : ''} below to lock in a 100% score.`;
    } else if (percentage >= 75) {
      standing = 'Very Good Performance';
      remarks = `Solid understanding overall (${correct}/${totalQuestions} correct). ${
        weakTopics.length > 0
          ? `Focus a quick revision on: ${weakTopics.join(', ')}.`
          : 'Revisit the explanations for any missed items to push past 90%.'
      }`;
    } else if (percentage >= 50) {
      standing = 'Good Effort · Needs Revision';
      remarks = `You have a working grasp of the basics (${percentage}%), but ${wrong} wrong answer${wrong > 1 ? 's' : ''} lowered your score${
        quiz.negativeMarks > 0 ? ` (with -${quiz.negativeMarks} negative marking)` : ''
      }. ${weakTopics.length > 0 ? `Prioritize revising: ${weakTopics.join(', ')}.` : 'Review the explanations carefully and retake the missed questions.'}`;
    } else {
      standing = 'Needs Focused Practice';
      remarks = `Keep practicing! Go through each explanation step-by-step${
        weakTopics.length > 0 ? `, especially on ${weakTopics.join(', ')},` : ''
      } and then use "Retry Wrong MCQs" to build confidence.`;
    }

    if (skipped > 0 && attempted < totalQuestions) {
      remarks += ` (${skipped} question${skipped > 1 ? 's' : ''} left unattempted.)`;
    }
  }

  return {
    totalQuestions,
    attempted,
    correct,
    wrong,
    skipped,
    score,
    totalMarks,
    percentage,
    standing,
    remarks,
    weakTopics,
  };
}

export function getWrongMcqQuestions(
  questions: McqQuizQuestion[],
  answers: Record<string, number>
): McqQuizQuestion[] {
  return questions.filter((q) => {
    const picked = answers[q.id];
    return typeof picked === 'number' && picked !== q.correctIndex;
  });
}
