import { jsPDF } from 'jspdf';
import type {
  ExamConfig,
  GeneratedExamPaper,
  GeneratedMcqQuiz,
  GeneratedQuestion,
} from '../types/exam';

function containsNonLatinScript(text: string): boolean {
  // Check for characters outside basic Latin + Latin-1 Supplement + common punctuation
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (
      code > 0x00ff &&
      ![0x2013, 0x2014, 0x2018, 0x2019, 0x201c, 0x201d, 0x2022, 0x2026].includes(code)
    ) {
      return true;
    }
  }
  return false;
}

function collectPaperText(paper: GeneratedExamPaper, config: ExamConfig): string {
  const parts: string[] = [
    config.header.institutionName,
    config.header.examTitle,
    config.header.subject,
    config.header.grade,
    config.header.duration,
    config.layout.footerText,
    ...config.header.generalInstructions,
  ];
  for (const sec of paper.sections) {
    parts.push(sec.code, sec.title, sec.instructions);
    for (const q of sec.questions) {
      parts.push(q.prompt, q.passage || '', q.answer, q.markingHint || '');
      if (q.options) parts.push(...q.options);
      if (q.subQuestions) parts.push(...q.subQuestions);
      if (q.matchPairs) {
        q.matchPairs.forEach((p) => parts.push(p.left, p.right));
      }
    }
  }
  return parts.join(' ');
}

function sanitizeForWinAnsi(text: string): string {
  return text
    .replace(/\u2013/g, '-')
    .replace(/\u2014/g, '--')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2022/g, '*')
    .replace(/\u2026/g, '...')
    .replace(/\u00D7/g, 'x')
    .replace(/\u00F7/g, '/')
    .replace(/\u2212/g, '-')
    .replace(/\u2264/g, '<=')
    .replace(/\u2265/g, '>=')
    .replace(/\u2260/g, '!=')
    .replace(/\u00B0/g, ' deg ')
    .replace(/\u03C0/g, 'pi');
}

export function deterministicShuffleRight(q: GeneratedQuestion): string[] {
  if (!q.matchPairs || q.matchPairs.length === 0) return [];
  const items = q.matchPairs.map((p) => p.right);
  if (items.length <= 1) return items;
  // Deterministic rotation/interleave so Column B is neatly shuffled for students
  const rotated = [...items.slice(1), items[0]];
  return rotated;
}

export function exportExamToPdf(
  paper: GeneratedExamPaper,
  config: ExamConfig,
  mode: 'paper' | 'answer_key' | 'combined' = 'combined'
): void {
  const allText = collectPaperText(paper, config);
  const needsUnicodeCanvas =
    config.language !== 'English' || containsNonLatinScript(allText);

  if (needsUnicodeCanvas) {
    exportMonochromeCanvasPdf(paper, config, mode);
  } else {
    exportVectorPdf(paper, config, mode);
  }
}

/**
 * Pure Black & White Vector A4 PDF (Times / Helvetica) for crisp, selectable English exam papers.
 */
function exportVectorPdf(
  paper: GeneratedExamPaper,
  config: ExamConfig,
  mode: 'paper' | 'answer_key' | 'combined'
): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const fontFamily = config.layout.fontStyle === 'serif' ? 'times' : 'helvetica';
  const baseSize =
    config.layout.fontSize === 'compact' ? 9.5 : config.layout.fontSize === 'large' ? 11.5 : 10.5;

  const pageWidth = 210;
  const pageHeight = 297;
  const marginX = 16;
  const marginTop = 16;
  const marginBottom = 16;
  const contentWidth = pageWidth - marginX * 2;
  let y = marginTop;

  const drawPageFrame = () => {
    doc.setDrawColor(0, 0, 0);
    if (config.layout.borderStyle === 'single') {
      doc.setLineWidth(0.35);
      doc.rect(9, 9, pageWidth - 18, pageHeight - 18);
    } else if (config.layout.borderStyle === 'double') {
      doc.setLineWidth(0.5);
      doc.rect(8, 8, pageWidth - 16, pageHeight - 16);
      doc.setLineWidth(0.2);
      doc.rect(9.5, 9.5, pageWidth - 19, pageHeight - 19);
    }
  };

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > pageHeight - marginBottom) {
      doc.addPage();
      drawPageFrame();
      y = marginTop;
    }
  };

  const writeWrapped = (
    text: string,
    x: number,
    maxW: number,
    size: number,
    style: 'normal' | 'bold' | 'italic' = 'normal',
    lineHeightFactor = 1.35
  ) => {
    doc.setFont(fontFamily, style);
    doc.setFontSize(size);
    doc.setTextColor(0, 0, 0);
    const lines = doc.splitTextToSize(sanitizeForWinAnsi(text), maxW) as string[];
    const step = (size * 0.352778) * lineHeightFactor;
    for (const line of lines) {
      ensureSpace(step + 1);
      doc.text(line, x, y);
      y += step;
    }
  };

  const drawHeader = (subtitleOverride?: string) => {
    drawPageFrame();
    doc.setTextColor(0, 0, 0);
    doc.setDrawColor(0, 0, 0);

    if (config.header.institutionName.trim()) {
      doc.setFont(fontFamily, 'bold');
      doc.setFontSize(baseSize + 4);
      doc.text(
        sanitizeForWinAnsi(config.header.institutionName.toUpperCase()),
        pageWidth / 2,
        y,
        { align: 'center' }
      );
      y += 6;
    }

    const titleText = subtitleOverride || config.header.examTitle || 'Examination Paper';
    doc.setFont(fontFamily, 'bold');
    doc.setFontSize(baseSize + 1.5);
    doc.text(sanitizeForWinAnsi(titleText), pageWidth / 2, y, { align: 'center' });
    y += 5.5;

    doc.setFont(fontFamily, 'normal');
    doc.setFontSize(baseSize);
    const leftMeta = [
      config.header.subject ? `Subject: ${config.header.subject}` : '',
      config.header.grade ? `Class: ${config.header.grade}` : '',
      config.header.examDate ? `Date: ${config.header.examDate}` : '',
    ]
      .filter(Boolean)
      .join('   |   ');
    const rightMeta = `Time: ${config.header.duration || '-'}   |   Max. Marks: ${paper.totalMarks}`;

    doc.text(sanitizeForWinAnsi(leftMeta || 'Subject Examination'), marginX, y);
    doc.text(sanitizeForWinAnsi(rightMeta), pageWidth - marginX, y, { align: 'right' });
    y += 3;

    doc.setLineWidth(0.5);
    doc.line(marginX, y, pageWidth - marginX, y);
    y += 5;

    if (!subtitleOverride && config.header.showCandidateFields) {
      doc.setFont(fontFamily, 'normal');
      doc.setFontSize(baseSize - 0.5);
      doc.text(
        'Student Name: ___________________________    Roll No.: ____________    Section: ______',
        marginX,
        y
      );
      y += 5;
      doc.setLineWidth(0.2);
      doc.line(marginX, y, pageWidth - marginX, y);
      y += 5;
    }

    if (!subtitleOverride && config.header.generalInstructions.length > 0) {
      doc.setFont(fontFamily, 'bold');
      doc.setFontSize(baseSize - 0.5);
      doc.text('General Instructions:', marginX, y);
      y += 4.2;
      config.header.generalInstructions.forEach((inst, i) => {
        writeWrapped(`${i + 1}. ${inst}`, marginX + 2, contentWidth - 2, baseSize - 1, 'normal', 1.25);
      });
      y += 2;
      doc.setLineWidth(0.25);
      doc.line(marginX, y, pageWidth - marginX, y);
      y += 5;
    }
  };

  if (mode === 'paper' || mode === 'combined') {
    drawHeader();

    for (const section of paper.sections) {
      ensureSpace(16);
      const secMarks = section.attemptCount * section.marksPerQuestion;
      const secHeading = `${section.code.toUpperCase()}${section.title ? ` — ${section.title.toUpperCase()}` : ''}`;

      doc.setFont(fontFamily, 'bold');
      doc.setFontSize(baseSize + 1);
      doc.text(sanitizeForWinAnsi(secHeading), marginX, y);
      doc.text(`[${secMarks} Marks]`, pageWidth - marginX, y, { align: 'right' });
      y += 4.5;

      if (section.instructions?.trim()) {
        writeWrapped(
          section.instructions,
          marginX,
          contentWidth,
          baseSize - 1,
          'italic',
          1.25
        );
      }
      y += 2;

      for (const q of section.questions) {
        ensureSpace(14);
        const marksTag = config.layout.showMarksPerQuestion ? `[${q.marks}]` : '';
        const qNumStr = `Q${q.questionNumber}. `;
        doc.setFont(fontFamily, 'bold');
        doc.setFontSize(baseSize);
        const qNumWidth = doc.getTextWidth(qNumStr);
        const rightPad = marksTag ? 16 : 2;

        if (q.passage?.trim()) {
          doc.setFont(fontFamily, 'bold');
          doc.text(qNumStr, marginX, y);
          writeWrapped(
            q.passage,
            marginX + qNumWidth,
            contentWidth - qNumWidth - rightPad,
            baseSize - 0.5,
            'italic',
            1.3
          );
          if (marksTag) {
            doc.setFont(fontFamily, 'bold');
            doc.setFontSize(baseSize - 0.5);
            doc.text(marksTag, pageWidth - marginX, y - 4, { align: 'right' });
          }
          y += 1;
          writeWrapped(
            q.prompt,
            marginX + qNumWidth,
            contentWidth - qNumWidth - rightPad,
            baseSize,
            'normal',
            1.35
          );
        } else {
          const startY = y;
          doc.setFont(fontFamily, 'bold');
          doc.setFontSize(baseSize);
          doc.text(qNumStr, marginX, startY);
          if (marksTag) {
            doc.setFontSize(baseSize - 0.5);
            doc.text(marksTag, pageWidth - marginX, startY, { align: 'right' });
          }
          writeWrapped(
            q.prompt,
            marginX + qNumWidth,
            contentWidth - qNumWidth - rightPad,
            baseSize,
            'normal',
            1.35
          );
        }

        if (q.options && q.options.length > 0) {
          const letters = ['(a)', '(b)', '(c)', '(d)'];
          if (config.layout.mcqColumns === 2 && q.options.every((o) => o.length < 36)) {
            const colW = (contentWidth - qNumWidth - 6) / 2;
            for (let i = 0; i < q.options.length; i += 2) {
              ensureSpace(5.5);
              doc.setFont(fontFamily, 'normal');
              doc.setFontSize(baseSize - 0.5);
              const leftOpt = sanitizeForWinAnsi(`${letters[i] || ''} ${q.options[i]}`);
              const rightOpt = q.options[i + 1]
                ? sanitizeForWinAnsi(`${letters[i + 1] || ''} ${q.options[i + 1]}`)
                : '';
              doc.text(leftOpt, marginX + qNumWidth, y, { maxWidth: colW });
              if (rightOpt) {
                doc.text(rightOpt, marginX + qNumWidth + colW + 4, y, { maxWidth: colW });
              }
              y += 4.8;
            }
          } else {
            q.options.forEach((opt, i) => {
              writeWrapped(
                `${letters[i] || `(${i + 1})`} ${opt}`,
                marginX + qNumWidth,
                contentWidth - qNumWidth - 4,
                baseSize - 0.5,
                'normal',
                1.25
              );
            });
          }
        }

        if (q.subQuestions && q.subQuestions.length > 0) {
          const roman = ['(i)', '(ii)', '(iii)', '(iv)', '(v)'];
          q.subQuestions.forEach((sq, i) => {
            writeWrapped(
              `${roman[i] || `${i + 1}.`} ${sq}`,
              marginX + qNumWidth + 2,
              contentWidth - qNumWidth - 6,
              baseSize - 0.5,
              'normal',
              1.3
            );
          });
        }

        if (q.matchPairs && q.matchPairs.length > 0) {
          const shuffledRight = deterministicShuffleRight(q);
          ensureSpace(6 + q.matchPairs.length * 5);
          doc.setFont(fontFamily, 'bold');
          doc.setFontSize(baseSize - 0.5);
          doc.text('Column A', marginX + qNumWidth, y);
          doc.text('Column B', marginX + qNumWidth + 75, y);
          y += 4.5;
          q.matchPairs.forEach((pair, idx) => {
            ensureSpace(5);
            doc.setFont(fontFamily, 'normal');
            doc.text(
              sanitizeForWinAnsi(`${idx + 1}. ${pair.left}`),
              marginX + qNumWidth,
              y,
              { maxWidth: 70 }
            );
            doc.text(
              sanitizeForWinAnsi(`${String.fromCharCode(97 + idx)}) ${shuffledRight[idx] || ''}`),
              marginX + qNumWidth + 75,
              y,
              { maxWidth: 70 }
            );
            y += 4.5;
          });
        }

        if (config.layout.showAnswerLines && (q.type === 'very_short' || q.type === 'short' || q.type === 'long' || q.type === 'numerical')) {
          const lineCount = q.type === 'very_short' ? 1 : q.type === 'short' ? 3 : q.type === 'numerical' ? 4 : 6;
          for (let l = 0; l < lineCount; l++) {
            ensureSpace(6);
            y += 4.5;
            doc.setDrawColor(130, 130, 130);
            doc.setLineWidth(0.15);
            doc.line(marginX + qNumWidth, y, pageWidth - marginX, y);
          }
          doc.setDrawColor(0, 0, 0);
        }

        y += 2.5;
      }

      y += 3;
    }
  }

  if (mode === 'answer_key' || (mode === 'combined' && config.layout.includeAnswerKeyInPdf)) {
    if (mode === 'combined') {
      doc.addPage();
      y = marginTop;
    }
    drawHeader(`${config.header.examTitle || 'Examination'} — ANSWER KEY & MARKING SCHEME`);

    for (const section of paper.sections) {
      ensureSpace(12);
      doc.setFont(fontFamily, 'bold');
      doc.setFontSize(baseSize + 0.5);
      doc.text(
        sanitizeForWinAnsi(`${section.code} — ${section.title}`),
        marginX,
        y
      );
      y += 5;

      for (const q of section.questions) {
        ensureSpace(10);
        const hintSuffix = q.markingHint ? `  [Marking: ${q.markingHint}]` : '';
        writeWrapped(
          `Q${q.questionNumber}. ${q.answer}${hintSuffix}`,
          marginX,
          contentWidth,
          baseSize - 0.5,
          'normal',
          1.3
        );
        y += 1.5;
      }
      y += 3;
    }
  }

  // Add pure B&W page numbers and footer text
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFont(fontFamily, 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(0, 0, 0);
    if (config.layout.footerText?.trim()) {
      doc.text(sanitizeForWinAnsi(config.layout.footerText), marginX, pageHeight - 11);
    }
    doc.text(`Page ${p} of ${totalPages}`, pageWidth - marginX, pageHeight - 11, {
      align: 'right',
    });
  }

  const safeTitle = (config.header.examTitle || 'Exam_Paper')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .slice(0, 40);
  const suffix = mode === 'answer_key' ? '_AnswerKey' : '';
  doc.save(`${safeTitle}${suffix}_BW.pdf`);
}

/**
 * High-DPI pure Black & White Canvas-to-PDF renderer for Hindi / Devanagari / complex Unicode math scripts
 * so that characters render crisply with native browser font shaping.
 */
function exportMonochromeCanvasPdf(
  paper: GeneratedExamPaper,
  config: ExamConfig,
  mode: 'paper' | 'answer_key' | 'combined'
): void {
  const scale = 2;
  const pageW = 794; // A4 width at 96 DPI
  const pageH = 1123; // A4 height at 96 DPI
  const marginX = 56;
  const marginTop = 54;
  const marginBottom = 56;
  const contentW = pageW - marginX * 2;

  const fontStack =
    config.layout.fontStyle === 'serif'
      ? '"Source Serif 4", Georgia, "Noto Serif Devanagari", serif'
      : '"Plus Jakarta Sans", Arial, "Noto Sans Devanagari", sans-serif';
  const basePx =
    config.layout.fontSize === 'compact' ? 12.5 : config.layout.fontSize === 'large' ? 15 : 13.5;

  const canvases: HTMLCanvasElement[] = [];
  let canvas!: HTMLCanvasElement;
  let ctx!: CanvasRenderingContext2D;
  let y = marginTop;

  const newPage = () => {
    canvas = document.createElement('canvas');
    canvas.width = pageW * scale;
    canvas.height = pageH * scale;
    ctx = canvas.getContext('2d')!;
    ctx.scale(scale, scale);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, pageW, pageH);
    ctx.fillStyle = '#000000';
    ctx.strokeStyle = '#000000';

    if (config.layout.borderStyle === 'single') {
      ctx.lineWidth = 1.2;
      ctx.strokeRect(28, 28, pageW - 56, pageH - 56);
    } else if (config.layout.borderStyle === 'double') {
      ctx.lineWidth = 1.6;
      ctx.strokeRect(26, 26, pageW - 52, pageH - 52);
      ctx.lineWidth = 0.7;
      ctx.strokeRect(31, 31, pageW - 62, pageH - 62);
    }

    canvases.push(canvas);
    y = marginTop;
  };

  const ensureSpace = (needed: number) => {
    if (y + needed > pageH - marginBottom) {
      newPage();
    }
  };

  const wrapLines = (text: string, maxW: number, font: string): string[] => {
    ctx.font = font;
    const paragraphs = text.split('\n');
    const result: string[] = [];
    for (const para of paragraphs) {
      const words = para.split(/\s+/);
      let line = '';
      for (const word of words) {
        const test = line ? `${line} ${word}` : word;
        if (ctx.measureText(test).width > maxW && line) {
          result.push(line);
          line = word;
        } else {
          line = test;
        }
      }
      if (line) result.push(line);
    }
    return result.length > 0 ? result : [''];
  };

  const drawTextBlock = (
    text: string,
    x: number,
    maxW: number,
    px: number,
    weight: 'normal' | 'bold' | 'italic' = 'normal',
    lineH = 1.4
  ) => {
    const stylePrefix = weight === 'italic' ? 'italic ' : weight === 'bold' ? 'bold ' : '';
    const font = `${stylePrefix}${px}px ${fontStack}`;
    const lines = wrapLines(text, maxW, font);
    const step = px * lineH;
    for (const line of lines) {
      ensureSpace(step + 2);
      ctx.font = font;
      ctx.fillStyle = '#000000';
      ctx.fillText(line, x, y);
      y += step;
    }
  };

  const drawPaperHeader = (subtitle?: string) => {
    newPage();
    ctx.textAlign = 'center';
    if (config.header.institutionName.trim()) {
      ctx.font = `bold ${basePx + 5}px ${fontStack}`;
      ctx.fillText(config.header.institutionName.toUpperCase(), pageW / 2, y);
      y += 22;
    }
    ctx.font = `bold ${basePx + 2}px ${fontStack}`;
    ctx.fillText(subtitle || config.header.examTitle || 'Examination Paper', pageW / 2, y);
    y += 20;

    ctx.textAlign = 'left';
    ctx.font = `${basePx}px ${fontStack}`;
    const leftMeta = [
      config.header.subject ? `Subject: ${config.header.subject}` : '',
      config.header.grade ? `Class: ${config.header.grade}` : '',
    ]
      .filter(Boolean)
      .join('  |  ');
    ctx.fillText(leftMeta, marginX, y);

    ctx.textAlign = 'right';
    ctx.fillText(`Time: ${config.header.duration}  |  Max. Marks: ${paper.totalMarks}`, pageW - marginX, y);
    ctx.textAlign = 'left';
    y += 10;

    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(marginX, y);
    ctx.lineTo(pageW - marginX, y);
    ctx.stroke();
    y += 18;

    if (!subtitle && config.header.showCandidateFields) {
      ctx.font = `${basePx - 1}px ${fontStack}`;
      ctx.fillText(
        'Name: ______________________________    Roll No.: ____________    Sec: ______',
        marginX,
        y
      );
      y += 12;
      ctx.lineWidth = 0.6;
      ctx.beginPath();
      ctx.moveTo(marginX, y);
      ctx.lineTo(pageW - marginX, y);
      ctx.stroke();
      y += 18;
    }

    if (!subtitle && config.header.generalInstructions.length > 0) {
      ctx.font = `bold ${basePx - 0.5}px ${fontStack}`;
      ctx.fillText('General Instructions:', marginX, y);
      y += 16;
      config.header.generalInstructions.forEach((inst, idx) => {
        drawTextBlock(`${idx + 1}. ${inst}`, marginX + 8, contentW - 8, basePx - 1.5, 'normal', 1.3);
      });
      y += 6;
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(marginX, y);
      ctx.lineTo(pageW - marginX, y);
      ctx.stroke();
      y += 18;
    }
  };

  if (mode === 'paper' || mode === 'combined') {
    drawPaperHeader();
    for (const section of paper.sections) {
      ensureSpace(46);
      const secMarks = section.attemptCount * section.marksPerQuestion;
      ctx.font = `bold ${basePx + 1.5}px ${fontStack}`;
      ctx.textAlign = 'left';
      ctx.fillText(`${section.code.toUpperCase()} — ${section.title.toUpperCase()}`, marginX, y);
      ctx.textAlign = 'right';
      ctx.fillText(`[${secMarks} Marks]`, pageW - marginX, y);
      ctx.textAlign = 'left';
      y += 18;

      if (section.instructions) {
        drawTextBlock(section.instructions, marginX, contentW, basePx - 1.5, 'italic', 1.3);
      }
      y += 6;

      for (const q of section.questions) {
        ensureSpace(40);
        const qLabel = `Q${q.questionNumber}. `;
        ctx.font = `bold ${basePx}px ${fontStack}`;
        const qLabelW = ctx.measureText(qLabel).width;

        if (config.layout.showMarksPerQuestion) {
          ctx.textAlign = 'right';
          ctx.fillText(`[${q.marks}]`, pageW - marginX, y);
          ctx.textAlign = 'left';
        }

        ctx.fillText(qLabel, marginX, y);

        if (q.passage) {
          drawTextBlock(q.passage, marginX + qLabelW, contentW - qLabelW - 44, basePx - 0.5, 'italic', 1.35);
          y += 2;
        }
        drawTextBlock(q.prompt, marginX + qLabelW, contentW - qLabelW - 44, basePx, 'normal', 1.38);

        if (q.options && q.options.length > 0) {
          const letters = ['(a)', '(b)', '(c)', '(d)'];
          q.options.forEach((opt, i) => {
            drawTextBlock(
              `${letters[i] || ''} ${opt}`,
              marginX + qLabelW + 6,
              contentW - qLabelW - 20,
              basePx - 0.5,
              'normal',
              1.3
            );
          });
        }

        if (q.subQuestions && q.subQuestions.length > 0) {
          const roman = ['(i)', '(ii)', '(iii)', '(iv)', '(v)'];
          q.subQuestions.forEach((sq, i) => {
            drawTextBlock(
              `${roman[i] || ''} ${sq}`,
              marginX + qLabelW + 6,
              contentW - qLabelW - 20,
              basePx - 0.5,
              'normal',
              1.3
            );
          });
        }

        if (q.matchPairs && q.matchPairs.length > 0) {
          const shuffled = deterministicShuffleRight(q);
          q.matchPairs.forEach((pair, idx) => {
            ensureSpace(18);
            ctx.font = `${basePx - 0.5}px ${fontStack}`;
            ctx.fillText(`${idx + 1}. ${pair.left}`, marginX + qLabelW + 6, y);
            ctx.fillText(
              `${String.fromCharCode(97 + idx)}) ${shuffled[idx] || ''}`,
              marginX + qLabelW + 250,
              y
            );
            y += 18;
          });
        }

        y += 8;
      }
      y += 10;
    }
  }

  if (mode === 'answer_key' || (mode === 'combined' && config.layout.includeAnswerKeyInPdf)) {
    drawPaperHeader(`${config.header.examTitle || 'Examination'} — ANSWER KEY`);
    for (const section of paper.sections) {
      ensureSpace(34);
      ctx.font = `bold ${basePx + 1}px ${fontStack}`;
      ctx.fillText(`${section.code} — ${section.title}`, marginX, y);
      y += 18;
      for (const q of section.questions) {
        const hint = q.markingHint ? ` [${q.markingHint}]` : '';
        drawTextBlock(`Q${q.questionNumber}. ${q.answer}${hint}`, marginX, contentW, basePx - 0.5, 'normal', 1.35);
        y += 4;
      }
      y += 8;
    }
  }

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  canvases.forEach((c, idx) => {
    if (idx > 0) doc.addPage();
    const cCtx = c.getContext('2d')!;
    cCtx.save();
    cCtx.scale(scale, scale);
    cCtx.font = `11px ${fontStack}`;
    cCtx.fillStyle = '#000000';
    if (config.layout.footerText?.trim()) {
      cCtx.textAlign = 'left';
      cCtx.fillText(config.layout.footerText, marginX, pageH - 34);
    }
    cCtx.textAlign = 'right';
    cCtx.fillText(`Page ${idx + 1} of ${canvases.length}`, pageW - marginX, pageH - 34);
    cCtx.restore();

    const imgData = c.toDataURL('image/jpeg', 0.96);
    doc.addImage(imgData, 'JPEG', 0, 0, 210, 297);
  });

  const safeTitle = (config.header.examTitle || 'Exam_Paper')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .slice(0, 40);
  const suffix = mode === 'answer_key' ? '_AnswerKey' : '';
  doc.save(`${safeTitle}${suffix}_BW.pdf`);
}

export function exportCheckedReportToPdf(
  report: {
    studentName: string;
    examTitle: string;
    subject: string;
    totalAwarded: number;
    totalMaxMarks: number;
    overallGrade: string;
    overallSummary: string;
    strengths: string[];
    areasToImprove: string[];
    questionResults: Array<{
      questionNumber: string;
      questionSummary: string;
      studentAnswerRead: string;
      correctAnswer: string;
      status: string;
      marksAwarded: number;
      maxMarks: number;
      feedback: string;
      stepBreakdown?: string;
    }>;
  },
  institutionName?: string
): void {
  const allText = [
    institutionName || '',
    report.studentName,
    report.examTitle,
    report.subject,
    report.overallSummary,
    ...report.strengths,
    ...report.areasToImprove,
    ...report.questionResults.flatMap((q) => [
      q.questionSummary,
      q.studentAnswerRead,
      q.correctAnswer,
      q.feedback,
      q.stepBreakdown || '',
    ]),
  ].join(' ');

  if (containsNonLatinScript(allText)) {
    const scale = 2;
    const pageW = 794;
    const pageH = 1123;
    const marginX = 54;
    const marginTop = 52;
    const marginBottom = 54;
    const contentW = pageW - marginX * 2;
    const fontStack = '"Source Serif 4", Georgia, "Noto Serif Devanagari", serif';

    const canvases: HTMLCanvasElement[] = [];
    let canvas!: HTMLCanvasElement;
    let ctx!: CanvasRenderingContext2D;
    let y = marginTop;

    const newPage = () => {
      canvas = document.createElement('canvas');
      canvas.width = pageW * scale;
      canvas.height = pageH * scale;
      ctx = canvas.getContext('2d')!;
      ctx.scale(scale, scale);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, pageW, pageH);
      ctx.fillStyle = '#000000';
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 1.1;
      ctx.strokeRect(26, 26, pageW - 52, pageH - 52);
      canvases.push(canvas);
      y = marginTop;
    };

    const ensureSpace = (needed: number) => {
      if (y + needed > pageH - marginBottom) newPage();
    };

    const drawWrapped = (text: string, x: number, maxW: number, px: number, bold = false) => {
      const font = `${bold ? 'bold ' : ''}${px}px ${fontStack}`;
      ctx.font = font;
      const lines: string[] = [];
      for (const para of text.split('\n')) {
        let line = '';
        for (const word of para.split(/\s+/)) {
          const test = line ? `${line} ${word}` : word;
          if (ctx.measureText(test).width > maxW && line) {
            lines.push(line);
            line = word;
          } else {
            line = test;
          }
        }
        if (line) lines.push(line);
      }
      const step = px * 1.4;
      for (const l of lines) {
        ensureSpace(step + 2);
        ctx.font = font;
        ctx.fillText(l, x, y);
        y += step;
      }
    };

    newPage();
    ctx.textAlign = 'center';
    if (institutionName?.trim()) {
      ctx.font = `bold 17px ${fontStack}`;
      ctx.fillText(institutionName.toUpperCase(), pageW / 2, y);
      y += 22;
    }
    ctx.font = `bold 15px ${fontStack}`;
    ctx.fillText(`${report.examTitle} — EVALUATION REPORT`, pageW / 2, y);
    y += 22;

    ctx.textAlign = 'left';
    const pct = report.totalMaxMarks > 0 ? Math.round((report.totalAwarded / report.totalMaxMarks) * 100) : 0;
    ctx.font = `13px ${fontStack}`;
    ctx.fillText(`Student: ${report.studentName}   |   Subject: ${report.subject}`, marginX, y);
    ctx.textAlign = 'right';
    ctx.font = `bold 13px ${fontStack}`;
    ctx.fillText(`Score: ${report.totalAwarded} / ${report.totalMaxMarks} (${pct}%) · ${report.overallGrade}`, pageW - marginX, y);
    ctx.textAlign = 'left';
    y += 12;

    ctx.beginPath();
    ctx.moveTo(marginX, y);
    ctx.lineTo(pageW - marginX, y);
    ctx.stroke();
    y += 18;

    if (report.overallSummary) {
      drawWrapped(`Summary: ${report.overallSummary}`, marginX, contentW, 12.5, false);
      y += 10;
    }

    for (const q of report.questionResults) {
      ensureSpace(64);
      drawWrapped(
        `${q.questionNumber}. ${q.questionSummary}  [${q.marksAwarded} / ${q.maxMarks} Marks — ${q.status.toUpperCase()}]`,
        marginX,
        contentW,
        13,
        true
      );
      drawWrapped(`Student wrote: ${q.studentAnswerRead}`, marginX + 10, contentW - 10, 12, false);
      drawWrapped(`Expected: ${q.correctAnswer}`, marginX + 10, contentW - 10, 12, false);
      drawWrapped(`Remarks: ${q.feedback}`, marginX + 10, contentW - 10, 12, false);
      y += 8;
    }

    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    canvases.forEach((c, idx) => {
      if (idx > 0) doc.addPage();
      doc.addImage(c.toDataURL('image/jpeg', 0.96), 'JPEG', 0, 0, 210, 297);
    });
    const safeName = (report.studentName || 'Student').replace(/[^a-zA-Z0-9_-]+/g, '_');
    doc.save(`${safeName}_Checked_Report_BW.pdf`);
    return;
  }

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = 210;
  const pageH = 297;
  const marginX = 16;
  const contentW = pageW - marginX * 2;
  let y = 18;

  const drawFrame = () => {
    doc.setDrawColor(0, 0, 0);
    doc.setLineWidth(0.35);
    doc.rect(9, 9, pageW - 18, pageH - 18);
  };

  const ensureSpace = (mm: number) => {
    if (y + mm > pageH - 16) {
      doc.addPage();
      drawFrame();
      y = 18;
    }
  };

  const writeLines = (
    text: string,
    x: number,
    maxW: number,
    size: number,
    style: 'normal' | 'bold' | 'italic' = 'normal'
  ) => {
    doc.setFont('times', style);
    doc.setFontSize(size);
    const lines = doc.splitTextToSize(sanitizeForWinAnsi(text), maxW) as string[];
    const step = size * 0.352778 * 1.35;
    for (const line of lines) {
      ensureSpace(step + 1);
      doc.text(line, x, y);
      y += step;
    }
  };

  drawFrame();
  doc.setTextColor(0, 0, 0);

  if (institutionName?.trim()) {
    doc.setFont('times', 'bold');
    doc.setFontSize(14);
    doc.text(sanitizeForWinAnsi(institutionName.toUpperCase()), pageW / 2, y, { align: 'center' });
    y += 6;
  }

  doc.setFont('times', 'bold');
  doc.setFontSize(12);
  doc.text(sanitizeForWinAnsi(`${report.examTitle} — CHECKED EVALUATION REPORT`), pageW / 2, y, {
    align: 'center',
  });
  y += 6;

  const pct = report.totalMaxMarks > 0 ? Math.round((report.totalAwarded / report.totalMaxMarks) * 100) : 0;
  doc.setFont('times', 'normal');
  doc.setFontSize(10.5);
  doc.text(
    sanitizeForWinAnsi(`Student: ${report.studentName}   |   Subject: ${report.subject}`),
    marginX,
    y
  );
  doc.setFont('times', 'bold');
  doc.text(
    sanitizeForWinAnsi(`Total Score: ${report.totalAwarded} / ${report.totalMaxMarks} (${pct}%)  [${report.overallGrade}]`),
    pageW - marginX,
    y,
    { align: 'right' }
  );
  y += 3.5;
  doc.setLineWidth(0.5);
  doc.line(marginX, y, pageW - marginX, y);
  y += 5;

  if (report.overallSummary) {
    writeLines(`Overall Assessment: ${report.overallSummary}`, marginX, contentW, 10, 'italic');
    y += 2;
  }

  if (report.strengths.length > 0) {
    writeLines(`Strengths: ${report.strengths.join(' | ')}`, marginX, contentW, 9.5, 'normal');
  }
  if (report.areasToImprove.length > 0) {
    writeLines(`Areas to Improve: ${report.areasToImprove.join(' | ')}`, marginX, contentW, 9.5, 'normal');
  }
  y += 3;
  doc.setLineWidth(0.25);
  doc.line(marginX, y, pageW - marginX, y);
  y += 5;

  for (const q of report.questionResults) {
    ensureSpace(16);
    const statusLabel = q.status.toUpperCase();
    writeLines(
      `${q.questionNumber}. ${q.questionSummary}   [${q.marksAwarded} / ${q.maxMarks} Marks — ${statusLabel}]`,
      marginX,
      contentW,
      10.5,
      'bold'
    );
    writeLines(`Student Answer: ${q.studentAnswerRead}`, marginX + 3, contentW - 3, 9.5, 'normal');
    writeLines(`Expected Answer: ${q.correctAnswer}`, marginX + 3, contentW - 3, 9.5, 'italic');
    writeLines(`Feedback: ${q.feedback}`, marginX + 3, contentW - 3, 9.5, 'normal');
    if (q.stepBreakdown) {
      writeLines(`Marking Steps: ${q.stepBreakdown}`, marginX + 3, contentW - 3, 9, 'normal');
    }
    y += 2.5;
  }

  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFont('times', 'normal');
    doc.setFontSize(8.5);
    doc.text(`Page ${p} of ${totalPages}`, pageW - marginX, pageH - 11, { align: 'right' });
  }

  const safeName = (report.studentName || 'Student').replace(/[^a-zA-Z0-9_-]+/g, '_');
  doc.save(`${safeName}_Checked_Report_BW.pdf`);
}

export interface McqPdfResultSummary {
  score: number;
  totalMarks: number;
  attempted: number;
  correct: number;
  wrong: number;
  skipped: number;
  percentage: number;
  standing: string;
  remarks: string;
}

export function exportMcqQuizToPdf(
  quiz: GeneratedMcqQuiz,
  mode: 'questions' | 'with_key' = 'questions',
  options?: {
    institutionName?: string;
    resultSummary?: McqPdfResultSummary | null;
  }
): void {
  const institutionName = options?.institutionName?.trim() || '';
  const resultSummary = options?.resultSummary || null;
  const totalMarks = Math.round(quiz.questions.length * quiz.marksPerQuestion * 100) / 100;

  const allText = [
    institutionName,
    quiz.title,
    quiz.subject,
    quiz.sourceSummary,
    resultSummary?.remarks || '',
    resultSummary?.standing || '',
    ...quiz.questions.flatMap((q) => [
      q.prompt,
      q.explanation,
      q.topic || '',
      ...q.options,
    ]),
  ].join(' ');

  const needsCanvas = quiz.language !== 'English' || containsNonLatinScript(allText);
  const safeTitle = (quiz.title || 'MCQ_Quiz')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .slice(0, 40);
  const fileSuffix = mode === 'with_key' ? '_MCQs_AnswerKey' : '_MCQs';

  if (needsCanvas) {
    const scale = 2;
    const pageW = 794;
    const pageH = 1123;
    const marginX = 54;
    const marginTop = 52;
    const marginBottom = 56;
    const contentW = pageW - marginX * 2;
    const fontStack = '"Source Serif 4", Georgia, "Noto Serif Devanagari", sans-serif';
    const basePx = 13.5;

    const canvases: HTMLCanvasElement[] = [];
    let canvas!: HTMLCanvasElement;
    let ctx!: CanvasRenderingContext2D;
    let y = marginTop;

    const newPage = () => {
      canvas = document.createElement('canvas');
      canvas.width = pageW * scale;
      canvas.height = pageH * scale;
      ctx = canvas.getContext('2d')!;
      ctx.scale(scale, scale);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, pageW, pageH);
      ctx.fillStyle = '#000000';
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 1.1;
      ctx.strokeRect(26, 26, pageW - 52, pageH - 52);
      canvases.push(canvas);
      y = marginTop;
    };

    const ensureSpace = (needed: number) => {
      if (y + needed > pageH - marginBottom) newPage();
    };

    const drawWrapped = (
      text: string,
      x: number,
      maxW: number,
      px: number,
      weight: 'normal' | 'bold' | 'italic' = 'normal',
      lineH = 1.38
    ) => {
      const prefix = weight === 'italic' ? 'italic ' : weight === 'bold' ? 'bold ' : '';
      const font = `${prefix}${px}px ${fontStack}`;
      ctx.font = font;
      const lines: string[] = [];
      for (const para of text.split('\n')) {
        let line = '';
        for (const word of para.split(/\s+/)) {
          const test = line ? `${line} ${word}` : word;
          if (ctx.measureText(test).width > maxW && line) {
            lines.push(line);
            line = word;
          } else {
            line = test;
          }
        }
        if (line) lines.push(line);
      }
      const step = px * lineH;
      for (const l of lines) {
        ensureSpace(step + 2);
        ctx.font = font;
        ctx.fillText(l, x, y);
        y += step;
      }
    };

    const drawHeader = (subtitle?: string) => {
      newPage();
      ctx.textAlign = 'center';
      if (institutionName) {
        ctx.font = `bold ${basePx + 4}px ${fontStack}`;
        ctx.fillText(institutionName.toUpperCase(), pageW / 2, y);
        y += 22;
      }
      ctx.font = `bold ${basePx + 2}px ${fontStack}`;
      ctx.fillText(subtitle || quiz.title || 'MCQ Practice Quiz', pageW / 2, y);
      y += 20;

      ctx.textAlign = 'left';
      ctx.font = `${basePx - 0.5}px ${fontStack}`;
      ctx.fillText(
        `Subject: ${quiz.subject || 'General'}   |   Questions: ${quiz.questions.length} MCQs`,
        marginX,
        y
      );
      ctx.textAlign = 'right';
      const negTxt = quiz.negativeMarks > 0 ? `  |  Neg: -${quiz.negativeMarks}` : '';
      ctx.fillText(`Max Marks: ${totalMarks}${negTxt}`, pageW - marginX, y);
      ctx.textAlign = 'left';
      y += 10;

      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(marginX, y);
      ctx.lineTo(pageW - marginX, y);
      ctx.stroke();
      y += 18;
    };

    drawHeader();

    const letters = ['(a)', '(b)', '(c)', '(d)'];
    for (const q of quiz.questions) {
      ensureSpace(64);
      const qLabel = `Q${q.questionNumber}. `;
      ctx.font = `bold ${basePx}px ${fontStack}`;
      const qLabelW = ctx.measureText(qLabel).width;
      ctx.textAlign = 'right';
      ctx.fillText(`[${quiz.marksPerQuestion}]`, pageW - marginX, y);
      ctx.textAlign = 'left';
      ctx.fillText(qLabel, marginX, y);
      drawWrapped(q.prompt, marginX + qLabelW, contentW - qLabelW - 42, basePx, 'normal');

      q.options.forEach((opt, i) => {
        drawWrapped(
          `${letters[i] || `(${i + 1})`} ${opt}`,
          marginX + qLabelW + 6,
          contentW - qLabelW - 14,
          basePx - 0.5,
          'normal'
        );
      });
      y += 10;
    }

    if (mode === 'with_key') {
      drawHeader(`${quiz.title || 'MCQ Quiz'} — ANSWER KEY & EXPLANATIONS`);

      if (resultSummary && resultSummary.attempted > 0) {
        ensureSpace(72);
        drawWrapped(
          `Quiz Score: ${resultSummary.score} / ${resultSummary.totalMarks} (${resultSummary.percentage}%) — ${resultSummary.standing}`,
          marginX,
          contentW,
          basePx,
          'bold'
        );
        drawWrapped(
          `Attempted: ${resultSummary.attempted}/${quiz.questions.length}   |   Correct: ${resultSummary.correct}   |   Wrong: ${resultSummary.wrong}   |   Skipped: ${resultSummary.skipped}`,
          marginX,
          contentW,
          basePx - 1,
          'normal'
        );
        drawWrapped(`Remarks: ${resultSummary.remarks}`, marginX, contentW, basePx - 0.5, 'italic');
        y += 12;
      }

      for (const q of quiz.questions) {
        ensureSpace(40);
        const ansLetter = String.fromCharCode(65 + q.correctIndex);
        const ansText = q.options[q.correctIndex] || '';
        drawWrapped(
          `Q${q.questionNumber}. (${ansLetter}) ${ansText}`,
          marginX,
          contentW,
          basePx - 0.5,
          'bold'
        );
        if (q.explanation) {
          drawWrapped(`Explanation: ${q.explanation}`, marginX + 10, contentW - 10, basePx - 1, 'normal');
        }
        y += 6;
      }
    }

    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    canvases.forEach((c, idx) => {
      if (idx > 0) doc.addPage();
      const cCtx = c.getContext('2d')!;
      cCtx.save();
      cCtx.scale(scale, scale);
      cCtx.font = `11px ${fontStack}`;
      cCtx.fillStyle = '#000000';
      cCtx.textAlign = 'right';
      cCtx.fillText(`Page ${idx + 1} of ${canvases.length}`, pageW - marginX, pageH - 34);
      cCtx.restore();
      doc.addImage(c.toDataURL('image/jpeg', 0.96), 'JPEG', 0, 0, 210, 297);
    });

    doc.save(`${safeTitle}${fileSuffix}_BW.pdf`);
    return;
  }

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = 210;
  const pageH = 297;
  const marginX = 16;
  const contentW = pageW - marginX * 2;
  let y = 16;

  const drawFrame = () => {
    doc.setDrawColor(0, 0, 0);
    doc.setLineWidth(0.35);
    doc.rect(9, 9, pageW - 18, pageH - 18);
  };

  const ensureSpace = (mm: number) => {
    if (y + mm > pageH - 16) {
      doc.addPage();
      drawFrame();
      y = 16;
    }
  };

  const writeLines = (
    text: string,
    x: number,
    maxW: number,
    size: number,
    style: 'normal' | 'bold' | 'italic' = 'normal',
    lineFactor = 1.35
  ) => {
    doc.setFont('times', style);
    doc.setFontSize(size);
    doc.setTextColor(0, 0, 0);
    const lines = doc.splitTextToSize(sanitizeForWinAnsi(text), maxW) as string[];
    const step = size * 0.352778 * lineFactor;
    for (const line of lines) {
      ensureSpace(step + 1);
      doc.text(line, x, y);
      y += step;
    }
  };

  const drawHeader = (subtitle?: string) => {
    drawFrame();
    doc.setTextColor(0, 0, 0);
    if (institutionName) {
      doc.setFont('times', 'bold');
      doc.setFontSize(14);
      doc.text(sanitizeForWinAnsi(institutionName.toUpperCase()), pageW / 2, y, { align: 'center' });
      y += 6;
    }
    doc.setFont('times', 'bold');
    doc.setFontSize(12);
    doc.text(sanitizeForWinAnsi(subtitle || quiz.title || 'MCQ Practice Quiz'), pageW / 2, y, {
      align: 'center',
    });
    y += 5.5;

    doc.setFont('times', 'normal');
    doc.setFontSize(10);
    doc.text(
      sanitizeForWinAnsi(`Subject: ${quiz.subject || 'General'}   |   Total MCQs: ${quiz.questions.length}`),
      marginX,
      y
    );
    const negTxt = quiz.negativeMarks > 0 ? `   |   Negative: -${quiz.negativeMarks}` : '';
    doc.text(sanitizeForWinAnsi(`Max Marks: ${totalMarks}${negTxt}`), pageW - marginX, y, {
      align: 'right',
    });
    y += 3;
    doc.setLineWidth(0.5);
    doc.line(marginX, y, pageW - marginX, y);
    y += 5.5;
  };

  drawHeader();

  const letters = ['(a)', '(b)', '(c)', '(d)'];
  for (const q of quiz.questions) {
    ensureSpace(16);
    const qNumStr = `Q${q.questionNumber}. `;
    doc.setFont('times', 'bold');
    doc.setFontSize(10.5);
    const qNumW = doc.getTextWidth(qNumStr);
    const startY = y;
    doc.text(qNumStr, marginX, startY);
    doc.setFontSize(10);
    doc.text(`[${quiz.marksPerQuestion}]`, pageW - marginX, startY, { align: 'right' });

    writeLines(q.prompt, marginX + qNumW, contentW - qNumW - 14, 10.5, 'normal', 1.35);

    if (q.options.every((o) => o.length < 36)) {
      const colW = (contentW - qNumW - 6) / 2;
      for (let i = 0; i < q.options.length; i += 2) {
        ensureSpace(5.5);
        doc.setFont('times', 'normal');
        doc.setFontSize(10);
        const leftOpt = sanitizeForWinAnsi(`${letters[i] || ''} ${q.options[i]}`);
        const rightOpt = q.options[i + 1]
          ? sanitizeForWinAnsi(`${letters[i + 1] || ''} ${q.options[i + 1]}`)
          : '';
        doc.text(leftOpt, marginX + qNumW, y, { maxWidth: colW });
        if (rightOpt) {
          doc.text(rightOpt, marginX + qNumW + colW + 4, y, { maxWidth: colW });
        }
        y += 4.8;
      }
    } else {
      q.options.forEach((opt, i) => {
        writeLines(
          `${letters[i] || `(${i + 1})`} ${opt}`,
          marginX + qNumW,
          contentW - qNumW - 4,
          10,
          'normal',
          1.28
        );
      });
    }
    y += 2.5;
  }

  if (mode === 'with_key') {
    doc.addPage();
    y = 16;
    drawHeader(`${quiz.title || 'MCQ Quiz'} — ANSWER KEY & EXPLANATIONS`);

    if (resultSummary && resultSummary.attempted > 0) {
      ensureSpace(20);
      writeLines(
        `Quiz Score: ${resultSummary.score} / ${resultSummary.totalMarks} (${resultSummary.percentage}%) — ${resultSummary.standing}`,
        marginX,
        contentW,
        10.5,
        'bold'
      );
      writeLines(
        `Attempted: ${resultSummary.attempted}/${quiz.questions.length}   |   Correct: ${resultSummary.correct}   |   Wrong: ${resultSummary.wrong}   |   Skipped: ${resultSummary.skipped}`,
        marginX,
        contentW,
        9.5,
        'normal'
      );
      writeLines(`Remarks: ${resultSummary.remarks}`, marginX, contentW, 9.5, 'italic');
      y += 2;
      doc.setLineWidth(0.25);
      doc.line(marginX, y, pageW - marginX, y);
      y += 5;
    }

    for (const q of quiz.questions) {
      ensureSpace(12);
      const ansLetter = String.fromCharCode(65 + q.correctIndex);
      const ansText = q.options[q.correctIndex] || '';
      writeLines(`Q${q.questionNumber}. (${ansLetter}) ${ansText}`, marginX, contentW, 10, 'bold');
      if (q.explanation) {
        writeLines(`Explanation: ${q.explanation}`, marginX + 4, contentW - 4, 9.5, 'normal', 1.3);
      }
      y += 1.5;
    }
  }

  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFont('times', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(0, 0, 0);
    doc.text(`Page ${p} of ${totalPages}`, pageW - marginX, pageH - 11, { align: 'right' });
  }

  doc.save(`${safeTitle}${fileSuffix}_BW.pdf`);
}

