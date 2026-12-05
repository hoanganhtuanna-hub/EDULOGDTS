import {
  AttendanceRecord,
  Department,
  LogbookEntry,
  PeriodicGrade,
  SchoolClass,
  SchoolMeta,
  Student,
  Subject,
  Teacher,
  TeachingPlan,
  TimetableSlot,
  computeSubjectAverage,
} from '../types/education';

export interface SeedBundle {
  schoolMeta: SchoolMeta;
  departments: Department[];
  teachers: Teacher[];
  classes: SchoolClass[];
  subjects: Subject[];
  students: Student[];
  teachingPlans: TeachingPlan[];
  timetableSlots: TimetableSlot[];
  logbookEntries: LogbookEntry[];
  attendanceRecords: AttendanceRecord[];
  periodicGrades: PeriodicGrade[];
}

export function buildSeedBundle(): SeedBundle {
  const schoolMeta: SchoolMeta = {
    id: 'config',
    schoolName: 'DUYTANSCHOOL - THCS',
    academicYear: '2025-2026',
    currentSemester: 'HK1',
    currentWeek: 10,
    seeded: true,
    logoDataUrl: '',
  };

  const departments: Department[] = [
    {
      id: 'dept_toan_tin',
      code: 'TO_TOAN_TIN',
      name: 'Tổ Toán - Tin',
      headTeacherName: 'Nguyễn Minh Tuấn',
      subjectFocus: 'Toán học, Tin học',
      description: 'Phụ trách giảng dạy môn Toán, Tin học và bồi dưỡng học sinh giỏi Toán cấp trường.',
    },
    {
      id: 'dept_van',
      code: 'TO_NGU_VAN',
      name: 'Tổ Ngữ văn',
      headTeacherName: 'Trần Thị Lan Anh',
      subjectFocus: 'Ngữ văn',
      description: 'Phụ trách giảng dạy Ngữ văn các khối lớp và sinh hoạt chuyên đề văn học.',
    },
    {
      id: 'dept_ngoai_ngu',
      code: 'TO_NGOAI_NGU',
      name: 'Tổ Ngoại ngữ',
      headTeacherName: 'Lê Hoàng Nam',
      subjectFocus: 'Tiếng Anh',
      description: 'Phụ trách môn Tiếng Anh và câu lạc bộ giao tiếp ngoại ngữ toàn trường.',
    },
    {
      id: 'dept_ly_cn',
      code: 'TO_VAT_LY',
      name: 'Tổ Vật lý - CN',
      headTeacherName: 'Phạm Thu Hà',
      subjectFocus: 'Vật lý, Công nghệ',
      description: 'Quản lý phòng thí nghiệm Vật lý và thực hành STEM khối THPT.',
    },
    {
      id: 'dept_hoa_sinh',
      code: 'TO_HOA_SINH',
      name: 'Tổ Hóa - Sinh',
      headTeacherName: 'Vũ Quang Huy',
      subjectFocus: 'Hóa học, Sinh học',
      description: 'Phụ trách giảng dạy Hóa học, Sinh học và an toàn phòng thực hành Hóa.',
    },
  ];

  const teachers: Teacher[] = [
    {
      id: 'gv_tuan',
      code: 'GV01',
      fullName: 'Nguyễn Minh Tuấn',
      department: 'Tổ Toán - Tin',
      primarySubject: 'Toán học',
      homeroomClass: '10A1',
      targetPeriodsPerWeek: 17,
    },
    {
      id: 'gv_lananh',
      code: 'GV02',
      fullName: 'Trần Thị Lan Anh',
      department: 'Tổ Ngữ văn',
      primarySubject: 'Ngữ văn',
      homeroomClass: '10A2',
      targetPeriodsPerWeek: 17,
    },
    {
      id: 'gv_nam',
      code: 'GV03',
      fullName: 'Lê Hoàng Nam',
      department: 'Tổ Ngoại ngữ',
      primarySubject: 'Tiếng Anh',
      homeroomClass: '11B1',
      targetPeriodsPerWeek: 16,
    },
    {
      id: 'gv_ha',
      code: 'GV04',
      fullName: 'Phạm Thu Hà',
      department: 'Tổ Vật lý - CN',
      primarySubject: 'Vật lý',
      homeroomClass: '',
      targetPeriodsPerWeek: 16,
    },
    {
      id: 'gv_huy',
      code: 'GV05',
      fullName: 'Vũ Quang Huy',
      department: 'Tổ Hóa - Sinh',
      primarySubject: 'Hóa học',
      homeroomClass: '',
      targetPeriodsPerWeek: 15,
    },
  ];

  const classes: SchoolClass[] = [
    {
      id: 'cls_10a1',
      name: '10A1',
      gradeLevel: 10,
      academicYear: '2025-2026',
      homeroomTeacherId: 'gv_tuan',
      homeroomTeacherName: 'Nguyễn Minh Tuấn',
      studentCount: 6,
      room: 'P.201',
    },
    {
      id: 'cls_10a2',
      name: '10A2',
      gradeLevel: 10,
      academicYear: '2025-2026',
      homeroomTeacherId: 'gv_lananh',
      homeroomTeacherName: 'Trần Thị Lan Anh',
      studentCount: 6,
      room: 'P.202',
    },
    {
      id: 'cls_11b1',
      name: '11B1',
      gradeLevel: 11,
      academicYear: '2025-2026',
      homeroomTeacherId: 'gv_nam',
      homeroomTeacherName: 'Lê Hoàng Nam',
      studentCount: 6,
      room: 'P.301',
    },
  ];

  const subjects: Subject[] = [
    { id: 'sub_toan', code: 'TOAN', name: 'Toán học', department: 'Tổ Toán - Tin', totalPeriodsHK1: 54, totalPeriodsHK2: 51 },
    { id: 'sub_van', code: 'VAN', name: 'Ngữ văn', department: 'Tổ Ngữ văn', totalPeriodsHK1: 54, totalPeriodsHK2: 51 },
    { id: 'sub_anh', code: 'ANH', name: 'Tiếng Anh', department: 'Tổ Ngoại ngữ', totalPeriodsHK1: 54, totalPeriodsHK2: 51 },
    { id: 'sub_ly', code: 'LY', name: 'Vật lý', department: 'Tổ Vật lý - CN', totalPeriodsHK1: 36, totalPeriodsHK2: 34 },
    { id: 'sub_hoa', code: 'HOA', name: 'Hóa học', department: 'Tổ Hóa - Sinh', totalPeriodsHK1: 36, totalPeriodsHK2: 34 },
  ];

  const students: Student[] = [
    { id: 'hs_10a1_01', studentCode: 'HS10A101', fullName: 'Nguyễn Gia Bảo', classId: 'cls_10a1', className: '10A1', gender: 'Nam', conduct: 'Tốt', status: 'active' },
    { id: 'hs_10a1_02', studentCode: 'HS10A102', fullName: 'Trần Khánh Linh', classId: 'cls_10a1', className: '10A1', gender: 'Nữ', conduct: 'Tốt', status: 'active' },
    { id: 'hs_10a1_03', studentCode: 'HS10A103', fullName: 'Lê Đức Mạnh', classId: 'cls_10a1', className: '10A1', gender: 'Nam', conduct: 'Khá', status: 'active' },
    { id: 'hs_10a1_04', studentCode: 'HS10A104', fullName: 'Phạm Ngọc Diệp', classId: 'cls_10a1', className: '10A1', gender: 'Nữ', conduct: 'Tốt', status: 'active' },
    { id: 'hs_10a1_05', studentCode: 'HS10A105', fullName: 'Hoàng Minh Khôi', classId: 'cls_10a1', className: '10A1', gender: 'Nam', conduct: 'Tốt', status: 'active' },
    { id: 'hs_10a1_06', studentCode: 'HS10A106', fullName: 'Đặng Thảo Vy', classId: 'cls_10a1', className: '10A1', gender: 'Nữ', conduct: 'Khá', status: 'active' },

    { id: 'hs_10a2_01', studentCode: 'HS10A201', fullName: 'Bùi Anh Quân', classId: 'cls_10a2', className: '10A2', gender: 'Nam', conduct: 'Tốt', status: 'active' },
    { id: 'hs_10a2_02', studentCode: 'HS10A202', fullName: 'Võ Minh Thư', classId: 'cls_10a2', className: '10A2', gender: 'Nữ', conduct: 'Tốt', status: 'active' },
    { id: 'hs_10a2_03', studentCode: 'HS10A203', fullName: 'Đỗ Tiến Đạt', classId: 'cls_10a2', className: '10A2', gender: 'Nam', conduct: 'Đạt', status: 'active' },
    { id: 'hs_10a2_04', studentCode: 'HS10A204', fullName: 'Ngô Thanh Hà', classId: 'cls_10a2', className: '10A2', gender: 'Nữ', conduct: 'Tốt', status: 'active' },
    { id: 'hs_10a2_05', studentCode: 'HS10A205', fullName: 'Phan Quốc Việt', classId: 'cls_10a2', className: '10A2', gender: 'Nam', conduct: 'Khá', status: 'active' },
    { id: 'hs_10a2_06', studentCode: 'HS10A206', fullName: 'Lý Bảo Ngọc', classId: 'cls_10a2', className: '10A2', gender: 'Nữ', conduct: 'Tốt', status: 'active' },

    { id: 'hs_11b1_01', studentCode: 'HS11B101', fullName: 'Trịnh Quang Minh', classId: 'cls_11b1', className: '11B1', gender: 'Nam', conduct: 'Tốt', status: 'active' },
    { id: 'hs_11b1_02', studentCode: 'HS11B102', fullName: 'Đinh Phương Anh', classId: 'cls_11b1', className: '11B1', gender: 'Nữ', conduct: 'Tốt', status: 'active' },
    { id: 'hs_11b1_03', studentCode: 'HS11B103', fullName: 'Nguyễn Hải Đăng', classId: 'cls_11b1', className: '11B1', gender: 'Nam', conduct: 'Khá', status: 'active' },
    { id: 'hs_11b1_04', studentCode: 'HS11B104', fullName: 'Vũ Mai Chi', classId: 'cls_11b1', className: '11B1', gender: 'Nữ', conduct: 'Tốt', status: 'active' },
    { id: 'hs_11b1_05', studentCode: 'HS11B105', fullName: 'Dương Tuấn Kiệt', classId: 'cls_11b1', className: '11B1', gender: 'Nam', conduct: 'Khá', status: 'active' },
    { id: 'hs_11b1_06', studentCode: 'HS11B106', fullName: 'Mai Tuyết Nhi', classId: 'cls_11b1', className: '11B1', gender: 'Nữ', conduct: 'Tốt', status: 'active' },
  ];

  const timetableSlots: TimetableSlot[] = [
    // 10A1
    { id: 'tkb_10a1_t2_1', semester: 'HK1', dayOfWeek: 2, period: 1, classId: 'cls_10a1', className: '10A1', subjectId: 'sub_toan', subjectName: 'Toán học', teacherId: 'gv_tuan', teacherName: 'Nguyễn Minh Tuấn', room: 'P.201' },
    { id: 'tkb_10a1_t2_2', semester: 'HK1', dayOfWeek: 2, period: 2, classId: 'cls_10a1', className: '10A1', subjectId: 'sub_van', subjectName: 'Ngữ văn', teacherId: 'gv_lananh', teacherName: 'Trần Thị Lan Anh', room: 'P.201' },
    { id: 'tkb_10a1_t3_1', semester: 'HK1', dayOfWeek: 3, period: 1, classId: 'cls_10a1', className: '10A1', subjectId: 'sub_anh', subjectName: 'Tiếng Anh', teacherId: 'gv_nam', teacherName: 'Lê Hoàng Nam', room: 'P.201' },
    { id: 'tkb_10a1_t3_3', semester: 'HK1', dayOfWeek: 3, period: 3, classId: 'cls_10a1', className: '10A1', subjectId: 'sub_ly', subjectName: 'Vật lý', teacherId: 'gv_ha', teacherName: 'Phạm Thu Hà', room: 'Lab Lý' },
    { id: 'tkb_10a1_t4_2', semester: 'HK1', dayOfWeek: 4, period: 2, classId: 'cls_10a1', className: '10A1', subjectId: 'sub_toan', subjectName: 'Toán học', teacherId: 'gv_tuan', teacherName: 'Nguyễn Minh Tuấn', room: 'P.201' },
    { id: 'tkb_10a1_t5_1', semester: 'HK1', dayOfWeek: 5, period: 1, classId: 'cls_10a1', className: '10A1', subjectId: 'sub_hoa', subjectName: 'Hóa học', teacherId: 'gv_huy', teacherName: 'Vũ Quang Huy', room: 'Lab Hóa' },
    { id: 'tkb_10a1_t6_2', semester: 'HK1', dayOfWeek: 6, period: 2, classId: 'cls_10a1', className: '10A1', subjectId: 'sub_van', subjectName: 'Ngữ văn', teacherId: 'gv_lananh', teacherName: 'Trần Thị Lan Anh', room: 'P.201' },

    // 10A2
    { id: 'tkb_10a2_t2_3', semester: 'HK1', dayOfWeek: 2, period: 3, classId: 'cls_10a2', className: '10A2', subjectId: 'sub_van', subjectName: 'Ngữ văn', teacherId: 'gv_lananh', teacherName: 'Trần Thị Lan Anh', room: 'P.202' },
    { id: 'tkb_10a2_t3_2', semester: 'HK1', dayOfWeek: 3, period: 2, classId: 'cls_10a2', className: '10A2', subjectId: 'sub_toan', subjectName: 'Toán học', teacherId: 'gv_tuan', teacherName: 'Nguyễn Minh Tuấn', room: 'P.202' },
    { id: 'tkb_10a2_t4_1', semester: 'HK1', dayOfWeek: 4, period: 1, classId: 'cls_10a2', className: '10A2', subjectId: 'sub_ly', subjectName: 'Vật lý', teacherId: 'gv_ha', teacherName: 'Phạm Thu Hà', room: 'P.202' },
    { id: 'tkb_10a2_t5_2', semester: 'HK1', dayOfWeek: 5, period: 2, classId: 'cls_10a2', className: '10A2', subjectId: 'sub_anh', subjectName: 'Tiếng Anh', teacherId: 'gv_nam', teacherName: 'Lê Hoàng Nam', room: 'P.202' },
    { id: 'tkb_10a2_t6_1', semester: 'HK1', dayOfWeek: 6, period: 1, classId: 'cls_10a2', className: '10A2', subjectId: 'sub_hoa', subjectName: 'Hóa học', teacherId: 'gv_huy', teacherName: 'Vũ Quang Huy', room: 'Lab Hóa' },

    // 11B1
    { id: 'tkb_11b1_t2_4', semester: 'HK1', dayOfWeek: 2, period: 4, classId: 'cls_11b1', className: '11B1', subjectId: 'sub_anh', subjectName: 'Tiếng Anh', teacherId: 'gv_nam', teacherName: 'Lê Hoàng Nam', room: 'P.301' },
    { id: 'tkb_11b1_t3_4', semester: 'HK1', dayOfWeek: 3, period: 4, classId: 'cls_11b1', className: '11B1', subjectId: 'sub_hoa', subjectName: 'Hóa học', teacherId: 'gv_huy', teacherName: 'Vũ Quang Huy', room: 'P.301' },
    { id: 'tkb_11b1_t4_3', semester: 'HK1', dayOfWeek: 4, period: 3, classId: 'cls_11b1', className: '11B1', subjectId: 'sub_toan', subjectName: 'Toán học', teacherId: 'gv_tuan', teacherName: 'Nguyễn Minh Tuấn', room: 'P.301' },
    { id: 'tkb_11b1_t5_3', semester: 'HK1', dayOfWeek: 5, period: 3, classId: 'cls_11b1', className: '11B1', subjectId: 'sub_ly', subjectName: 'Vật lý', teacherId: 'gv_ha', teacherName: 'Phạm Thu Hà', room: 'Lab Lý' },
    { id: 'tkb_11b1_t6_3', semester: 'HK1', dayOfWeek: 6, period: 3, classId: 'cls_11b1', className: '11B1', subjectId: 'sub_van', subjectName: 'Ngữ văn', teacherId: 'gv_lananh', teacherName: 'Trần Thị Lan Anh', room: 'P.301' },
  ];

  const teachingPlans: TeachingPlan[] = [
    // Toán 10A1 - GV Tuấn (8/10 done -> on track)
    { id: 'plan_toan_10a1_01', teacherId: 'gv_tuan', teacherName: 'Nguyễn Minh Tuấn', classId: 'cls_10a1', className: '10A1', subjectId: 'sub_toan', subjectName: 'Toán học', semester: 'HK1', lessonNumber: 1, chapter: 'Chương I: Mệnh đề và Tập hợp', lessonTitle: 'Bài 1: Mệnh đề toán học', plannedWeek: 1, periodsCount: 2, status: 'completed', completedDate: '2025-09-08', logEntryId: 'log_01', notes: 'Học sinh nắm vững khái niệm mệnh đề kéo theo.' },
    { id: 'plan_toan_10a1_02', teacherId: 'gv_tuan', teacherName: 'Nguyễn Minh Tuấn', classId: 'cls_10a1', className: '10A1', subjectId: 'sub_toan', subjectName: 'Toán học', semester: 'HK1', lessonNumber: 2, chapter: 'Chương I: Mệnh đề và Tập hợp', lessonTitle: 'Bài 2: Tập hợp và các phép toán trên tập hợp', plannedWeek: 2, periodsCount: 2, status: 'completed', completedDate: '2025-09-15', logEntryId: 'log_02', notes: '' },
    { id: 'plan_toan_10a1_03', teacherId: 'gv_tuan', teacherName: 'Nguyễn Minh Tuấn', classId: 'cls_10a1', className: '10A1', subjectId: 'sub_toan', subjectName: 'Toán học', semester: 'HK1', lessonNumber: 3, chapter: 'Chương II: Bất phương trình bậc nhất hai ẩn', lessonTitle: 'Bài 3: Bất phương trình bậc nhất hai ẩn', plannedWeek: 4, periodsCount: 2, status: 'completed', completedDate: '2025-09-29', logEntryId: 'log_03', notes: '' },
    { id: 'plan_toan_10a1_04', teacherId: 'gv_tuan', teacherName: 'Nguyễn Minh Tuấn', classId: 'cls_10a1', className: '10A1', subjectId: 'sub_toan', subjectName: 'Toán học', semester: 'HK1', lessonNumber: 4, chapter: 'Chương III: Hệ thức lượng trong tam giác', lessonTitle: 'Bài 5: Giá trị lượng giác của một góc từ 0 đến 180 độ', plannedWeek: 7, periodsCount: 2, status: 'completed', completedDate: '2025-10-20', logEntryId: 'log_04', notes: 'Thực hành giải tam giác.' },
    { id: 'plan_toan_10a1_05', teacherId: 'gv_tuan', teacherName: 'Nguyễn Minh Tuấn', classId: 'cls_10a1', className: '10A1', subjectId: 'sub_toan', subjectName: 'Toán học', semester: 'HK1', lessonNumber: 5, chapter: 'Chương IV: Vectơ', lessonTitle: 'Bài 7: Các khái niệm mở đầu về vectơ', plannedWeek: 10, periodsCount: 2, status: 'in_progress', completedDate: '', logEntryId: '', notes: 'Đang giảng dạy tuần 10.' },
    { id: 'plan_toan_10a1_06', teacherId: 'gv_tuan', teacherName: 'Nguyễn Minh Tuấn', classId: 'cls_10a1', className: '10A1', subjectId: 'sub_toan', subjectName: 'Toán học', semester: 'HK1', lessonNumber: 6, chapter: 'Chương IV: Vectơ', lessonTitle: 'Bài 8: Tổng và hiệu của hai vectơ', plannedWeek: 11, periodsCount: 2, status: 'planned', completedDate: '', logEntryId: '', notes: '' },

    // Ngữ văn 10A2 - GV Lan Anh
    { id: 'plan_van_10a2_01', teacherId: 'gv_lananh', teacherName: 'Trần Thị Lan Anh', classId: 'cls_10a2', className: '10A2', subjectId: 'sub_van', subjectName: 'Ngữ văn', semester: 'HK1', lessonNumber: 1, chapter: 'Bài 1: Sức hấp dẫn của truyện kể', lessonTitle: 'Truyện về các vị thần sáng tạo thế giới (Thần trụ trời)', plannedWeek: 1, periodsCount: 2, status: 'completed', completedDate: '2025-09-09', logEntryId: 'log_05', notes: '' },
    { id: 'plan_van_10a2_02', teacherId: 'gv_lananh', teacherName: 'Trần Thị Lan Anh', classId: 'cls_10a2', className: '10A2', subjectId: 'sub_van', subjectName: 'Ngữ văn', semester: 'HK1', lessonNumber: 2, chapter: 'Bài 1: Sức hấp dẫn của truyện kể', lessonTitle: 'Tản Viên từ Phán sự lục (Nguyễn Dữ)', plannedWeek: 4, periodsCount: 2, status: 'completed', completedDate: '2025-10-01', logEntryId: 'log_06', notes: 'Thảo luận nhóm sôi nổi.' },
    { id: 'plan_van_10a2_03', teacherId: 'gv_lananh', teacherName: 'Trần Thị Lan Anh', classId: 'cls_10a2', className: '10A2', subjectId: 'sub_van', subjectName: 'Ngữ văn', semester: 'HK1', lessonNumber: 3, chapter: 'Bài 2: Vẻ đẹp của thơ ca', lessonTitle: 'Chùm thơ hai-cư Nhật Bản & Thu hứng (Đỗ Phủ)', plannedWeek: 8, periodsCount: 2, status: 'completed', completedDate: '2025-10-27', logEntryId: 'log_07', notes: '' },
    { id: 'plan_van_10a2_04', teacherId: 'gv_lananh', teacherName: 'Trần Thị Lan Anh', classId: 'cls_10a2', className: '10A2', subjectId: 'sub_van', subjectName: 'Ngữ văn', semester: 'HK1', lessonNumber: 4, chapter: 'Bài 3: Nghệ thuật thuyết phục trong văn nghị luận', lessonTitle: 'Hiền tài là nguyên khí của quốc gia (Thân Nhân Trung)', plannedWeek: 10, periodsCount: 2, status: 'planned', completedDate: '', logEntryId: '', notes: 'Chuẩn bị bài chiếu/biểu.' },

    // Tiếng Anh 11B1 - GV Nam
    { id: 'plan_anh_11b1_01', teacherId: 'gv_nam', teacherName: 'Lê Hoàng Nam', classId: 'cls_11b1', className: '11B1', subjectId: 'sub_anh', subjectName: 'Tiếng Anh', semester: 'HK1', lessonNumber: 1, chapter: 'Unit 1: A Long and Healthy Life', lessonTitle: 'Getting Started & Language: Past Simple vs Present Perfect', plannedWeek: 1, periodsCount: 2, status: 'completed', completedDate: '2025-09-10', logEntryId: 'log_08', notes: '' },
    { id: 'plan_anh_11b1_02', teacherId: 'gv_nam', teacherName: 'Lê Hoàng Nam', classId: 'cls_11b1', className: '11B1', subjectId: 'sub_anh', subjectName: 'Tiếng Anh', semester: 'HK1', lessonNumber: 2, chapter: 'Unit 2: The Generation Gap', lessonTitle: 'Reading & Speaking: Modal Verbs of Obligation', plannedWeek: 5, periodsCount: 2, status: 'completed', completedDate: '2025-10-08', logEntryId: 'log_09', notes: '' },
    { id: 'plan_anh_11b1_03', teacherId: 'gv_nam', teacherName: 'Lê Hoàng Nam', classId: 'cls_11b1', className: '11B1', subjectId: 'sub_anh', subjectName: 'Tiếng Anh', semester: 'HK1', lessonNumber: 3, chapter: 'Unit 3: Cities of the Future', lessonTitle: 'Listening & Writing: Smart Cities Essay', plannedWeek: 9, periodsCount: 2, status: 'planned', completedDate: '', logEntryId: '', notes: 'Chậm 1 tuần do nghỉ lễ.' },
    { id: 'plan_anh_11b1_04', teacherId: 'gv_nam', teacherName: 'Lê Hoàng Nam', classId: 'cls_11b1', className: '11B1', subjectId: 'sub_anh', subjectName: 'Tiếng Anh', semester: 'HK1', lessonNumber: 4, chapter: 'Unit 4: ASEAN and Viet Nam', lessonTitle: 'Project & Presentation: Cultural Exchange', plannedWeek: 12, periodsCount: 2, status: 'planned', completedDate: '', logEntryId: '', notes: '' },

    // Vật lý 10A1 - GV Hà
    { id: 'plan_ly_10a1_01', teacherId: 'gv_ha', teacherName: 'Phạm Thu Hà', classId: 'cls_10a1', className: '10A1', subjectId: 'sub_ly', subjectName: 'Vật lý', semester: 'HK1', lessonNumber: 1, chapter: 'Chương I: Mở đầu', lessonTitle: 'Bài 1: Làm quen với Vật lí & An toàn phòng thí nghiệm', plannedWeek: 1, periodsCount: 2, status: 'completed', completedDate: '2025-09-09', logEntryId: 'log_10', notes: '' },
    { id: 'plan_ly_10a1_02', teacherId: 'gv_ha', teacherName: 'Phạm Thu Hà', classId: 'cls_10a1', className: '10A1', subjectId: 'sub_ly', subjectName: 'Vật lý', semester: 'HK1', lessonNumber: 2, chapter: 'Chương II: Động học', lessonTitle: 'Bài 4: Độ dịch chuyển và quãng đường đi được', plannedWeek: 5, periodsCount: 2, status: 'completed', completedDate: '2025-10-07', logEntryId: 'log_11', notes: 'Thực hành đo tốc độ.' },
    { id: 'plan_ly_10a1_03', teacherId: 'gv_ha', teacherName: 'Phạm Thu Hà', classId: 'cls_10a1', className: '10A1', subjectId: 'sub_ly', subjectName: 'Vật lý', semester: 'HK1', lessonNumber: 3, chapter: 'Chương III: Động lực học', lessonTitle: 'Bài 14: Ba định luật Newton về chuyển động', plannedWeek: 9, periodsCount: 2, status: 'in_progress', completedDate: '', logEntryId: '', notes: 'Cần dạy bù tiết thí nghiệm.' },

    // Hóa học 11B1 - GV Huy
    { id: 'plan_hoa_11b1_01', teacherId: 'gv_huy', teacherName: 'Vũ Quang Huy', classId: 'cls_11b1', className: '11B1', subjectId: 'sub_hoa', subjectName: 'Hóa học', semester: 'HK1', lessonNumber: 1, chapter: 'Chương 1: Cân bằng hóa học', lessonTitle: 'Bài 1: Khái niệm về cân bằng hóa học', plannedWeek: 2, periodsCount: 2, status: 'completed', completedDate: '2025-09-16', logEntryId: 'log_12', notes: '' },
    { id: 'plan_hoa_11b1_02', teacherId: 'gv_huy', teacherName: 'Vũ Quang Huy', classId: 'cls_11b1', className: '11B1', subjectId: 'sub_hoa', subjectName: 'Hóa học', semester: 'HK1', lessonNumber: 2, chapter: 'Chương 2: Nitrogen - Sulfur', lessonTitle: 'Bài 4: Ammonia và một số hợp chất ammonium', plannedWeek: 7, periodsCount: 2, status: 'completed', completedDate: '2025-10-21', logEntryId: 'log_13', notes: '' },
    { id: 'plan_hoa_11b1_03', teacherId: 'gv_huy', teacherName: 'Vũ Quang Huy', classId: 'cls_11b1', className: '11B1', subjectId: 'sub_hoa', subjectName: 'Hóa học', semester: 'HK1', lessonNumber: 3, chapter: 'Chương 2: Nitrogen - Sulfur', lessonTitle: 'Bài 6: Sulfuric acid và muối sulfate', plannedWeek: 10, periodsCount: 2, status: 'planned', completedDate: '', logEntryId: '', notes: '' },
  ];

  const logbookEntries: LogbookEntry[] = [
    {
      id: 'log_01',
      semester: 'HK1',
      weekNumber: 1,
      date: '2025-09-08',
      dayOfWeek: 2,
      period: 1,
      timetableSlotId: 'tkb_10a1_t2_1',
      classId: 'cls_10a1',
      className: '10A1',
      subjectId: 'sub_toan',
      subjectName: 'Toán học',
      teacherId: 'gv_tuan',
      teacherName: 'Nguyễn Minh Tuấn',
      teachingPlanId: 'plan_toan_10a1_01',
      lessonNumber: 1,
      lessonTitle: 'Bài 1: Mệnh đề toán học',
      totalStudents: 6,
      absentCount: 0,
      absentSummary: 'Đủ sĩ số',
      lessonRating: 'Tốt',
      lessonScore: 9.5,
      comment: 'Lớp chú ý nghe giảng, tích cực phát biểu xây dựng bài.',
      homework: 'Làm bài tập 1.1 đến 1.4 SGK.',
    },
    {
      id: 'log_04',
      semester: 'HK1',
      weekNumber: 7,
      date: '2025-10-20',
      dayOfWeek: 2,
      period: 1,
      timetableSlotId: 'tkb_10a1_t2_1',
      classId: 'cls_10a1',
      className: '10A1',
      subjectId: 'sub_toan',
      subjectName: 'Toán học',
      teacherId: 'gv_tuan',
      teacherName: 'Nguyễn Minh Tuấn',
      teachingPlanId: 'plan_toan_10a1_04',
      lessonNumber: 4,
      lessonTitle: 'Bài 5: Giá trị lượng giác của một góc từ 0 đến 180 độ',
      totalStudents: 6,
      absentCount: 1,
      absentSummary: 'Lê Đức Mạnh (Có phép)',
      lessonRating: 'Tốt',
      lessonScore: 9.0,
      comment: 'Nề nếp ổn định, hoàn thành đúng tiến độ.',
      homework: 'Ôn tập công thức lượng giác cơ bản.',
    },
    {
      id: 'log_07',
      semester: 'HK1',
      weekNumber: 8,
      date: '2025-10-27',
      dayOfWeek: 2,
      period: 3,
      timetableSlotId: 'tkb_10a2_t2_3',
      classId: 'cls_10a2',
      className: '10A2',
      subjectId: 'sub_van',
      subjectName: 'Ngữ văn',
      teacherId: 'gv_lananh',
      teacherName: 'Trần Thị Lan Anh',
      teachingPlanId: 'plan_van_10a2_03',
      lessonNumber: 3,
      lessonTitle: 'Chùm thơ hai-cư Nhật Bản & Thu hứng (Đỗ Phủ)',
      totalStudents: 6,
      absentCount: 1,
      absentSummary: 'Đỗ Tiến Đạt (Không phép)',
      lessonRating: 'Khá',
      lessonScore: 8.5,
      comment: 'Cần nhắc nhở Đỗ Tiến Đạt đi học đầy đủ hơn.',
      homework: 'Viết đoạn văn cảm nhận 150 chữ về bài Thu hứng.',
    },
    {
      id: 'log_09',
      semester: 'HK1',
      weekNumber: 6,
      date: '2025-10-08',
      dayOfWeek: 4,
      period: 4,
      timetableSlotId: 'tkb_11b1_t2_4',
      classId: 'cls_11b1',
      className: '11B1',
      subjectId: 'sub_anh',
      subjectName: 'Tiếng Anh',
      teacherId: 'gv_nam',
      teacherName: 'Lê Hoàng Nam',
      teachingPlanId: 'plan_anh_11b1_02',
      lessonNumber: 2,
      lessonTitle: 'Reading & Speaking: Modal Verbs of Obligation',
      totalStudents: 6,
      absentCount: 1,
      absentSummary: 'Dương Tuấn Kiệt (Đi muộn)',
      lessonRating: 'Tốt',
      lessonScore: 9.0,
      comment: 'Học sinh thực hành hội thoại theo cặp tốt.',
      homework: 'Hoàn thành Workbook Unit 2.',
    },
    {
      id: 'log_11',
      semester: 'HK1',
      weekNumber: 5,
      date: '2025-10-07',
      dayOfWeek: 3,
      period: 3,
      timetableSlotId: 'tkb_10a1_t3_3',
      classId: 'cls_10a1',
      className: '10A1',
      subjectId: 'sub_ly',
      subjectName: 'Vật lý',
      teacherId: 'gv_ha',
      teacherName: 'Phạm Thu Hà',
      teachingPlanId: 'plan_ly_10a1_02',
      lessonNumber: 2,
      lessonTitle: 'Bài 4: Độ dịch chuyển và quãng đường đi được',
      totalStudents: 6,
      absentCount: 1,
      absentSummary: 'Đặng Thảo Vy (Có phép)',
      lessonRating: 'Tốt',
      lessonScore: 9.5,
      comment: 'Thí nghiệm thực hành đạt kết quả chính xác.',
      homework: 'Trả lời câu hỏi cuối bài 4.',
    },
    {
      id: 'log_13',
      semester: 'HK1',
      weekNumber: 7,
      date: '2025-10-21',
      dayOfWeek: 3,
      period: 4,
      timetableSlotId: 'tkb_11b1_t3_4',
      classId: 'cls_11b1',
      className: '11B1',
      subjectId: 'sub_hoa',
      subjectName: 'Hóa học',
      teacherId: 'gv_huy',
      teacherName: 'Vũ Quang Huy',
      teachingPlanId: 'plan_hoa_11b1_02',
      lessonNumber: 2,
      lessonTitle: 'Bài 4: Ammonia và một số hợp chất ammonium',
      totalStudents: 6,
      absentCount: 0,
      absentSummary: 'Đủ sĩ số',
      lessonRating: 'Tốt',
      lessonScore: 9.0,
      comment: 'Lớp nghiêm túc, nắm được tính chất hóa học của NH3.',
      homework: 'Chuẩn bị bài thực hành chuẩn độ.',
    },
  ];

  const attendanceRecords: AttendanceRecord[] = [
    {
      id: 'att_log04_manh',
      logEntryId: 'log_04',
      semester: 'HK1',
      weekNumber: 7,
      date: '2025-10-20',
      period: 1,
      classId: 'cls_10a1',
      className: '10A1',
      subjectId: 'sub_toan',
      subjectName: 'Toán học',
      teacherId: 'gv_tuan',
      studentId: 'hs_10a1_03',
      studentCode: 'HS10A103',
      studentName: 'Lê Đức Mạnh',
      status: 'excused',
      note: 'Nghỉ ốm có giấy xin phép phụ huynh',
    },
    {
      id: 'att_log07_dat',
      logEntryId: 'log_07',
      semester: 'HK1',
      weekNumber: 8,
      date: '2025-10-27',
      period: 3,
      classId: 'cls_10a2',
      className: '10A2',
      subjectId: 'sub_van',
      subjectName: 'Ngữ văn',
      teacherId: 'gv_lananh',
      studentId: 'hs_10a2_03',
      studentCode: 'HS10A203',
      studentName: 'Đỗ Tiến Đạt',
      status: 'unexcused',
      note: 'Vắng không lý do',
    },
    {
      id: 'att_log09_kiet',
      logEntryId: 'log_09',
      semester: 'HK1',
      weekNumber: 6,
      date: '2025-10-08',
      period: 4,
      classId: 'cls_11b1',
      className: '11B1',
      subjectId: 'sub_anh',
      subjectName: 'Tiếng Anh',
      teacherId: 'gv_nam',
      studentId: 'hs_11b1_05',
      studentCode: 'HS11B105',
      studentName: 'Dương Tuấn Kiệt',
      status: 'late',
      note: 'Đi muộn 10 phút',
    },
    {
      id: 'att_log11_vy',
      logEntryId: 'log_11',
      semester: 'HK1',
      weekNumber: 5,
      date: '2025-10-07',
      period: 3,
      classId: 'cls_10a1',
      className: '10A1',
      subjectId: 'sub_ly',
      subjectName: 'Vật lý',
      teacherId: 'gv_ha',
      studentId: 'hs_10a1_06',
      studentCode: 'HS10A106',
      studentName: 'Đặng Thảo Vy',
      status: 'excused',
      note: 'Tham gia đội tuyển học sinh giỏi',
    },
  ];

  // Generate realistic periodic grades for all 18 students across the 5 subjects in HK1
  const subjectTeacherMap: Record<string, string> = {
    sub_toan: 'gv_tuan',
    sub_van: 'gv_lananh',
    sub_anh: 'gv_nam',
    sub_ly: 'gv_ha',
    sub_hoa: 'gv_huy',
  };

  const scoreProfiles: Array<[number, number, number, number, number]> = [
    [9.0, 8.5, 9.0, 8.8, 9.2],
    [8.5, 9.0, 8.5, 8.5, 8.8],
    [7.0, 7.5, 7.0, 6.8, 7.2],
    [8.0, 8.5, 8.0, 8.2, 8.5],
    [7.5, 8.0, 8.0, 7.5, 7.8],
    [6.5, 7.0, 6.5, 6.2, 6.8],
  ];

  const periodicGrades: PeriodicGrade[] = [];
  students.forEach((student, sIdx) => {
    const baseProfile = scoreProfiles[sIdx % scoreProfiles.length];
    subjects.forEach((subject, subIdx) => {
      const offset = ((sIdx + subIdx) % 3 - 1) * 0.3;
      const clamp = (n: number) => Math.max(4.0, Math.min(10.0, Math.round((n + offset) * 10) / 10));
      const tx1 = clamp(baseProfile[0]);
      const tx2 = clamp(baseProfile[1]);
      const tx3 = clamp(baseProfile[2]);
      const gk = clamp(baseProfile[3]);
      const ck = clamp(baseProfile[4]);
      const { avgScore, rankLabel } = computeSubjectAverage(tx1, tx2, tx3, gk, ck);

      periodicGrades.push({
        id: `grade_HK1_${student.id}_${subject.id}`,
        semester: 'HK1',
        academicYear: '2025-2026',
        studentId: student.id,
        studentCode: student.studentCode,
        studentName: student.fullName,
        classId: student.classId,
        className: student.className,
        subjectId: subject.id,
        subjectName: subject.name,
        teacherId: subjectTeacherMap[subject.id],
        tx1,
        tx2,
        tx3,
        gk,
        ck,
        avgScore,
        rankLabel,
        teacherNote: avgScore >= 8.0 ? 'Tiếp thu tốt, tích cực' : avgScore >= 6.5 ? 'Đạt chuẩn kiến thức' : 'Cần ôn tập thêm',
      });
    });
  });

  return {
    schoolMeta,
    departments,
    teachers,
    classes,
    subjects,
    students,
    teachingPlans,
    timetableSlots,
    logbookEntries,
    attendanceRecords,
    periodicGrades,
  };
}
