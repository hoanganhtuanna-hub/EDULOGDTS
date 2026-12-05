import fs from 'node:fs';
import path from 'node:path';
import { initializeApp } from 'firebase/app';
import {
  collection,
  doc,
  getCountFromServer,
  getDocs,
  getFirestore,
  limit,
  query,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import { buildSeedBundle } from '../src/data/seedDataset';

const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
if (!fs.existsSync(configPath)) {
  console.error('❌ Không tìm thấy firebase-applet-config.json. Vui lòng thiết lập Firebase trước.');
  process.exit(1);
}

const firebaseConfig = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
const app = initializeApp(firebaseConfig);
const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

const COLLECTIONS = [
  'schoolMeta',
  'departments',
  'teachers',
  'classes',
  'subjects',
  'students',
  'teachingPlans',
  'timetableSlots',
  'logbookEntries',
  'attendanceRecords',
  'periodicGrades',
] as const;

async function printStatus() {
  console.log(`\n📊 Trạng thái Cloud Firestore (${firebaseConfig.projectId} / ${firebaseConfig.firestoreDatabaseId}):`);
  console.log('------------------------------------------------------------');
  for (const colName of COLLECTIONS) {
    const agg = await getCountFromServer(collection(db, colName));
    console.log(`  • ${colName.padEnd(20, ' ')}: ${agg.data().count} documents`);
  }
  console.log('------------------------------------------------------------\n');
}

async function clearAll() {
  console.log('🧹 Đang xóa toàn bộ dữ liệu cũ trên Firestore...');
  let totalDeleted = 0;
  for (const colName of COLLECTIONS) {
    const snap = await getDocs(query(collection(db, colName), limit(500)));
    if (snap.empty) continue;
    for (let i = 0; i < snap.docs.length; i += 400) {
      const chunk = snap.docs.slice(i, i + 400);
      const batch = writeBatch(db);
      chunk.forEach((d) => batch.delete(d.ref));
      await batch.commit();
      totalDeleted += chunk.length;
    }
  }
  console.log(`✅ Đã xóa ${totalDeleted} documents.`);
}

async function seedAll(forceReset = false) {
  if (forceReset) {
    await clearAll();
  }
  const bundle = buildSeedBundle();
  const operations: Array<{ col: string; id: string; data: Record<string, unknown> }> = [
    {
      col: 'schoolMeta',
      id: 'config',
      data: {
        schoolName: bundle.schoolMeta.schoolName,
        academicYear: bundle.schoolMeta.academicYear,
        currentSemester: bundle.schoolMeta.currentSemester,
        currentWeek: bundle.schoolMeta.currentWeek,
        seeded: true,
        logoDataUrl: bundle.schoolMeta.logoDataUrl ?? '',
      },
    },
  ];

  bundle.departments.forEach(({ id, ...rest }) => operations.push({ col: 'departments', id, data: rest }));
  bundle.teachers.forEach(({ id, ...rest }) => operations.push({ col: 'teachers', id, data: rest }));
  bundle.classes.forEach(({ id, ...rest }) => operations.push({ col: 'classes', id, data: rest }));
  bundle.subjects.forEach(({ id, ...rest }) => operations.push({ col: 'subjects', id, data: rest }));
  bundle.students.forEach(({ id, ...rest }) => operations.push({ col: 'students', id, data: rest }));
  bundle.teachingPlans.forEach(({ id, ...rest }) => operations.push({ col: 'teachingPlans', id, data: rest }));
  bundle.timetableSlots.forEach(({ id, ...rest }) => operations.push({ col: 'timetableSlots', id, data: rest }));
  bundle.logbookEntries.forEach(({ id, ...rest }) => operations.push({ col: 'logbookEntries', id, data: rest }));
  bundle.attendanceRecords.forEach(({ id, ...rest }) => operations.push({ col: 'attendanceRecords', id, data: rest }));
  bundle.periodicGrades.forEach(({ id, ...rest }) => operations.push({ col: 'periodicGrades', id, data: rest }));

  console.log(`🌱 Đang nạp ${operations.length} bản ghi chuẩn vào Firestore...`);
  for (let i = 0; i < operations.length; i += 400) {
    const chunk = operations.slice(i, i + 400);
    const batch = writeBatch(db);
    for (const op of chunk) {
      batch.set(doc(db, op.col, op.id), {
        ...op.data,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  }
  console.log('✅ Khởi tạo dữ liệu thành công!');
  await printStatus();
}

async function exportJsonSnapshot() {
  const snapshot: Record<string, unknown[]> = {};
  for (const colName of COLLECTIONS) {
    const snap = await getDocs(query(collection(db, colName), limit(500)));
    snapshot[colName] = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  }
  const outDir = path.resolve(process.cwd(), 'backups');
  if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });
  const filename = `firestore-backup-${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
  const outPath = path.join(outDir, filename);
  fs.writeFileSync(outPath, JSON.stringify(snapshot, null, 2), 'utf-8');
  console.log(`💾 Đã xuất bản sao lưu JSON tại: ${outPath}`);
}

const command = process.argv[2] ?? 'status';

(async () => {
  try {
    if (command === 'status') {
      await printStatus();
    } else if (command === 'seed') {
      await seedAll(false);
    } else if (command === 'reset') {
      await seedAll(true);
    } else if (command === 'export') {
      await exportJsonSnapshot();
    } else {
      console.log('Cách dùng: tsx scripts/manage-db.ts [status | seed | reset | export]');
    }
    process.exit(0);
  } catch (err) {
    console.error('❌ Lỗi khi thao tác với Firestore:', err);
    process.exit(1);
  }
})();
