export type QuestionType =
  | 'mcq'
  | 'true_false'
  | 'fill_blank'
  | 'very_short'
  | 'short'
  | 'long'
  | 'assertion_reason'
  | 'case_study'
  | 'match_following'
  | 'numerical';

export type PaperLanguage = 'English' | 'Hindi' | 'Bilingual (English + Hindi)';

export type DifficultyLevel = 'Easy' | 'Balanced' | 'Challenging' | 'Board Standard';

export type PaperFontStyle = 'serif' | 'sans';

export type PaperBorderStyle = 'none' | 'single' | 'double';

export type PaperFontSize = 'compact' | 'standard' | 'large';

export interface UploadedImage {
  id: string;
  name: string;
  mimeType: string;
  base64: string; // raw base64 without data: prefix
  previewUrl: string;
  note: string;
  width?: number;
  height?: number;
}

export interface SectionBlueprint {
  id: string;
  code: string; // e.g. "Section A"
  title: string; // e.g. "Multiple Choice Questions"
  questionType: QuestionType;
  questionCount: number; // total questions printed in section
  attemptCount: number; // how many student must attempt (e.g. 4 out of 5)
  marksPerQuestion: number;
  instructions: string;
  topicHint: string;
}

export interface PaperHeaderConfig {
  institutionName: string;
  examTitle: string;
  subject: string;
  grade: string;
  duration: string;
  examDate: string;
  showCandidateFields: boolean;
  generalInstructions: string[];
}

export interface PdfLayoutConfig {
  fontStyle: PaperFontStyle;
  fontSize: PaperFontSize;
  borderStyle: PaperBorderStyle;
  mcqColumns: 1 | 2;
  showAnswerLines: boolean;
  showMarksPerQuestion: boolean;
  includeAnswerKeyInPdf: boolean;
  footerText: string;
}

export interface ExamConfig {
  targetTotalMarks: number;
  language: PaperLanguage;
  difficulty: DifficultyLevel;
  topicFocus: string;
  header: PaperHeaderConfig;
  sections: SectionBlueprint[];
  layout: PdfLayoutConfig;
}

export interface MatchPair {
  left: string;
  right: string;
}

export interface GeneratedQuestion {
  id: string;
  questionNumber: number;
  type: QuestionType;
  marks: number;
  prompt: string;
  passage?: string; // for case_study
  options?: string[]; // for mcq or assertion_reason
  subQuestions?: string[]; // for case_study or multi-part
  matchPairs?: MatchPair[]; // for match_following
  orAlternative?: string; // optional internal "OR" question text
  answer: string;
  markingHint?: string;
}

export interface GeneratedSection {
  id: string;
  code: string;
  title: string;
  questionType: QuestionType;
  attemptCount: number;
  marksPerQuestion: number;
  instructions: string;
  questions: GeneratedQuestion[];
}

export interface GeneratedExamPaper {
  generatedAt: string;
  sourceSummary: string;
  totalMarks: number;
  sections: GeneratedSection[];
}

export interface BlueprintPreset {
  id: string;
  name: string;
  totalMarks: number;
  duration: string;
  summary: string;
  sections: Omit<SectionBlueprint, 'id'>[];
}

export type CheckingStrictness = 'Lenient' | 'Balanced' | 'Strict';

export type CheckStatus = 'correct' | 'partial' | 'incorrect' | 'unattempted';

export interface CheckedQuestionResult {
  id: string;
  questionNumber: string;
  questionSummary: string;
  studentAnswerRead: string;
  correctAnswer: string;
  status: CheckStatus;
  marksAwarded: number;
  maxMarks: number;
  feedback: string;
  stepBreakdown?: string;
}

export interface CheckedPaperReport {
  checkedAt: string;
  studentName: string;
  examTitle: string;
  subject: string;
  totalAwarded: number;
  totalMaxMarks: number;
  overallGrade: string;
  overallSummary: string;
  strengths: string[];
  areasToImprove: string[];
  questionResults: CheckedQuestionResult[];
}

export interface SavedTestRecord {
  id: string;
  savedAt: string;
  updatedAt: string;
  title: string;
  subject: string;
  grade: string;
  totalMarks: number;
  questionCount: number;
  config: ExamConfig;
  paper: GeneratedExamPaper;
}

export interface McqQuizQuestion {
  id: string;
  questionNumber: number;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  topic?: string;
}

export interface McqQuizConfig {
  title: string;
  subject: string;
  questionCount: number;
  marksPerQuestion: number;
  negativeMarks: number;
  difficulty: DifficultyLevel;
  language: PaperLanguage;
  topicFocus: string;
}

export interface GeneratedMcqQuiz {
  id: string;
  generatedAt: string;
  title: string;
  subject: string;
  sourceSummary: string;
  marksPerQuestion: number;
  negativeMarks: number;
  language: PaperLanguage;
  questions: McqQuizQuestion[];
}



