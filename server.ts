import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI, Type } from '@google/genai';
import { createServer as createViteServer } from 'vite';
import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth as getAdminAuth } from 'firebase-admin/auth';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let firebaseAdminReady = false;
try {
  const cfgPath = path.resolve(__dirname, 'firebase-applet-config.json');
  if (fs.existsSync(cfgPath)) {
    const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as { projectId?: string };
    if (cfg.projectId && cfg.projectId !== 'remixed-project-id') {
      if (!getApps().length) {
        initializeApp({ projectId: cfg.projectId });
      }
      firebaseAdminReady = true;
    }
  }
} catch (err) {
  console.warn('Could not initialize Firebase Admin SDK:', err);
}

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const MODEL_NAME = 'gemini-4-hydrogen';

interface IncomingImage {
  name?: string;
  mimeType: string;
  base64: string;
  note?: string;
}

interface IncomingSection {
  id: string;
  code: string;
  title: string;
  questionType: string;
  questionCount: number;
  attemptCount: number;
  marksPerQuestion: number;
  instructions: string;
  topicHint?: string;
}

interface GenerateTestBody {
  images: IncomingImage[];
  config: {
    targetTotalMarks: number;
    language: string;
    difficulty: string;
    topicFocus?: string;
    header: {
      institutionName: string;
      examTitle: string;
      subject: string;
      grade: string;
      duration: string;
    };
    sections: IncomingSection[];
  };
}

interface RegenerateQuestionBody {
  images: IncomingImage[];
  config: {
    language: string;
    difficulty: string;
    subject: string;
    grade: string;
  };
  section: IncomingSection;
  existingPrompt: string;
  instruction?: string;
}

const QUESTION_TYPE_LABELS: Record<string, string> = {
  mcq: 'Multiple Choice Question (MCQ with 4 options A, B, C, D)',
  true_false: 'True or False statement',
  fill_blank: 'Fill in the Blanks (use _____ for blanks)',
  very_short: 'Very Short Answer Question (1 line / 1-2 sentences)',
  short: 'Short Answer Question (30-50 words)',
  long: 'Long / Descriptive Answer Question (80-150 words)',
  assertion_reason:
    'Assertion & Reasoning Question (provide Assertion (A) and Reason (R) in prompt, and 4 standard A/B/C/D options)',
  case_study:
    'Case Study / Passage Based Question (provide a short context passage in `passage` and 3-4 sub-questions in `subQuestions`)',
  match_following:
    'Match the Following (provide 4-5 pairs in `matchPairs` with `left` and `right` items shuffled conceptually in the question)',
  numerical: 'Numerical / Problem Solving Question with clear given values',
};

function formatApiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('PERMISSION_DENIED') || raw.includes('API_KEY_INVALID') || raw.includes('403')) {
    return {
      status: 403,
      message:
        'Gemini API key permission or validation failed. Please check the API key in the Settings > Secrets panel.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      message:
        'Rate limit reached for the Gemini API. Please wait a moment and try again.',
    };
  }
  if (raw.includes('NOT_FOUND') || raw.includes('404')) {
    return {
      status: 404,
      message: `Model ${MODEL_NAME} could not be reached. Please try again.`,
    };
  }
  return {
    status: 500,
    message: raw || 'Failed to generate test paper.',
  };
}

function stripJsonFences(text: string): string {
  const trimmed = text.trim();
  if (trimmed.startsWith('```')) {
    return trimmed.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  }
  return trimmed;
}

async function requireFirebaseAuth(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  if (!firebaseAdminReady) {
    res.status(503).json({
      error: 'Authentication service is not configured yet.',
    });
    return;
  }

  const authHeader = req.headers.authorization || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    res.status(401).json({
      error: 'Please sign in with Google before performing this action.',
    });
    return;
  }

  try {
    const decoded = await getAdminAuth().verifyIdToken(match[1]);
    if (!decoded.uid || decoded.email_verified !== true) {
      res.status(403).json({
        error: 'A verified Google account is required to continue.',
      });
      return;
    }
    (req as Request & { uid?: string }).uid = decoded.uid;
    next();
  } catch {
    res.status(401).json({
      error: 'Your Google sign-in session expired. Please sign in again.',
    });
  }
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '50mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.get('/google9e11edcf55f09ed9.html', (_req: Request, res: Response) => {
    res.type('text/html').send('google-site-verification: google9e11edcf55f09ed9.html');
  });

  app.get('/robots.txt', (req: Request, res: Response) => {
    const origin = (process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/+$/, '');
    res.type('text/plain').send(`User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: ${origin}/sitemap.xml\n`);
  });

  app.get('/sitemap.xml', (req: Request, res: Response) => {
    const origin = (process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/+$/, '');
    const today = new Date().toISOString().split('T')[0];
    res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${origin}/</loc>
    <lastmod>${today}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>1.0</priority>
  </url>
</urlset>`);
  });

  app.post('/api/generate-test', requireFirebaseAuth, async (req: Request, res: Response) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        res.status(500).json({
          error: 'GEMINI_API_KEY is not configured in Settings > Secrets.',
        });
        return;
      }

      const body = req.body as GenerateTestBody;
      const images = Array.isArray(body?.images) ? body.images : [];
      const config = body?.config;

      if (!config || !Array.isArray(config.sections) || config.sections.length === 0) {
        res.status(400).json({ error: 'Please configure at least one section before generating.' });
        return;
      }

      if (images.length === 0 && !config.topicFocus?.trim()) {
        res.status(400).json({
          error: 'Please upload at least one study material photo or specify a topic focus.',
        });
        return;
      }

      const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];

      images.forEach((img, idx) => {
        if (img?.base64 && img?.mimeType) {
          parts.push({
            inlineData: {
              mimeType: img.mimeType,
              data: img.base64,
            },
          });
          if (img.note?.trim()) {
            parts.push({
              text: `[Source Image ${idx + 1}${img.name ? ` - ${img.name}` : ''} Note: ${img.note.trim()}]`,
            });
          }
        }
      });

      const sectionSpecs = config.sections
        .map((sec, idx) => {
          const typeDesc = QUESTION_TYPE_LABELS[sec.questionType] || sec.questionType;
          const totalSecMarks = sec.attemptCount * sec.marksPerQuestion;
          return [
            `${idx + 1}. Section ID: "${sec.id}" | Code: "${sec.code}" | Title: "${sec.title}"`,
            `   - Format: ${typeDesc} (type key: "${sec.questionType}")`,
            `   - Generate EXACTLY ${sec.questionCount} questions`,
            `   - Student attempts ${sec.attemptCount} of ${sec.questionCount} | Marks per question: ${sec.marksPerQuestion} | Section total: ${totalSecMarks} marks`,
            `   - Section Instructions: ${sec.instructions}`,
            sec.topicHint?.trim() ? `   - Special Topic/Focus Hint for this section: ${sec.topicHint.trim()}` : '',
          ]
            .filter(Boolean)
            .join('\n');
        })
        .join('\n\n');

      const calculatedTotal = config.sections.reduce(
        (sum, s) => sum + Number(s.attemptCount) * Number(s.marksPerQuestion),
        0
      );

      const promptText = `You are an expert academic examiner and question paper setter.
Carefully inspect all uploaded study material images (textbook pages, handwritten notes, worksheets, or diagrams) and create a formal, print-ready examination paper strictly grounded in the concepts, facts, definitions, formulas, and content visible in the uploaded material.

EXAM METADATA:
- Institution: ${config.header.institutionName || 'Academic Examination'}
- Exam Title: ${config.header.examTitle || 'Assessment Test'}
- Subject: ${config.header.subject || 'General'}
- Class / Grade: ${config.header.grade || 'Not specified'}
- Duration: ${config.header.duration || '1 Hour'}
- Total Marks: ${calculatedTotal}
- Difficulty Level: ${config.difficulty}
- Output Language: ${config.language}
${config.topicFocus?.trim() ? `- Additional Instructions / Focus Topics: ${config.topicFocus.trim()}` : ''}

REQUIRED SECTIONS & BLUEPRINT (follow counts, types, and marks EXACTLY):
${sectionSpecs}

STRICT RULES:
1. Return ONLY valid JSON matching the schema. No markdown commentary.
2. Every section MUST match the exact \`sectionId\`, \`code\`, \`title\`, \`questionType\`, \`attemptCount\`, \`marksPerQuestion\`, and \`instructions\` provided above.
3. Each section MUST contain the EXACT requested \`questionCount\` number of questions.
4. Keep questions clean, unambiguous, black-and-white print friendly (avoid saying "look at the colored red line"; describe cleanly in text/ASCII if needed, or ask conceptual/calculation questions based on the uploaded content).
5. Formatting by type:
   - "mcq": \`options\` must have 4 plain option strings (without "A.", "B." prefixes—just the option text).
   - "assertion_reason": \`prompt\` must clearly state "Assertion (A): ...\\nReason (R): ..." and \`options\` must have the 4 standard Assertion-Reason choices.
   - "case_study": \`passage\` must contain a concise case/reading passage derived from the uploaded images, and \`subQuestions\` must contain 2 to 4 short sub-questions summing up to the question's marks.
   - "match_following": \`matchPairs\` must contain 4 to 5 pairs of \`{ left, right }\` where \`left\` is Column A item and \`right\` is its matching Column B item (our UI/PDF generator will display Column B shuffled cleanly or matched in the Answer Key!).
   - "fill_blank": include clear underscores \`________\` in \`prompt\`.
   - "true_false": state a clear statement in \`prompt\` and set \`answer\` to "True" or "False" with a brief reason.
   - "very_short", "short", "long", "numerical": set \`prompt\` clearly and provide a complete model answer / solution steps in \`answer\` plus \`markingHint\` (e.g. "1 mark for formula, 2 marks for substitution & final answer").
6. If \`language\` is "Hindi", write questions, options, and answers in clean Hindi (Devanagari script). If "Bilingual (English + Hindi)", provide each question in English followed by Hindi translation on a new line.
7. Number questions continuously across the whole paper starting from 1.`;

      parts.push({ text: promptText });

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: { parts },
        config: {
          systemInstruction:
            'You are a meticulous school & college exam paper setter. Output strictly structured JSON matching the requested schema.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              sourceSummary: {
                type: Type.STRING,
                description: '1-2 sentence summary of the topics detected from the uploaded images.',
              },
              sections: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    sectionId: { type: Type.STRING },
                    code: { type: Type.STRING },
                    title: { type: Type.STRING },
                    questionType: { type: Type.STRING },
                    attemptCount: { type: Type.INTEGER },
                    marksPerQuestion: { type: Type.NUMBER },
                    instructions: { type: Type.STRING },
                    questions: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          questionNumber: { type: Type.INTEGER },
                          prompt: { type: Type.STRING },
                          marks: { type: Type.NUMBER },
                          passage: { type: Type.STRING },
                          options: {
                            type: Type.ARRAY,
                            items: { type: Type.STRING },
                          },
                          subQuestions: {
                            type: Type.ARRAY,
                            items: { type: Type.STRING },
                          },
                          matchPairs: {
                            type: Type.ARRAY,
                            items: {
                              type: Type.OBJECT,
                              properties: {
                                left: { type: Type.STRING },
                                right: { type: Type.STRING },
                              },
                              required: ['left', 'right'],
                            },
                          },
                          answer: { type: Type.STRING },
                          markingHint: { type: Type.STRING },
                        },
                        required: ['questionNumber', 'prompt', 'marks', 'answer'],
                      },
                    },
                  },
                  required: ['sectionId', 'code', 'title', 'questionType', 'questions'],
                },
              },
            },
            required: ['sourceSummary', 'sections'],
          },
        },
      });

      const rawText = stripJsonFences(response.text ?? '{}');
      const parsed = JSON.parse(rawText) as {
        sourceSummary?: string;
        sections?: Array<{
          sectionId?: string;
          code?: string;
          title?: string;
          questionType?: string;
          attemptCount?: number;
          marksPerQuestion?: number;
          instructions?: string;
          questions?: Array<{
            questionNumber?: number;
            prompt: string;
            marks?: number;
            passage?: string;
            options?: string[];
            subQuestions?: string[];
            matchPairs?: Array<{ left: string; right: string }>;
            answer: string;
            markingHint?: string;
          }>;
        }>;
      };

      let runningNumber = 1;
      const normalizedSections = config.sections.map((blueprint, sIdx) => {
        const matched =
          parsed.sections?.find((s) => s.sectionId === blueprint.id) || parsed.sections?.[sIdx];
        const rawQuestions = matched?.questions ?? [];
        const questions = rawQuestions.map((q, qIdx) => ({
          id: `${blueprint.id}-q-${qIdx + 1}-${Date.now()}`,
          questionNumber: runningNumber++,
          type: blueprint.questionType,
          marks: Number(blueprint.marksPerQuestion),
          prompt: q.prompt || `Question ${qIdx + 1}`,
          passage: q.passage || undefined,
          options: Array.isArray(q.options) && q.options.length > 0 ? q.options : undefined,
          subQuestions:
            Array.isArray(q.subQuestions) && q.subQuestions.length > 0
              ? q.subQuestions
              : undefined,
          matchPairs:
            Array.isArray(q.matchPairs) && q.matchPairs.length > 0 ? q.matchPairs : undefined,
          answer: q.answer || '',
          markingHint: q.markingHint || undefined,
        }));

        return {
          id: blueprint.id,
          code: blueprint.code,
          title: blueprint.title,
          questionType: blueprint.questionType,
          attemptCount: blueprint.attemptCount,
          marksPerQuestion: blueprint.marksPerQuestion,
          instructions: blueprint.instructions,
          questions,
        };
      });

      res.json({
        generatedAt: new Date().toISOString(),
        sourceSummary:
          parsed.sourceSummary || 'Generated from uploaded study material.',
        totalMarks: calculatedTotal,
        sections: normalizedSections,
      });
    } catch (err) {
      console.error('Error in /api/generate-test:', err);
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/regenerate-question', requireFirebaseAuth, async (req: Request, res: Response) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        res.status(500).json({
          error: 'GEMINI_API_KEY is not configured in Settings > Secrets.',
        });
        return;
      }

      const body = req.body as RegenerateQuestionBody;
      const images = Array.isArray(body?.images) ? body.images : [];
      const { config, section, existingPrompt, instruction } = body;

      const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
      images.forEach((img) => {
        if (img?.base64 && img?.mimeType) {
          parts.push({
            inlineData: {
              mimeType: img.mimeType,
              data: img.base64,
            },
          });
        }
      });

      const typeDesc = QUESTION_TYPE_LABELS[section.questionType] || section.questionType;
      parts.push({
        text: `Generate ONE fresh, different replacement exam question based on the uploaded study material.
Subject: ${config.subject || 'General'} | Grade: ${config.grade || 'General'} | Difficulty: ${config.difficulty} | Language: ${config.language}
Section: ${section.code} (${section.title})
Required Question Format: ${typeDesc}
Marks: ${section.marksPerQuestion}
Previous question to replace (do NOT repeat it): "${existingPrompt}"
${instruction?.trim() ? `Teacher's specific change request: "${instruction.trim()}"` : ''}
${section.topicHint?.trim() ? `Section focus: ${section.topicHint.trim()}` : ''}

Return strictly valid JSON matching the schema.`,
      });

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: { parts },
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              prompt: { type: Type.STRING },
              passage: { type: Type.STRING },
              options: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              subQuestions: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              matchPairs: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    left: { type: Type.STRING },
                    right: { type: Type.STRING },
                  },
                  required: ['left', 'right'],
                },
              },
              answer: { type: Type.STRING },
              markingHint: { type: Type.STRING },
            },
            required: ['prompt', 'answer'],
          },
        },
      });

      const rawText = stripJsonFences(response.text ?? '{}');
      const q = JSON.parse(rawText);
      res.json({ question: q });
    } catch (err) {
      console.error('Error in /api/regenerate-question:', err);
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/check-paper', requireFirebaseAuth, async (req: Request, res: Response) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        res.status(500).json({
          error: 'GEMINI_API_KEY is not configured in Settings > Secrets.',
        });
        return;
      }

      const body = req.body as {
        solvedImages?: IncomingImage[];
        referenceImages?: IncomingImage[];
        activePaper?: {
          totalMarks: number;
          sections: Array<{
            code: string;
            title: string;
            attemptCount: number;
            marksPerQuestion: number;
            questions: Array<{
              questionNumber: number;
              prompt: string;
              marks: number;
              options?: string[];
              answer: string;
              markingHint?: string;
            }>;
          }>;
        } | null;
        options?: {
          strictness?: string;
          language?: string;
          studentName?: string;
          examTitle?: string;
          subject?: string;
          maxMarks?: number;
          teacherNote?: string;
        };
      };

      const solvedImages = Array.isArray(body?.solvedImages) ? body.solvedImages : [];
      const referenceImages = Array.isArray(body?.referenceImages) ? body.referenceImages : [];
      const activePaper = body?.activePaper || null;
      const opts = body?.options || {};

      if (solvedImages.length === 0) {
        res.status(400).json({
          error: 'Please upload at least one photo of the solved answer sheet to check.',
        });
        return;
      }

      const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];

      if (referenceImages.length > 0) {
        parts.push({
          text: 'REFERENCE QUESTION PAPER / ANSWER KEY / NOTES IMAGES (use these as the authoritative source for questions and correct answers):',
        });
        referenceImages.forEach((img, idx) => {
          if (img?.base64 && img?.mimeType) {
            parts.push({
              inlineData: {
                mimeType: img.mimeType,
                data: img.base64,
              },
            });
            if (img.note?.trim()) {
              parts.push({ text: `[Reference Image ${idx + 1} Note: ${img.note.trim()}]` });
            }
          }
        });
      }

      parts.push({
        text: 'STUDENT SOLVED PAPER / ANSWER SHEET IMAGES (read every handwritten or typed response carefully, page by page):',
      });
      solvedImages.forEach((img, idx) => {
        if (img?.base64 && img?.mimeType) {
          parts.push({
            inlineData: {
              mimeType: img.mimeType,
              data: img.base64,
            },
          });
          if (img.note?.trim()) {
            parts.push({ text: `[Solved Sheet Page ${idx + 1} Note: ${img.note.trim()}]` });
          }
        }
      });

      let rubricContext = '';
      if (activePaper && Array.isArray(activePaper.sections) && activePaper.sections.length > 0) {
        const lines: string[] = [
          `ACTIVE QUESTION PAPER & OFFICIAL ANSWER KEY (Max Marks: ${activePaper.totalMarks}):`,
        ];
        activePaper.sections.forEach((sec) => {
          lines.push(
            `\n${sec.code} (${sec.title}) — Attempt ${sec.attemptCount} of ${sec.questions.length} (${sec.marksPerQuestion} marks each):`
          );
          sec.questions.forEach((q) => {
            const optText = q.options?.length ? ` | Options: ${q.options.map((o, i) => `(${String.fromCharCode(97 + i)}) ${o}`).join(', ')}` : '';
            const hintText = q.markingHint ? ` | Marking Hint: ${q.markingHint}` : '';
            lines.push(
              `Q${q.questionNumber} [${q.marks}m]: ${q.prompt}${optText}\n   Official Answer: ${q.answer}${hintText}`
            );
          });
        });
        rubricContext = lines.join('\n');
      }

      const checkingPrompt = `You are a fair, thorough, and experienced teacher evaluating a student's solved exam paper from uploaded photographs.

${rubricContext ? `${rubricContext}\n` : 'No pre-built paper JSON was provided; identify the questions and answers directly from the uploaded solved paper (and reference images if provided), verify correctness using subject knowledge, and assign appropriate marks.'}

EVALUATION SETTINGS:
- Student Name (if provided): ${opts.studentName?.trim() || 'Detect from sheet if written, otherwise "Student"'}
- Exam Title: ${opts.examTitle?.trim() || 'Checked Test Paper'}
- Subject: ${opts.subject?.trim() || 'General'}
- Target Maximum Marks: ${opts.maxMarks || activePaper?.totalMarks || 'Infer from paper'}
- Checking Strictness: ${opts.strictness || 'Balanced'}
  * "Lenient": reward conceptual understanding even with minor wording/spelling errors.
  * "Balanced": standard step-marking; award partial credit for correct steps/formulas even if final calculation slips.
  * "Strict": deduct marks for missing units, imprecise terminology, missing steps, or incomplete reasoning.
- Feedback Language: ${opts.language || 'English'}
${opts.teacherNote?.trim() ? `- Teacher Special Checking Instructions: ${opts.teacherNote.trim()}` : ''}

INSTRUCTIONS:
1. Carefully read the student's handwriting / marked MCQ ticks / calculations from the solved sheet images.
2. In \`studentAnswerRead\`, faithfully summarize/transcribe what the student wrote (or "Not attempted" if skipped).
3. Compare against the official answer key / reference material / accurate subject solution in \`correctAnswer\`.
4. Award \`marksAwarded\` (out of \`maxMarks\`, supporting 0.5 increments if needed). Ensure \`marksAwarded\` never exceeds \`maxMarks\`.
5. Set \`status\` strictly to one of: "correct", "partial", "incorrect", "unattempted".
6. Provide clear, constructive \`feedback\` explaining exactly where marks were earned or lost, and \`stepBreakdown\` for multi-mark answers.
7. Compute \`totalAwarded\` as the exact sum of \`marksAwarded\` across counted questions, and \`totalMaxMarks\` accurately.
8. If Feedback Language is "Hindi", write feedback, summary, strengths, and areasToImprove in clear Hindi (Devanagari). If "Bilingual (English + Hindi)", provide English + Hindi.
9. Return strictly valid JSON matching the schema.`;

      parts.push({ text: checkingPrompt });

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: { parts },
        config: {
          systemInstruction:
            'You are an expert academic evaluator who inspects student answer sheets carefully and outputs accurate, structured grading JSON.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              studentName: { type: Type.STRING },
              examTitle: { type: Type.STRING },
              subject: { type: Type.STRING },
              totalAwarded: { type: Type.NUMBER },
              totalMaxMarks: { type: Type.NUMBER },
              overallGrade: { type: Type.STRING },
              overallSummary: { type: Type.STRING },
              strengths: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              areasToImprove: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              questionResults: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    questionNumber: { type: Type.STRING },
                    questionSummary: { type: Type.STRING },
                    studentAnswerRead: { type: Type.STRING },
                    correctAnswer: { type: Type.STRING },
                    status: { type: Type.STRING },
                    marksAwarded: { type: Type.NUMBER },
                    maxMarks: { type: Type.NUMBER },
                    feedback: { type: Type.STRING },
                    stepBreakdown: { type: Type.STRING },
                  },
                  required: [
                    'questionNumber',
                    'questionSummary',
                    'studentAnswerRead',
                    'correctAnswer',
                    'status',
                    'marksAwarded',
                    'maxMarks',
                    'feedback',
                  ],
                },
              },
            },
            required: [
              'studentName',
              'totalAwarded',
              'totalMaxMarks',
              'overallGrade',
              'overallSummary',
              'questionResults',
            ],
          },
        },
      });

      const rawText = stripJsonFences(response.text ?? '{}');
      const parsed = JSON.parse(rawText) as {
        studentName?: string;
        examTitle?: string;
        subject?: string;
        totalAwarded?: number;
        totalMaxMarks?: number;
        overallGrade?: string;
        overallSummary?: string;
        strengths?: string[];
        areasToImprove?: string[];
        questionResults?: Array<{
          questionNumber?: string;
          questionSummary?: string;
          studentAnswerRead?: string;
          correctAnswer?: string;
          status?: string;
          marksAwarded?: number;
          maxMarks?: number;
          feedback?: string;
          stepBreakdown?: string;
        }>;
      };

      const validStatuses = new Set(['correct', 'partial', 'incorrect', 'unattempted']);
      const normalizedResults = (parsed.questionResults || []).map((r, idx) => {
        const maxM = Math.max(0.5, Number(r.maxMarks) || 1);
        const awarded = Math.max(0, Math.min(maxM, Number(r.marksAwarded) || 0));
        const status = validStatuses.has(String(r.status))
          ? (String(r.status) as 'correct' | 'partial' | 'incorrect' | 'unattempted')
          : awarded >= maxM
            ? 'correct'
            : awarded > 0
              ? 'partial'
              : 'incorrect';

        return {
          id: `chk-${idx + 1}-${Date.now()}`,
          questionNumber: String(r.questionNumber || `Q${idx + 1}`),
          questionSummary: r.questionSummary || `Question ${idx + 1}`,
          studentAnswerRead: r.studentAnswerRead || 'No response detected',
          correctAnswer: r.correctAnswer || '',
          status,
          marksAwarded: awarded,
          maxMarks: maxM,
          feedback: r.feedback || '',
          stepBreakdown: r.stepBreakdown || undefined,
        };
      });

      const computedAwarded = normalizedResults.reduce((s, q) => s + q.marksAwarded, 0);
      const computedMax =
        Number(opts.maxMarks) ||
        activePaper?.totalMarks ||
        normalizedResults.reduce((s, q) => s + q.maxMarks, 0) ||
        Number(parsed.totalMaxMarks) ||
        0;

      res.json({
        checkedAt: new Date().toISOString(),
        studentName: opts.studentName?.trim() || parsed.studentName || 'Student',
        examTitle: opts.examTitle?.trim() || parsed.examTitle || 'Checked Test Paper',
        subject: opts.subject?.trim() || parsed.subject || 'General',
        totalAwarded: Math.round(computedAwarded * 100) / 100,
        totalMaxMarks: computedMax,
        overallGrade: parsed.overallGrade || 'Evaluated',
        overallSummary: parsed.overallSummary || '',
        strengths: Array.isArray(parsed.strengths) ? parsed.strengths : [],
        areasToImprove: Array.isArray(parsed.areasToImprove) ? parsed.areasToImprove : [],
        questionResults: normalizedResults,
      });
    } catch (err) {
      console.error('Error in /api/check-paper:', err);
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/generate-mcq-quiz', requireFirebaseAuth, async (req: Request, res: Response) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        res.status(500).json({
          error: 'GEMINI_API_KEY is not configured in Settings > Secrets.',
        });
        return;
      }

      const body = req.body as {
        images?: IncomingImage[];
        quizConfig?: {
          title?: string;
          subject?: string;
          questionCount?: number;
          marksPerQuestion?: number;
          negativeMarks?: number;
          difficulty?: string;
          language?: string;
          topicFocus?: string;
        };
      };

      const images = Array.isArray(body?.images) ? body.images : [];
      const cfg = body?.quizConfig || {};
      const questionCount = Math.min(50, Math.max(1, Math.round(Number(cfg.questionCount) || 10)));
      const marksPerQuestion = Math.max(0.5, Number(cfg.marksPerQuestion) || 1);
      const negativeMarks = Math.max(0, Number(cfg.negativeMarks) || 0);
      const difficulty = cfg.difficulty || 'Balanced';
      const language = cfg.language || 'English';
      const topicFocus = (cfg.topicFocus || '').trim();
      const subject = (cfg.subject || '').trim();
      const title = (cfg.title || '').trim();

      if (images.length === 0 && !topicFocus && !subject) {
        res.status(400).json({
          error: 'Please upload at least one study photo or enter a subject / topic to generate MCQs.',
        });
        return;
      }

      const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
      images.forEach((img, idx) => {
        if (img?.base64 && img?.mimeType) {
          parts.push({
            inlineData: {
              mimeType: img.mimeType,
              data: img.base64,
            },
          });
          if (img.note?.trim()) {
            parts.push({
              text: `[Study Material Image ${idx + 1}${img.name ? ` - ${img.name}` : ''} Note: ${img.note.trim()}]`,
            });
          }
        }
      });

      const quizPrompt = `You are an expert academic quiz creator.
${images.length > 0 ? 'Carefully study all uploaded textbook/notes images and create high-quality Multiple Choice Questions strictly grounded in that material.' : 'Create high-quality, accurate Multiple Choice Questions on the requested subject and topic.'}

QUIZ SETTINGS:
- Quiz Title: ${title || 'Practice MCQ Quiz'}
- Subject: ${subject || 'General'}
- EXACT Number of MCQs Required: ${questionCount}
- Difficulty Level: ${difficulty}
- Output Language: ${language}
${topicFocus ? `- Topic / Chapter Focus: ${topicFocus}` : ''}

STRICT RULES:
1. Generate EXACTLY ${questionCount} distinct MCQs.
2. Each MCQ MUST have:
   - \`questionNumber\`: 1 to ${questionCount}
   - \`prompt\`: clear, unambiguous question text
   - \`options\`: array of EXACTLY 4 plain option strings (do NOT include prefixes like "A.", "(a)", "1." inside the option string itself)
   - \`correctIndex\`: integer 0, 1, 2, or 3 indicating the single right option in \`options\`
   - \`explanation\`: concise 1-2 sentence explanation of why that option is correct
   - \`topic\`: short 2-4 word subtopic tag (e.g. "Ohm's Law", "Cell Division")
3. Vary \`correctIndex\` naturally across 0, 1, 2, 3 so the correct option is not always at the same position.
4. If Language is "Hindi", write questions, options, explanations, and title in clear Hindi (Devanagari script). If "Bilingual (English + Hindi)", provide English followed by Hindi translation for questions and options.
5. Return ONLY valid JSON matching the schema.`;

      parts.push({ text: quizPrompt });

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: { parts },
        config: {
          systemInstruction:
            'You are an expert exam quiz author. Output strictly structured JSON matching the schema with accurate MCQs and verified correctIndex.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              sourceSummary: { type: Type.STRING },
              questions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    questionNumber: { type: Type.INTEGER },
                    prompt: { type: Type.STRING },
                    options: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                    correctIndex: { type: Type.INTEGER },
                    explanation: { type: Type.STRING },
                    topic: { type: Type.STRING },
                  },
                  required: ['questionNumber', 'prompt', 'options', 'correctIndex', 'explanation'],
                },
              },
            },
            required: ['sourceSummary', 'questions'],
          },
        },
      });

      const rawText = stripJsonFences(response.text ?? '{}');
      const parsed = JSON.parse(rawText) as {
        title?: string;
        sourceSummary?: string;
        questions?: Array<{
          questionNumber?: number;
          prompt?: string;
          options?: string[];
          correctIndex?: number;
          explanation?: string;
          topic?: string;
        }>;
      };

      const rawQuestions = Array.isArray(parsed.questions) ? parsed.questions.slice(0, questionCount) : [];
      if (rawQuestions.length === 0) {
        throw new Error('Could not generate MCQs from the provided input. Please try again.');
      }

      const now = Date.now();
      const normalizedQuestions = rawQuestions.map((q, idx) => {
        const cleanedOptions = (Array.isArray(q.options) ? q.options : [])
          .map((opt) =>
            String(opt || '')
              .replace(/^\s*(?:\([a-dA-D1-4]\)|[a-dA-D][).:])\s*/u, '')
              .trim()
          )
          .filter(Boolean)
          .slice(0, 4);

        while (cleanedOptions.length < 4) {
          cleanedOptions.push(`Option ${String.fromCharCode(65 + cleanedOptions.length)}`);
        }

        const rawIdx = Number(q.correctIndex);
        const safeCorrectIndex =
          Number.isInteger(rawIdx) && rawIdx >= 0 && rawIdx < 4 ? rawIdx : 0;

        return {
          id: `mcq-${now}-${idx + 1}`,
          questionNumber: idx + 1,
          prompt: (q.prompt || `Question ${idx + 1}`).trim(),
          options: cleanedOptions,
          correctIndex: safeCorrectIndex,
          explanation: (q.explanation || 'Review the highlighted concept from your notes.').trim(),
          topic: q.topic?.trim() || undefined,
        };
      });

      res.json({
        id: `quiz-${now}`,
        generatedAt: new Date().toISOString(),
        title: title || parsed.title?.trim() || 'MCQ Practice Quiz',
        subject: subject || 'General',
        sourceSummary:
          parsed.sourceSummary?.trim() ||
          (images.length > 0
            ? 'Generated from uploaded study material.'
            : `Generated on ${topicFocus || subject || 'selected topic'}.`),
        marksPerQuestion,
        negativeMarks,
        language,
        questions: normalizedQuestions,
      });
    } catch (err) {
      console.error('Error in /api/generate-mcq-quiz:', err);
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT || 3000);
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
