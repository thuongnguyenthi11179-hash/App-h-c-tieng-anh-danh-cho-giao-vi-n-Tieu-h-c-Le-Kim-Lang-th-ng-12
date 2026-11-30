import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import PptxGenJS from 'pptxgenjs';
import type { Phrase } from '../types';

function triggerBrowserDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function makeSafeFilename(base: string, ext: string): string {
  const slug = base
    .toLowerCase()
    .replace(/đ/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return `${slug || 'classroom-language-lkl'}.${ext}`;
}

/**
 * Xuất danh sách câu lệnh Tiếng Anh lớp học ra file Word (.docx) chuẩn in A4
 * Ứng dụng skill docx-official (docx-js) cho giáo viên kẹp sổ giáo án / dán bàn giáo viên.
 */
export async function exportPhrasesToDocx(
  phrases: readonly Phrase[],
  title = 'BỘ CÂU LỆNH TIẾNG ANH LỚP HỌC (EMI)',
  subtitle = 'Trường Tiểu học Lê Kim Lăng — Phiếu đút túi dành cho Giáo viên'
): Promise<void> {
  if (!phrases.length) {
    throw new Error('Không có câu lệnh nào để xuất file Word.');
  }

  const thinBorder = {
    style: BorderStyle.SINGLE,
    size: 4,
    color: 'CBD5E1',
  };

  const cellBorders = {
    top: thinBorder,
    bottom: thinBorder,
    left: thinBorder,
    right: thinBorder,
  };

  const headerRow = new TableRow({
    tableHeader: true,
    children: [
      { text: 'STT', width: 7 },
      { text: 'Câu Tiếng Anh & Phiên âm IPA', width: 32 },
      { text: 'Nghĩa Tiếng Việt', width: 25 },
      { text: 'Mẹo đứng lớp & Ngữ cảnh', width: 36 },
    ].map(
      (col) =>
        new TableCell({
          width: { size: col.width, type: WidthType.PERCENTAGE },
          shading: { type: ShadingType.CLEAR, fill: '4F3CF5' },
          borders: cellBorders,
          margins: { top: 120, bottom: 120, left: 140, right: 140 },
          children: [
            new Paragraph({
              alignment: AlignmentType.CENTER,
              children: [
                new TextRun({
                  text: col.text,
                  bold: true,
                  color: 'FFFFFF',
                  font: 'Calibri',
                  size: 22,
                }),
              ],
            }),
          ],
        })
    ),
  });

  const dataRows = phrases.map((p, index) => {
    const rowFill = index % 2 === 1 ? 'F8FAFC' : 'FFFFFF';
    return new TableRow({
      children: [
        new TableCell({
          width: { size: 7, type: WidthType.PERCENTAGE },
          shading: { type: ShadingType.CLEAR, fill: rowFill },
          borders: cellBorders,
          margins: { top: 100, bottom: 100, left: 100, right: 100 },
          children: [
            new Paragraph({
              alignment: AlignmentType.CENTER,
              children: [
                new TextRun({
                  text: String(index + 1),
                  bold: true,
                  font: 'Calibri',
                  size: 22,
                  color: '334155',
                }),
              ],
            }),
          ],
        }),
        new TableCell({
          width: { size: 32, type: WidthType.PERCENTAGE },
          shading: { type: ShadingType.CLEAR, fill: rowFill },
          borders: cellBorders,
          margins: { top: 100, bottom: 100, left: 140, right: 140 },
          children: [
            new Paragraph({
              spacing: { after: 60 },
              children: [
                new TextRun({
                  text: `"${p.english}"`,
                  bold: true,
                  font: 'Calibri',
                  size: 24,
                  color: '1E1B4B',
                }),
              ],
            }),
            ...(p.ipa
              ? [
                  new Paragraph({
                    children: [
                      new TextRun({
                        text: p.ipa,
                        italics: true,
                        font: 'Consolas',
                        size: 20,
                        color: '475569',
                      }),
                    ],
                  }),
                ]
              : []),
          ],
        }),
        new TableCell({
          width: { size: 25, type: WidthType.PERCENTAGE },
          shading: { type: ShadingType.CLEAR, fill: rowFill },
          borders: cellBorders,
          margins: { top: 100, bottom: 100, left: 140, right: 140 },
          children: [
            new Paragraph({
              children: [
                new TextRun({
                  text: p.vietnamese,
                  bold: true,
                  font: 'Calibri',
                  size: 22,
                  color: '0F172A',
                }),
              ],
            }),
            new Paragraph({
              spacing: { before: 60 },
              children: [
                new TextRun({
                  text: `[${p.subjectTag || p.category}]`,
                  font: 'Calibri',
                  size: 18,
                  color: '6366F1',
                }),
              ],
            }),
          ],
        }),
        new TableCell({
          width: { size: 36, type: WidthType.PERCENTAGE },
          shading: { type: ShadingType.CLEAR, fill: rowFill },
          borders: cellBorders,
          margins: { top: 100, bottom: 100, left: 140, right: 140 },
          children: [
            new Paragraph({
              children: [
                new TextRun({
                  text: p.tip || 'Đọc chậm rãi, rõ ràng kèm nụ cười thân thiện với học sinh.',
                  font: 'Calibri',
                  size: 21,
                  color: '334155',
                }),
              ],
            }),
          ],
        }),
      ],
    });
  });

  const dateText = new Date().toLocaleDateString('vi-VN');

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            margin: { top: 900, right: 900, bottom: 900, left: 900 },
          },
        },
        children: [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 80 },
            children: [
              new TextRun({
                text: 'TRƯỜNG TIỂU HỌC LÊ KIM LĂNG',
                bold: true,
                font: 'Calibri',
                size: 24,
                color: '4F3CF5',
              }),
            ],
          }),
          new Paragraph({
            heading: HeadingLevel.HEADING_1,
            alignment: AlignmentType.CENTER,
            spacing: { after: 100 },
            children: [
              new TextRun({
                text: title.toUpperCase(),
                bold: true,
                font: 'Calibri',
                size: 32,
                color: '0F172A',
              }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 280 },
            children: [
              new TextRun({
                text: `${subtitle} • Ngày xuất: ${dateText} • Tổng cộng: ${phrases.length} câu`,
                italics: true,
                font: 'Calibri',
                size: 20,
                color: '64748B',
              }),
            ],
          }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [headerRow, ...dataRows],
          }),
          new Paragraph({
            spacing: { before: 320 },
            children: [
              new TextRun({
                text: 'Ghi chú luyện tập của Thầy/Cô:',
                bold: true,
                font: 'Calibri',
                size: 22,
                color: '1E293B',
              }),
            ],
          }),
          new Paragraph({
            spacing: { before: 120 },
            children: [
              new TextRun({
                text: '...................................................................................................................................................',
                font: 'Calibri',
                size: 22,
                color: '94A3B8',
              }),
            ],
          }),
          new Paragraph({
            spacing: { before: 120 },
            children: [
              new TextRun({
                text: '...................................................................................................................................................',
                font: 'Calibri',
                size: 22,
                color: '94A3B8',
              }),
            ],
          }),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  triggerBrowserDownload(blob, makeSafeFilename(title, 'docx'));
}

/**
 * Xuất danh sách câu lệnh lớp học ra PowerPoint (.pptx) chữ lớn, tương phản cao
 * Ứng dụng skill pptx-official để giáo viên chiếu trực tiếp lên TV/Máy chiếu lớp học.
 */
export async function exportPhrasesToPptx(
  phrases: readonly Phrase[],
  title = 'CLASSROOM LANGUAGE',
  subtitle = 'Trường Tiểu học Lê Kim Lăng — Tiếng Anh Lớp Học (EMI)'
): Promise<void> {
  if (!phrases.length) {
    throw new Error('Không có câu lệnh nào để xuất slide PowerPoint.');
  }

  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_16x9';
  pptx.author = 'Trường Tiểu học Lê Kim Lăng';
  pptx.title = title;

  // Slide 1: Trang bìa (Indigo & Amber chủ đạo)
  const cover = pptx.addSlide();
  cover.background = { color: '4F3CF5' };

  cover.addShape('roundRect', {
    x: 0.7,
    y: 0.7,
    w: 11.9,
    h: 6.1,
    fill: { color: '3F2ED6' },
    line: { color: 'FCD34D', width: 2 },
    rectRadius: 0.35,
  });

  cover.addText('TRƯỜNG TIỂU HỌC LÊ KIM LĂNG', {
    x: 1.1,
    y: 1.25,
    w: 11.1,
    h: 0.6,
    fontFace: 'Trebuchet MS',
    fontSize: 20,
    bold: true,
    color: 'FCD34D',
    align: 'center',
  });

  cover.addText(title.toUpperCase(), {
    x: 1.1,
    y: 2.15,
    w: 11.1,
    h: 1.5,
    fontFace: 'Trebuchet MS',
    fontSize: 40,
    bold: true,
    color: 'FFFFFF',
    align: 'center',
    valign: 'middle',
  });

  cover.addText(subtitle, {
    x: 1.3,
    y: 3.9,
    w: 10.7,
    h: 0.8,
    fontFace: 'Arial',
    fontSize: 20,
    color: 'E0E7FF',
    align: 'center',
  });

  cover.addText(`Bộ gồm ${phrases.length} câu lệnh thực hành cùng học sinh`, {
    x: 3.2,
    y: 5.1,
    w: 6.9,
    h: 0.65,
    fontFace: 'Arial',
    fontSize: 16,
    bold: true,
    color: '451A03',
    fill: { color: 'FCD34D' },
    align: 'center',
    valign: 'middle',
  });

  // Các slide câu lệnh (mỗi câu 1 slide rõ ràng, chữ siêu to dễ nhìn cuối lớp)
  phrases.forEach((phrase, idx) => {
    const slide = pptx.addSlide();
    slide.background = { color: 'F6F8FE' };

    // Thanh header màu Indigo
    slide.addShape('rect', {
      x: 0,
      y: 0,
      w: 13.33,
      h: 0.95,
      fill: { color: '4F3CF5' },
    });

    slide.addText(
      `CLASSROOM LANGUAGE • ${phrase.subjectTag || phrase.category}`.toUpperCase(),
      {
        x: 0.6,
        y: 0.18,
        w: 9.5,
        h: 0.6,
        fontFace: 'Trebuchet MS',
        fontSize: 16,
        bold: true,
        color: 'FFFFFF',
      }
    );

    slide.addText(`${idx + 1} / ${phrases.length}`, {
      x: 11.2,
      y: 0.2,
      w: 1.5,
      h: 0.55,
      fontFace: 'Trebuchet MS',
      fontSize: 16,
      bold: true,
      color: '451A03',
      fill: { color: 'FCD34D' },
      align: 'center',
      valign: 'middle',
    });

    // Thẻ nội dung chính
    slide.addShape('roundRect', {
      x: 0.75,
      y: 1.35,
      w: 11.83,
      h: 4.55,
      fill: { color: 'FFFFFF' },
      line: { color: 'C7D2FE', width: 2 },
      rectRadius: 0.3,
    });

    // Câu Tiếng Anh cỡ cực lớn
    slide.addText(`"${phrase.english}"`, {
      x: 1.1,
      y: 1.7,
      w: 11.1,
      h: 1.6,
      fontFace: 'Trebuchet MS',
      fontSize: phrase.english.length > 26 ? 40 : 48,
      bold: true,
      color: '0F172A',
      align: 'center',
      valign: 'middle',
    });

    // Phiên âm IPA
    if (phrase.ipa) {
      slide.addText(phrase.ipa, {
        x: 3.1,
        y: 3.35,
        w: 7.1,
        h: 0.65,
        fontFace: 'Courier New',
        fontSize: 22,
        bold: true,
        color: '334155',
        fill: { color: 'F1F5F9' },
        align: 'center',
        valign: 'middle',
      });
    }

    // Nghĩa Tiếng Việt
    slide.addText(`👉  ${phrase.vietnamese}`, {
      x: 1.1,
      y: 4.3,
      w: 11.1,
      h: 1.1,
      fontFace: 'Arial',
      fontSize: 28,
      bold: true,
      color: '4F3CF5',
      align: 'center',
      valign: 'middle',
    });

    // Thanh mẹo đứng lớp ở chân slide
    if (phrase.tip) {
      slide.addShape('roundRect', {
        x: 0.75,
        y: 6.1,
        w: 11.83,
        h: 0.95,
        fill: { color: 'FEF3C7' },
        line: { color: 'FCD34D', width: 1.5 },
        rectRadius: 0.2,
      });

      slide.addText(`💡 Mẹo đứng lớp: ${phrase.tip}`, {
        x: 1.0,
        y: 6.18,
        w: 11.3,
        h: 0.78,
        fontFace: 'Arial',
        fontSize: 15,
        bold: true,
        color: '78350F',
        valign: 'middle',
      });
    }

    slide.addNotes(
      `Câu lệnh: ${phrase.english}\nPhiên âm: ${phrase.ipa}\nNghĩa: ${phrase.vietnamese}\nMẹo đứng lớp: ${phrase.tip}`
    );
  });

  await pptx.writeFile({ fileName: makeSafeFilename(title, 'pptx') });
}
