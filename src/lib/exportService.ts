import * as XLSX from 'xlsx';
import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import { saveAs } from 'file-saver';
import {
  AttendanceRecord,
  Department,
  LogbookEntry,
  PeriodicGrade,
  SchoolMeta,
  StudentAttendanceSummary,
  StudentFinalSummary,
  Subject,
  Teacher,
  TeacherProgressSummary,
  TeachingPlan,
  TimetableSlot,
  formatScoreDisplay,
  getDayLabel,
} from '../types/education';

export type ExportFormat = 'xlsx' | 'docx';

function dateStamp(): string {
  return new Date().toISOString().slice(0, 10);
}

function autoFitColumns(rows: Record<string, unknown>[]): XLSX.ColInfo[] {
  if (rows.length === 0) return [];
  const keys = Object.keys(rows[0]);
  return keys.map((key) => {
    const maxLen = Math.max(
      key.length,
      ...rows.map((r) => String(r[key] ?? '').length),
    );
    return { wch: Math.min(48, Math.max(10, maxLen + 3)) };
  });
}

function downloadWorkbook(sheets: Array<{ name: string; rows: Record<string, unknown>[] }>, filename: string) {
  const wb = XLSX.utils.book_new();
  sheets.forEach((sheet) => {
    const safeRows = sheet.rows.length > 0 ? sheet.rows : [{ 'Thông báo': 'Chưa có dữ liệu' }];
    const ws = XLSX.utils.json_to_sheet(safeRows);
    ws['!cols'] = autoFitColumns(safeRows);
    XLSX.utils.book_append_sheet(wb, ws, sheet.name.slice(0, 31));
  });
  const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  saveAs(
    new Blob([wbout], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
    `${filename}.xlsx`,
  );
}

function makeDocxCell(text: string, bold = false, bg?: string): TableCell {
  return new TableCell({
    shading: bg ? { fill: bg } : undefined,
    margins: { top: 80, bottom: 80, left: 100, right: 100 },
    children: [
      new Paragraph({
        children: [
          new TextRun({
            text,
            bold,
            size: 20,
            font: 'Times New Roman',
          }),
        ],
      }),
    ],
  });
}

function makeDocxTable(headers: string[], rows: string[][]): Table {
  const borderSpec = {
    style: BorderStyle.SINGLE,
    size: 4,
    color: 'CBD5E1',
  };
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: borderSpec,
      bottom: borderSpec,
      left: borderSpec,
      right: borderSpec,
      insideHorizontal: borderSpec,
      insideVertical: borderSpec,
    },
    rows: [
      new TableRow({
        tableHeader: true,
        children: headers.map((h) => makeDocxCell(h, true, 'F1F5F9')),
      }),
      ...(rows.length > 0
        ? rows.map(
            (r) =>
              new TableRow({
                children: r.map((cell) => makeDocxCell(cell, false)),
              }),
          )
        : [
            new TableRow({
              children: [
                new TableCell({
                  columnSpan: headers.length,
                  children: [
                    new Paragraph({
                      children: [
                        new TextRun({ text: 'Không có dữ liệu phù hợp.', italics: true, size: 20, font: 'Times New Roman' }),
                      ],
                    }),
                  ],
                }),
              ],
            }),
          ]),
    ],
  });
}

async function downloadDocxDocument(
  meta: SchoolMeta,
  title: string,
  subtitle: string,
  sections: Array<{ heading?: string; paragraphs?: string[]; table?: { headers: string[]; rows: string[][] } }>,
  filename: string,
  signerLeft = 'Người lập biểu',
  signerRight = 'Ban Giám Hiệu',
) {
  const children: Array<Paragraph | Table> = [
    new Paragraph({
      alignment: AlignmentType.LEFT,
      children: [
        new TextRun({ text: meta.schoolName.toUpperCase(), bold: true, size: 22, font: 'Times New Roman' }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.LEFT,
      spacing: { after: 200 },
      children: [
        new TextRun({
          text: `Năm học: ${meta.academicYear} · Học kỳ: ${meta.currentSemester} · Tuần: ${meta.currentWeek}`,
          size: 20,
          color: '475569',
          font: 'Times New Roman',
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      heading: HeadingLevel.HEADING_1,
      spacing: { before: 120, after: 80 },
      children: [
        new TextRun({ text: title.toUpperCase(), bold: true, size: 28, font: 'Times New Roman', color: '0F172A' }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 280 },
      children: [
        new TextRun({ text: subtitle, italics: true, size: 22, font: 'Times New Roman', color: '334155' }),
      ],
    }),
  ];

  sections.forEach((sec) => {
    if (sec.heading) {
      children.push(
        new Paragraph({
          spacing: { before: 240, after: 100 },
          children: [
            new TextRun({ text: sec.heading, bold: true, size: 24, font: 'Times New Roman', color: '1E3A8A' }),
          ],
        }),
      );
    }
    if (sec.paragraphs) {
      sec.paragraphs.forEach((p) => {
        children.push(
          new Paragraph({
            spacing: { after: 80 },
            children: [new TextRun({ text: p, size: 21, font: 'Times New Roman' })],
          }),
        );
      });
    }
    if (sec.table) {
      children.push(makeDocxTable(sec.table.headers, sec.table.rows));
    }
  });

  // Signature block
  children.push(
    new Paragraph({
      spacing: { before: 360, after: 80 },
      alignment: AlignmentType.RIGHT,
      children: [
        new TextRun({
          text: `Ngày xuất báo cáo: ${new Date().toLocaleDateString('vi-VN')}`,
          italics: true,
          size: 20,
          font: 'Times New Roman',
        }),
      ],
    }),
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: {
        top: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
        bottom: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
        left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
        right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
        insideHorizontal: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
        insideVertical: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
      },
      rows: [
        new TableRow({
          children: [
            new TableCell({
              children: [
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  children: [new TextRun({ text: signerLeft, bold: true, size: 22, font: 'Times New Roman' })],
                }),
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  spacing: { before: 400 },
                  children: [new TextRun({ text: '(Ký và ghi rõ họ tên)', italics: true, size: 18, font: 'Times New Roman' })],
                }),
              ],
            }),
            new TableCell({
              children: [
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  children: [new TextRun({ text: signerRight, bold: true, size: 22, font: 'Times New Roman' })],
                }),
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  spacing: { before: 400 },
                  children: [new TextRun({ text: '(Ký tên, đóng dấu)', italics: true, size: 18, font: 'Times New Roman' })],
                }),
              ],
            }),
          ],
        }),
      ],
    }),
  );

  const doc = new Document({
    sections: [{ properties: {}, children }],
  });
  const blob = await Packer.toBlob(doc);
  saveAs(blob, `${filename}.docx`);
}

const PLAN_STATUS_LABELS: Record<TeachingPlan['status'], string> = {
  planned: 'Chưa dạy',
  in_progress: 'Đang dạy',
  completed: 'Đã hoàn thành',
};

const ATT_STATUS_LABELS: Record<AttendanceRecord['status'], string> = {
  excused: 'Vắng có phép',
  unexcused: 'Vắng không phép',
  late: 'Đi muộn',
};

// =========================================================
// 1. Export Kế hoạch giảng dạy (Teaching Plans)
// =========================================================
export async function exportTeachingPlans(
  plans: TeachingPlan[],
  meta: SchoolMeta,
  filterLabel: string,
  format: ExportFormat,
) {
  const filename = `KeHoachGiangDay_${meta.currentSemester}_${dateStamp()}`;
  if (format === 'xlsx') {
    const rows = plans.map((p, idx) => ({
      STT: idx + 1,
      'Giáo viên': p.teacherName,
      Lớp: p.className,
      'Môn học': p.subjectName,
      'Học kỳ': p.semester,
      'Tiết PPCT': p.lessonNumber,
      'Chương / Chủ đề': p.chapter,
      'Tên bài dạy': p.lessonTitle,
      'Tuần dự kiến': p.plannedWeek,
      'Số tiết': p.periodsCount,
      'Trạng thái': PLAN_STATUS_LABELS[p.status],
      'Ngày hoàn thành': p.completedDate || '—',
      'Ghi chú': p.notes || '',
    }));
    downloadWorkbook([{ name: 'Kế hoạch giảng dạy', rows }], filename);
  } else {
    await downloadDocxDocument(
      meta,
      'Kế hoạch giảng dạy và tiến độ bài dạy',
      `Phạm vi: ${filterLabel}`,
      [
        {
          heading: `Tổng số bài dạy: ${plans.length} (Đã hoàn thành: ${plans.filter((p) => p.status === 'completed').length})`,
          table: {
            headers: ['PPCT', 'Lớp', 'Môn', 'Giáo viên', 'Tên bài dạy', 'Tuần DK', 'Trạng thái', 'Ngày dạy'],
            rows: plans.map((p) => [
              String(p.lessonNumber),
              p.className,
              p.subjectName,
              p.teacherName,
              p.lessonTitle,
              `Tuần ${p.plannedWeek}`,
              PLAN_STATUS_LABELS[p.status],
              p.completedDate || '—',
            ]),
          },
        },
      ],
      filename,
      'Tổ trưởng chuyên môn',
      'Ban Giám Hiệu',
    );
  }
}

// =========================================================
// 2. Export Thời khóa biểu (Timetable)
// =========================================================
export async function exportTimetable(
  slots: TimetableSlot[],
  meta: SchoolMeta,
  filterLabel: string,
  format: ExportFormat,
) {
  const filename = `ThoiKhoaBieu_${meta.currentSemester}_${dateStamp()}`;
  if (format === 'xlsx') {
    const rows = slots.map((s, idx) => ({
      STT: idx + 1,
      'Học kỳ': s.semester,
      Thứ: getDayLabel(s.dayOfWeek),
      Tiết: s.period,
      Lớp: s.className,
      'Môn học': s.subjectName,
      'Giáo viên': s.teacherName,
      'Phòng học': s.room || '—',
    }));
    downloadWorkbook([{ name: 'Thời khóa biểu', rows }], filename);
  } else {
    await downloadDocxDocument(
      meta,
      'Phân công thời khóa biểu',
      `Phạm vi: ${filterLabel}`,
      [
        {
          table: {
            headers: ['Thứ', 'Tiết', 'Lớp', 'Môn học', 'Giáo viên giảng dạy', 'Phòng'],
            rows: slots.map((s) => [
              getDayLabel(s.dayOfWeek),
              `Tiết ${s.period}`,
              s.className,
              s.subjectName,
              s.teacherName,
              s.room || '—',
            ]),
          },
        },
      ],
      filename,
      'Bộ phận Giáo vụ',
      'Hiệu trưởng',
    );
  }
}

// =========================================================
// 3. Export Sổ đầu bài (Logbook)
// =========================================================
export async function exportLogbookEntries(
  entries: LogbookEntry[],
  meta: SchoolMeta,
  filterLabel: string,
  format: ExportFormat,
) {
  const filename = `SoDauBai_${meta.currentSemester}_${dateStamp()}`;
  if (format === 'xlsx') {
    const rows = entries.map((e, idx) => ({
      STT: idx + 1,
      Tuần: e.weekNumber,
      Ngày: e.date,
      Thứ: getDayLabel(e.dayOfWeek),
      Tiết: e.period,
      Lớp: e.className,
      'Môn học': e.subjectName,
      'Giáo viên': e.teacherName,
      'Tiết PPCT': e.lessonNumber,
      'Tên bài dạy': e.lessonTitle,
      'Sĩ số': e.totalStudents,
      'Số vắng': e.absentCount,
      'Chi tiết vắng': e.absentSummary,
      'Xếp loại giờ': e.lessonRating,
      'Điểm giờ': e.lessonScore,
      'Nhận xét': e.comment,
      'Dặn dò': e.homework,
    }));
    downloadWorkbook([{ name: 'Sổ đầu bài', rows }], filename);
  } else {
    await downloadDocxDocument(
      meta,
      'Sổ đầu bài điện tử',
      `Phạm vi: ${filterLabel}`,
      [
        {
          table: {
            headers: ['Ngày / Tiết', 'Lớp', 'Môn / GV', 'Bài dạy (PPCT)', 'Vắng', 'Xếp loại / Điểm', 'Nhận xét'],
            rows: entries.map((e) => [
              `${e.date} (T${e.period})`,
              e.className,
              `${e.subjectName} - ${e.teacherName}`,
              `Tiết ${e.lessonNumber}: ${e.lessonTitle}`,
              `${e.absentCount}/${e.totalStudents} (${e.absentSummary})`,
              `${e.lessonRating} (${e.lessonScore})`,
              e.comment || '—',
            ]),
          },
        },
      ],
      filename,
      'Giáo viên ghi sổ',
      'Ban Giám Hiệu',
    );
  }
}

// =========================================================
// 4. Export Báo cáo chuyên cần (Attendance Report)
// =========================================================
export async function exportAttendanceReport(
  summaries: StudentAttendanceSummary[],
  records: AttendanceRecord[],
  meta: SchoolMeta,
  filterLabel: string,
  format: ExportFormat,
) {
  const filename = `BaoCaoChuyenCan_${meta.currentSemester}_${dateStamp()}`;
  if (format === 'xlsx') {
    const summaryRows = summaries.map((s, idx) => ({
      STT: idx + 1,
      'Mã HS': s.student.studentCode,
      'Họ và tên': s.student.fullName,
      Lớp: s.student.className,
      'Tổng tiết đã học': s.totalPeriodsLogged,
      'Số tiết có mặt': s.presentPeriods,
      'Vắng có phép': s.excusedCount,
      'Vắng không phép': s.unexcusedCount,
      'Đi muộn': s.lateCount,
      'Tỉ lệ chuyên cần (%)': s.attendanceRate,
    }));
    const detailRows = records.map((r, idx) => ({
      STT: idx + 1,
      Ngày: r.date,
      Tuần: r.weekNumber,
      Tiết: r.period,
      Lớp: r.className,
      'Môn học': r.subjectName,
      'Mã HS': r.studentCode,
      'Họ và tên': r.studentName,
      'Trạng thái': ATT_STATUS_LABELS[r.status],
      'Ghi chú': r.note,
    }));
    downloadWorkbook(
      [
        { name: 'Tổng hợp chuyên cần', rows: summaryRows },
        { name: 'Chi tiết vắng & muộn', rows: detailRows },
      ],
      filename,
    );
  } else {
    await downloadDocxDocument(
      meta,
      'Báo cáo tổng hợp chuyên cần học sinh',
      `Phạm vi: ${filterLabel}`,
      [
        {
          heading: '1. Bảng tổng hợp chuyên cần theo học sinh',
          table: {
            headers: ['Mã HS', 'Họ và tên', 'Lớp', 'Tổng tiết', 'Có phép', 'Không phép', 'Đi muộn', 'Chuyên cần (%)'],
            rows: summaries.map((s) => [
              s.student.studentCode,
              s.student.fullName,
              s.student.className,
              String(s.totalPeriodsLogged),
              String(s.excusedCount),
              String(s.unexcusedCount),
              String(s.lateCount),
              `${s.attendanceRate}%`,
            ]),
          },
        },
        {
          heading: '2. Nhật ký chi tiết các lượt vắng / đi muộn',
          table: {
            headers: ['Ngày / Tiết', 'Lớp', 'Môn học', 'Học sinh', 'Loại', 'Ghi chú'],
            rows: records.map((r) => [
              `${r.date} (T${r.period})`,
              r.className,
              r.subjectName,
              r.studentName,
              ATT_STATUS_LABELS[r.status],
              r.note || '—',
            ]),
          },
        },
      ],
      filename,
      'Giáo viên chủ nhiệm',
      'Ban Giám Hiệu',
    );
  }
}

// =========================================================
// 5. Export Điểm định kỳ (Periodic Grades)
// =========================================================
export async function exportPeriodicGrades(
  grades: PeriodicGrade[],
  meta: SchoolMeta,
  filterLabel: string,
  format: ExportFormat,
) {
  const filename = `BangDiemDinhKy_${meta.currentSemester}_${dateStamp()}`;
  if (format === 'xlsx') {
    const rows = grades.map((g, idx) => ({
      STT: idx + 1,
      'Mã HS': g.studentCode,
      'Họ và tên': g.studentName,
      Lớp: g.className,
      'Môn học': g.subjectName,
      TX1: g.tx1 >= 0 ? g.tx1 : '',
      TX2: g.tx2 >= 0 ? g.tx2 : '',
      TX3: g.tx3 >= 0 ? g.tx3 : '',
      'Giữa kỳ (x2)': g.gk >= 0 ? g.gk : '',
      'Cuối kỳ (x3)': g.ck >= 0 ? g.ck : '',
      'ĐTB Môn': g.avgScore >= 0 ? g.avgScore : '',
      'Xếp loại': g.rankLabel,
      'Nhận xét': g.teacherNote,
    }));
    downloadWorkbook([{ name: 'Bảng điểm định kỳ', rows }], filename);
  } else {
    await downloadDocxDocument(
      meta,
      'Bảng điểm đánh giá định kỳ',
      `Phạm vi: ${filterLabel}`,
      [
        {
          table: {
            headers: ['Mã HS', 'Họ và tên', 'Lớp', 'Môn', 'TX1', 'TX2', 'TX3', 'GK', 'CK', 'ĐTB', 'Xếp loại'],
            rows: grades.map((g) => [
              g.studentCode,
              g.studentName,
              g.className,
              g.subjectName,
              formatScoreDisplay(g.tx1),
              formatScoreDisplay(g.tx2),
              formatScoreDisplay(g.tx3),
              formatScoreDisplay(g.gk),
              formatScoreDisplay(g.ck),
              formatScoreDisplay(g.avgScore),
              g.rankLabel,
            ]),
          },
        },
      ],
      filename,
      'Giáo viên bộ môn',
      'Ban Giám Hiệu',
    );
  }
}

// =========================================================
// 6. Export Hồ sơ từng Giáo viên (Per-Teacher Dossier)
// =========================================================
export async function exportTeacherDossier(
  teacher: Teacher,
  progress: TeacherProgressSummary,
  slots: TimetableSlot[],
  plans: TeachingPlan[],
  logs: LogbookEntry[],
  meta: SchoolMeta,
  format: ExportFormat,
) {
  const safeCode = teacher.code.replace(/[^a-zA-Z0-9_-]/g, '');
  const filename = `HoSoGiaoVien_${safeCode}_${meta.currentSemester}_${dateStamp()}`;

  if (format === 'xlsx') {
    const overviewRows = [
      {
        'Mã GV': teacher.code,
        'Họ và tên': teacher.fullName,
        'Tổ chuyên môn': teacher.department,
        'Môn giảng dạy': teacher.primarySubject,
        'Lớp chủ nhiệm': teacher.homeroomClass || 'Không',
        'Định mức tiết/tuần': teacher.targetPeriodsPerWeek,
        'Số tiết TKB hiện tại': progress.weeklyTimetableSlots,
        'Tổng bài dạy KH': progress.totalPlannedLessons,
        'Đã hoàn thành': progress.completedLessons,
        'Tỉ lệ hoàn thành (%)': progress.completionRate,
        'Bài chậm tiến độ': progress.behindScheduleLessons,
        'Số lượt ghi Sổ đầu bài': progress.loggedEntriesCount,
        'Điểm TB giờ dạy': progress.avgLessonScore,
      },
    ];
    const slotRows = slots.map((s, i) => ({
      STT: i + 1,
      Thứ: getDayLabel(s.dayOfWeek),
      Tiết: s.period,
      Lớp: s.className,
      Môn: s.subjectName,
      Phòng: s.room,
    }));
    const planRows = plans.map((p, i) => ({
      STT: i + 1,
      Lớp: p.className,
      'Tiết PPCT': p.lessonNumber,
      'Tên bài dạy': p.lessonTitle,
      'Tuần DK': p.plannedWeek,
      'Trạng thái': PLAN_STATUS_LABELS[p.status],
      'Ngày dạy': p.completedDate || '—',
    }));
    const logRows = logs.map((l, i) => ({
      STT: i + 1,
      Ngày: l.date,
      Tiết: l.period,
      Lớp: l.className,
      'Bài dạy': `Tiết ${l.lessonNumber}: ${l.lessonTitle}`,
      'Sĩ số / Vắng': `${l.totalStudents - l.absentCount}/${l.totalStudents} (${l.absentSummary})`,
      'Xếp loại': `${l.lessonRating} (${l.lessonScore})`,
      'Nhận xét': l.comment,
    }));

    downloadWorkbook(
      [
        { name: '1. Tổng quan GV', rows: overviewRows },
        { name: '2. Thời khóa biểu', rows: slotRows },
        { name: '3. Tiến độ bài dạy', rows: planRows },
        { name: '4. Sổ đầu bài', rows: logRows },
      ],
      filename,
    );
  } else {
    await downloadDocxDocument(
      meta,
      `Báo cáo tiến trình giảng dạy giáo viên: ${teacher.fullName}`,
      `Mã GV: ${teacher.code} · Tổ chuyên môn: ${teacher.department} · Môn: ${teacher.primarySubject}`,
      [
        {
          heading: '1. Tổng quan định mức & tiến độ hoàn thành',
          paragraphs: [
            `• Lớp chủ nhiệm: ${teacher.homeroomClass || 'Không phân công'} | Định mức tuần: ${teacher.targetPeriodsPerWeek} tiết | Số tiết TKB: ${progress.weeklyTimetableSlots} tiết.`,
            `• Tiến độ chương trình: Đã dạy ${progress.completedLessons}/${progress.totalPlannedLessons} bài (${progress.completionRate}%) · Chậm tiến độ: ${progress.behindScheduleLessons} bài.`,
            `• Nhật ký Sổ đầu bài: ${progress.loggedEntriesCount} tiết đã ghi · Điểm đánh giá giờ dạy trung bình: ${progress.avgLessonScore}/10.`,
          ],
        },
        {
          heading: '2. Thời khóa biểu giảng dạy',
          table: {
            headers: ['Thứ', 'Tiết', 'Lớp', 'Môn học', 'Phòng'],
            rows: slots.map((s) => [getDayLabel(s.dayOfWeek), `Tiết ${s.period}`, s.className, s.subjectName, s.room || '—']),
          },
        },
        {
          heading: '3. Kế hoạch giảng dạy từng bài dạy',
          table: {
            headers: ['PPCT', 'Lớp', 'Tên bài dạy', 'Tuần DK', 'Trạng thái', 'Ngày dạy'],
            rows: plans.map((p) => [
              String(p.lessonNumber),
              p.className,
              p.lessonTitle,
              `Tuần ${p.plannedWeek}`,
              PLAN_STATUS_LABELS[p.status],
              p.completedDate || '—',
            ]),
          },
        },
        {
          heading: '4. Nhật ký Sổ đầu bài đã báo cáo',
          table: {
            headers: ['Ngày / Tiết', 'Lớp', 'Bài dạy', 'Vắng', 'Xếp loại / Điểm', 'Nhận xét'],
            rows: logs.map((l) => [
              `${l.date} (T${l.period})`,
              l.className,
              l.lessonTitle,
              `${l.absentCount} (${l.absentSummary})`,
              `${l.lessonRating} (${l.lessonScore})`,
              l.comment || '—',
            ]),
          },
        },
      ],
      filename,
      `Giáo viên: ${teacher.fullName}`,
      'Tổ trưởng / Ban Giám Hiệu',
    );
  }
}

// =========================================================
// 7. Export Tổng hợp Kết quả học tập cuối kỳ (Final Term Report)
// =========================================================
export async function exportFinalTermReport(
  finalSummaries: StudentFinalSummary[],
  subjects: Subject[],
  teacherProgress: TeacherProgressSummary[],
  meta: SchoolMeta,
  classLabel: string,
  format: ExportFormat,
) {
  const filename = `TongHopKetQuaCuoiKy_${meta.currentSemester}_${classLabel.replace(/\s+/g, '')}_${dateStamp()}`;

  const rankCounts = {
    xuatSac: finalSummaries.filter((s) => s.titleAward === 'Học sinh Xuất sắc').length,
    gioi: finalSummaries.filter((s) => s.titleAward === 'Học sinh Giỏi').length,
    tienTien: finalSummaries.filter((s) => s.titleAward === 'Học sinh Tiên tiến').length,
    dat: finalSummaries.filter((s) => s.titleAward === 'Đạt').length,
    chuaDat: finalSummaries.filter((s) => s.titleAward === 'Chưa đạt').length,
  };

  if (format === 'xlsx') {
    const mainRows = finalSummaries.map((s, idx) => {
      const row: Record<string, unknown> = {
        STT: idx + 1,
        'Mã HS': s.student.studentCode,
        'Họ và tên': s.student.fullName,
        Lớp: s.student.className,
      };
      subjects.forEach((sub) => {
        const val = s.subjectAverages[sub.id];
        row[sub.name] = val >= 0 ? val : '';
      });
      row['ĐTB Chung'] = s.overallAverage >= 0 ? s.overallAverage : '';
      row['Học lực'] = s.academicRank;
      row['Hạnh kiểm'] = s.conduct;
      row['Chuyên cần (%)'] = s.attendanceRate;
      row['Vắng CP'] = s.excusedCount;
      row['Vắng KP'] = s.unexcusedCount;
      row['Danh hiệu'] = s.titleAward;
      return row;
    });

    const statsRows = [
      { 'Chỉ tiêu': 'Tổng số học sinh', 'Số lượng': finalSummaries.length, 'Tỉ lệ (%)': 100 },
      { 'Chỉ tiêu': 'Học sinh Xuất sắc', 'Số lượng': rankCounts.xuatSac, 'Tỉ lệ (%)': finalSummaries.length ? Math.round((rankCounts.xuatSac / finalSummaries.length) * 1000) / 10 : 0 },
      { 'Chỉ tiêu': 'Học sinh Giỏi', 'Số lượng': rankCounts.gioi, 'Tỉ lệ (%)': finalSummaries.length ? Math.round((rankCounts.gioi / finalSummaries.length) * 1000) / 10 : 0 },
      { 'Chỉ tiêu': 'Học sinh Tiên tiến', 'Số lượng': rankCounts.tienTien, 'Tỉ lệ (%)': finalSummaries.length ? Math.round((rankCounts.tienTien / finalSummaries.length) * 1000) / 10 : 0 },
      { 'Chỉ tiêu': 'Đạt', 'Số lượng': rankCounts.dat, 'Tỉ lệ (%)': finalSummaries.length ? Math.round((rankCounts.dat / finalSummaries.length) * 1000) / 10 : 0 },
      { 'Chỉ tiêu': 'Chưa đạt', 'Số lượng': rankCounts.chuaDat, 'Tỉ lệ (%)': finalSummaries.length ? Math.round((rankCounts.chuaDat / finalSummaries.length) * 1000) / 10 : 0 },
    ];

    const teacherRows = teacherProgress.map((tp, idx) => ({
      STT: idx + 1,
      'Mã GV': tp.teacher.code,
      'Giáo viên': tp.teacher.fullName,
      'Môn': tp.teacher.primarySubject,
      'Tổng bài KH': tp.totalPlannedLessons,
      'Đã dạy': tp.completedLessons,
      'Hoàn thành (%)': tp.completionRate,
      'Chậm tiến độ': tp.behindScheduleLessons,
      'Điểm giờ dạy TB': tp.avgLessonScore,
    }));

    downloadWorkbook(
      [
        { name: 'Tổng hợp KQHT Cuối kỳ', rows: mainRows },
        { name: 'Thống kê danh hiệu', rows: statsRows },
        { name: 'Tiến độ giảng dạy GV', rows: teacherRows },
      ],
      filename,
    );
  } else {
    const subjectHeaders = subjects.map((s) => s.code);
    await downloadDocxDocument(
      meta,
      `Báo cáo tổng kết kết quả học tập cuối kỳ (${meta.currentSemester})`,
      `Phạm vi: ${classLabel} · Năm học ${meta.academicYear}`,
      [
        {
          heading: '1. Thống kê xếp loại & danh hiệu cuối kỳ',
          paragraphs: [
            `• Tổng số học sinh: ${finalSummaries.length} · Xuất sắc: ${rankCounts.xuatSac} · Giỏi: ${rankCounts.gioi} · Tiên tiến: ${rankCounts.tienTien} · Đạt: ${rankCounts.dat} · Chưa đạt: ${rankCounts.chuaDat}.`,
          ],
        },
        {
          heading: '2. Bảng tổng hợp kết quả học tập & chuyên cần',
          table: {
            headers: ['Mã HS', 'Họ và tên', 'Lớp', ...subjectHeaders, 'ĐTB', 'Học lực', 'HK', 'CC%', 'Danh hiệu'],
            rows: finalSummaries.map((s) => [
              s.student.studentCode,
              s.student.fullName,
              s.student.className,
              ...subjects.map((sub) => formatScoreDisplay(s.subjectAverages[sub.id] ?? -1)),
              formatScoreDisplay(s.overallAverage),
              s.academicRank,
              s.conduct,
              `${s.attendanceRate}%`,
              s.titleAward,
            ]),
          },
        },
        {
          heading: '3. Tổng hợp tiến độ hoàn thành chương trình của Giáo viên',
          table: {
            headers: ['Mã GV', 'Giáo viên', 'Môn', 'Đã dạy / KH', 'Hoàn thành', 'Chậm tiến độ', 'Điểm TB giờ'],
            rows: teacherProgress.map((tp) => [
              tp.teacher.code,
              tp.teacher.fullName,
              tp.teacher.primarySubject,
              `${tp.completedLessons}/${tp.totalPlannedLessons}`,
              `${tp.completionRate}%`,
              String(tp.behindScheduleLessons),
              tp.avgLessonScore > 0 ? tp.avgLessonScore.toFixed(1) : '—',
            ]),
          },
        },
      ],
      filename,
      'Thư ký Hội đồng',
      'Hiệu trưởng',
    );
  }
}

// =========================================================
// 8. Export Danh sách Tổ chuyên môn & Thành viên
// =========================================================
export async function exportDepartments(
  departments: Department[],
  teachers: Teacher[],
  meta: SchoolMeta,
  format: ExportFormat,
) {
  const filename = `ToChuyenMon_${meta.academicYear}_${dateStamp()}`;
  const enriched = departments.map((dept) => {
    const members = teachers.filter((t) => t.department === dept.name);
    return { dept, members };
  });

  if (format === 'xlsx') {
    const deptRows = enriched.map(({ dept, members }, idx) => ({
      STT: idx + 1,
      'Mã tổ': dept.code,
      'Tên tổ chuyên môn': dept.name,
      'Tổ trưởng': dept.headTeacherName || '—',
      'Môn phụ trách': dept.subjectFocus || '—',
      'Số thành viên': members.length,
      'Danh sách thành viên': members.map((m) => `${m.fullName} (${m.code})`).join(', ') || 'Chưa có',
      'Mô tả': dept.description || '',
    }));
    const memberRows = teachers.map((t, idx) => ({
      STT: idx + 1,
      'Mã GV': t.code,
      'Họ và tên': t.fullName,
      'Tổ chuyên môn': t.department,
      'Môn chính': t.primarySubject,
      'Lớp chủ nhiệm': t.homeroomClass || '—',
      'Định mức tiết/tuần': t.targetPeriodsPerWeek,
    }));
    downloadWorkbook(
      [
        { name: 'Danh sách Tổ chuyên môn', rows: deptRows },
        { name: 'Thành viên giáo viên', rows: memberRows },
      ],
      filename,
    );
  } else {
    await downloadDocxDocument(
      meta,
      'Danh sách tổ chuyên môn và đội ngũ giáo viên',
      `Năm học ${meta.academicYear} · Tổng số tổ: ${departments.length} · Tổng số giáo viên: ${teachers.length}`,
      [
        {
          heading: '1. Tổng hợp các Tổ chuyên môn',
          table: {
            headers: ['Mã tổ', 'Tên tổ chuyên môn', 'Tổ trưởng', 'Số TV', 'Thành viên', 'Mô tả'],
            rows: enriched.map(({ dept, members }) => [
              dept.code,
              dept.name,
              dept.headTeacherName || '—',
              String(members.length),
              members.map((m) => m.fullName).join(', ') || 'Chưa có',
              dept.description || '—',
            ]),
          },
        },
      ],
      filename,
      'Bộ phận Tổ chức',
      'Hiệu trưởng',
    );
  }
}

