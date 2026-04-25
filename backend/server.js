const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const express = require('express');
const cors = require('cors');
const XLSX = require('xlsx');
const nodemailer = require('nodemailer');
const mongoose = require("mongoose");

mongoose.connect(process.env.MONGO_URI)
  .then(() => console.log("MongoDB Connected"))
  .catch(err => console.log("DB Error:", err));

// ✅ FIXED HERE
const { router: authRouter, seedDefaultUsers, authMiddleware } = require('./auth-routes');

const app = express();
const PORT = process.env.PORT || 5000;
const OWNER_EXPORT_KEY = process.env.OWNER_EXPORT_KEY || 'LP-Owner-2026-Secure';
const DATA_DIR = path.join(__dirname, 'data');
const LEADS_FILE = path.join(DATA_DIR, 'leads.json');
const EXCEL_FILE = path.join(DATA_DIR, 'leads.xlsx');
const BATCHES_FILE = path.join(DATA_DIR, 'batches.json');
const ANALYTICS_FILE = path.join(DATA_DIR, 'analytics-events.json');
const ANNOUNCEMENTS_FILE = path.join(DATA_DIR, 'announcements.json');
const STUDENTS_FILE = path.join(DATA_DIR, 'students.json');
const TEACHERS_FILE = path.join(DATA_DIR, 'teachers.json');
const SCHEDULES_FILE = path.join(DATA_DIR, 'schedules.json');
const TESTS_FILE = path.join(DATA_DIR, 'tests.json');
const MEETINGS_FILE = path.join(DATA_DIR, 'meetings.json');
const MESSAGES_FILE = path.join(DATA_DIR, 'messages.json');
const ATTENDANCE_FILE = path.join(DATA_DIR, 'attendance.json');
const DEMOS_FILE = path.join(DATA_DIR, 'demos.json');
const FEE_HISTORY_FILE = path.join(DATA_DIR, 'fee-history.json');
const HOMEWORK_FILE = path.join(DATA_DIR, 'homework.json');
const OTP_TTL_MS = 5 * 60 * 1000;

const otpStore = new Map();
const verifiedOtpTokens = new Map();

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
if (!fs.existsSync(LEADS_FILE)) fs.writeFileSync(LEADS_FILE, '[]', 'utf8');
if (!fs.existsSync(BATCHES_FILE)) fs.writeFileSync(BATCHES_FILE, JSON.stringify([
  { id: 'batch_1', program: 'Up to Class 5th', type: 'upcoming', starts: '2026-03-20', mode: 'Offline', seats: 20 },
  { id: 'batch_2', program: 'Classes 6th - 10th', type: 'upcoming', starts: '2026-03-24', mode: 'Hybrid', seats: 24 },
  { id: 'batch_3', program: 'Commerce', type: 'ongoing', starts: '2026-02-01', mode: 'Offline', seats: 30 }
], null, 2), 'utf8');
if (!fs.existsSync(ANALYTICS_FILE)) fs.writeFileSync(ANALYTICS_FILE, '[]', 'utf8');
if (!fs.existsSync(ANNOUNCEMENTS_FILE)) fs.writeFileSync(ANNOUNCEMENTS_FILE, JSON.stringify([
  { id: 'ann_1', title: 'Weekly Test on Saturday', message: 'Class 8-10 weekly test this Saturday at 4 PM.', date: '2026-02-25' },
  { id: 'ann_2', title: 'Parent Counseling Window', message: 'Parent counseling sessions open next week.', date: '2026-02-28' }
], null, 2), 'utf8');
if (!fs.existsSync(STUDENTS_FILE)) fs.writeFileSync(STUDENTS_FILE, JSON.stringify([
  { id: 'stu_1', name: 'Bhavye', class: '10', guardian: 'Mr. Chopra', attendance: 92, feeStatus: 'Paid', status: 'Active', assignmentsPending: 2, center: 'Rudrapur', monthlyFee: 2200, lastPaymentDate: '2026-04-01', batch: 'Class 10 Science Evening' },
  { id: 'stu_2', name: 'Akshaj', class: '8', guardian: 'Mrs. Akshaj Parent', attendance: 88, feeStatus: 'Partial', status: 'Active', assignmentsPending: 3, center: 'Delhi', monthlyFee: 2000, lastPaymentDate: '2026-03-22', batch: 'Class 8 Maths Evening' },
  { id: 'stu_3', name: 'Anushka', class: '9', guardian: 'Mr. Anushka Parent', attendance: 95, feeStatus: 'Paid', status: 'Active', assignmentsPending: 1, center: 'Delhi', monthlyFee: 2100, lastPaymentDate: '2026-04-02', batch: 'Class 9 Science Evening' },
  { id: 'stu_4', name: 'Balram Singh', class: '7', guardian: 'Mr. Singh', attendance: 81, feeStatus: 'Due', status: 'Pending Docs', assignmentsPending: 4, center: 'Rudrapur', monthlyFee: 1800, lastPaymentDate: '2026-02-28', batch: 'Class 7 Maths Morning' },
  { id: 'stu_5', name: 'Navneet', class: '6', guardian: 'Mrs. Kaur', attendance: 90, feeStatus: 'Paid', status: 'Active', assignmentsPending: 2, center: 'Rudrapur', monthlyFee: 1800, lastPaymentDate: '2026-04-03', batch: 'Class 6 Science Evening' }
], null, 2), 'utf8');
if (!fs.existsSync(TEACHERS_FILE)) fs.writeFileSync(TEACHERS_FILE, JSON.stringify([
  { id: 'tea_1', name: 'Shivali Khanna', subject: 'Mathematics and Science', classes: 8, status: 'Active', center: 'Rudrapur' },
  { id: 'tea_2', name: 'Priya Chopra', subject: 'Primary and Student Success', classes: 6, status: 'Active', center: 'Delhi' }
], null, 2), 'utf8');
if (!fs.existsSync(SCHEDULES_FILE)) fs.writeFileSync(SCHEDULES_FILE, JSON.stringify([
  { id: 'sch_1', role: 'teacher', ownerId: 'tea_1', day: 'Monday', time: '4:00 PM - 5:30 PM', batch: 'Class 8 Maths', mode: 'Offline' },
  { id: 'sch_2', role: 'teacher', ownerId: 'tea_1', day: 'Monday', time: '6:00 PM - 7:30 PM', batch: 'Class 10 Science', mode: 'Online' },
  { id: 'sch_3', role: 'teacher', ownerId: 'tea_2', day: 'Tuesday', time: '3:30 PM - 5:00 PM', batch: 'Primary All Subjects', mode: 'Offline' },
  { id: 'sch_4', role: 'student', ownerId: 'stu_1', day: 'Monday', time: '6:00 PM - 7:30 PM', batch: 'Class 10 Science', mode: 'Online' },
  { id: 'sch_5', role: 'student', ownerId: 'stu_2', day: 'Monday', time: '4:00 PM - 5:30 PM', batch: 'Class 8 Maths', mode: 'Offline' },
  { id: 'sch_6', role: 'student', ownerId: 'stu_3', day: 'Wednesday', time: '5:30 PM - 7:00 PM', batch: 'Class 9 Science', mode: 'Offline' }
], null, 2), 'utf8');
if (!fs.existsSync(TESTS_FILE)) fs.writeFileSync(TESTS_FILE, JSON.stringify([
  { id: 'test_1', studentId: 'stu_1', subject: 'Science', score: 86, maxMarks: 100, exam: 'Weekly Test' },
  { id: 'test_2', studentId: 'stu_1', subject: 'Mathematics', score: 91, maxMarks: 100, exam: 'Chapter Test' },
  { id: 'test_3', studentId: 'stu_2', subject: 'Mathematics', score: 78, maxMarks: 100, exam: 'Weekly Test' },
  { id: 'test_4', studentId: 'stu_3', subject: 'Science', score: 89, maxMarks: 100, exam: 'Revision Test' },
  { id: 'test_5', studentId: 'stu_4', subject: 'Mathematics', score: 67, maxMarks: 100, exam: 'Weekly Test' },
  { id: 'test_6', studentId: 'stu_5', subject: 'Science', score: 84, maxMarks: 100, exam: 'Weekly Test' }
], null, 2), 'utf8');
if (!fs.existsSync(MEETINGS_FILE)) fs.writeFileSync(MEETINGS_FILE, JSON.stringify([
  { id: 'meet_1', parentId: 'parent_1', childId: 'stu_4', date: '2026-04-12', mode: 'Phone Call', note: 'Discuss attendance improvement', status: 'Booked' }
], null, 2), 'utf8');
if (!fs.existsSync(MESSAGES_FILE)) fs.writeFileSync(MESSAGES_FILE, JSON.stringify([
  { id: 'msg_1', role: 'teacher', ownerId: 'tea_1', title: 'Complete science revision sheet', body: 'Share revision worksheet with Class 10 batch tonight.' },
  { id: 'msg_2', role: 'student', ownerId: 'stu_1', title: 'Bring practical notebook', body: 'Please bring your practical notebook for the next science session.' },
  { id: 'msg_3', role: 'parent', ownerId: 'parent_1', title: 'Fee reminder', body: 'Please review this month fee status for one child.' }
], null, 2), 'utf8');
if (!fs.existsSync(ATTENDANCE_FILE)) fs.writeFileSync(ATTENDANCE_FILE, JSON.stringify([
  { id: 'att_1', date: '2026-04-08', studentId: 'stu_1', studentName: 'Bhavye', class: '10', center: 'Rudrapur', present: true },
  { id: 'att_2', date: '2026-04-08', studentId: 'stu_2', studentName: 'Akshaj', class: '8', center: 'Delhi', present: true },
  { id: 'att_3', date: '2026-04-08', studentId: 'stu_3', studentName: 'Anushka', class: '9', center: 'Delhi', present: true },
  { id: 'att_4', date: '2026-04-08', studentId: 'stu_4', studentName: 'Balram Singh', class: '7', center: 'Rudrapur', present: false }
], null, 2), 'utf8');
if (!fs.existsSync(DEMOS_FILE)) fs.writeFileSync(DEMOS_FILE, JSON.stringify([
  { id: 'demo_1', studentName: 'Riya Sharma', classInterest: 'Class 6 to 10 - Mathematics and Science', phone: '+91 9000000001', center: 'Delhi', date: '2026-04-10', mode: 'Offline', status: 'scheduled', note: 'Requested via call' },
  { id: 'demo_2', studentName: 'Aarav Joshi', classInterest: 'Up to Class 5 - All Subjects', phone: '+91 9000000002', center: 'Rudrapur', date: '2026-04-11', mode: 'Online', status: 'follow-up', note: 'Needs parent confirmation' }
], null, 2), 'utf8');
if (!fs.existsSync(FEE_HISTORY_FILE)) fs.writeFileSync(FEE_HISTORY_FILE, JSON.stringify([
  { id: 'fee_1', studentId: 'stu_1', studentName: 'Bhavye', amount: 2200, date: '2026-04-01', mode: 'Cash', center: 'Rudrapur', note: 'April fee' },
  { id: 'fee_2', studentId: 'stu_3', studentName: 'Anushka', amount: 2100, date: '2026-04-02', mode: 'UPI', center: 'Delhi', note: 'April fee' },
  { id: 'fee_3', studentId: 'stu_5', studentName: 'Navneet', amount: 1800, date: '2026-04-03', mode: 'Cash', center: 'Rudrapur', note: 'April fee' }
], null, 2), 'utf8');
if (!fs.existsSync(HOMEWORK_FILE)) fs.writeFileSync(HOMEWORK_FILE, JSON.stringify([
  { id: 'hw_1', class: '10', studentId: 'stu_1', subject: 'Science', title: 'Revise Chapter 3', dueDate: '2026-04-11', status: 'pending', note: 'Complete notebook questions 1-10' },
  { id: 'hw_2', class: '8', studentId: 'stu_2', subject: 'Mathematics', title: 'Practice algebra worksheet', dueDate: '2026-04-10', status: 'pending', note: 'Solve worksheet A fully' },
  { id: 'hw_3', class: '9', studentId: 'stu_3', subject: 'Science', title: 'Prepare for test', dueDate: '2026-04-12', status: 'pending', note: 'Read notes and practice diagrams' }
], null, 2), 'utf8');

const hasSmtpConfig = Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
const mailer = hasSmtpConfig
  ? nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: String(process.env.SMTP_SECURE || 'false') === 'true',
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
  })
  : null;

function isOwnerRequest(req) {
  const key = req.headers['x-owner-key'] || req.query.key;
  return key === OWNER_EXPORT_KEY;
}

function readJson(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); }
  catch { return fallback; }
}

function writeJson(file, data) {
  fs.writeFileSync(file, JSON.stringify(data, null, 2), 'utf8');
}

function getLeads() { return readJson(LEADS_FILE, []); }

function saveLeads(leads) {
  writeJson(LEADS_FILE, leads);
  const flatRows = leads.map((entry) => ({
    id: entry.id,
    createdAt: entry.createdAt,
    status: entry.status || 'new',
    source: entry.source,
    action: entry.action,
    name: entry.details?.name || entry.details?.student_name || '',
    phone: entry.details?.phone || '',
    email: entry.details?.email || '',
    class: entry.details?.class || entry.details?.interest || '',
    notes: entry.details?.notes || entry.details?.message || '',
    details: JSON.stringify(entry.details || {})
  }));
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(flatRows);
  XLSX.utils.book_append_sheet(wb, ws, 'Leads');
  XLSX.writeFile(wb, EXCEL_FILE);
}

function getBatches() { return readJson(BATCHES_FILE, []); }
function saveBatches(batches) { writeJson(BATCHES_FILE, batches); }
function getAnalytics() { return readJson(ANALYTICS_FILE, []); }
function saveAnalytics(events) { writeJson(ANALYTICS_FILE, events); }
function getAnnouncements() { return readJson(ANNOUNCEMENTS_FILE, []); }
function saveAnnouncements(items) { writeJson(ANNOUNCEMENTS_FILE, items); }
function getStudents() { return readJson(STUDENTS_FILE, []); }
function saveStudents(students) { writeJson(STUDENTS_FILE, students); }
function getTeachers() { return readJson(TEACHERS_FILE, []); }
function saveTeachers(teachers) { writeJson(TEACHERS_FILE, teachers); }
function getSchedules() { return readJson(SCHEDULES_FILE, []); }
function getTests() { return readJson(TESTS_FILE, []); }
function getMeetings() { return readJson(MEETINGS_FILE, []); }
function saveMeetings(meetings) { writeJson(MEETINGS_FILE, meetings); }
function getMessages() { return readJson(MESSAGES_FILE, []); }
function getAttendance() { return readJson(ATTENDANCE_FILE, []); }
function saveAttendance(items) { writeJson(ATTENDANCE_FILE, items); }
function getDemos() { return readJson(DEMOS_FILE, []); }
function saveDemos(items) { writeJson(DEMOS_FILE, items); }
function getFeeHistory() { return readJson(FEE_HISTORY_FILE, []); }
function saveFeeHistory(items) { writeJson(FEE_HISTORY_FILE, items); }
function getHomework() { return readJson(HOMEWORK_FILE, []); }
function saveHomework(items) { writeJson(HOMEWORK_FILE, items); }

function normalizeLead(lead) {
  return {
    status: 'new',
    pipelineStage: 'new inquiry',
    assignedCenter: String(lead.details?.center || '').trim() || 'Unassigned',
    followUpDate: '',
    note: '',
    ...lead
  };
}

function getNormalizedLeads() {
  return getLeads().map(normalizeLead);
}

function saveNormalizedLeads(leads) {
  saveLeads(leads.map((lead) => ({
    ...lead,
    status: lead.status || 'new',
    pipelineStage: lead.pipelineStage || 'new inquiry',
    assignedCenter: lead.assignedCenter || 'Unassigned',
    followUpDate: lead.followUpDate || '',
    note: lead.note || ''
  })));
}

function makeOtpCode() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

function makeId(prefix) {
  return `${prefix}_${crypto.randomBytes(8).toString('hex')}`;
}

function getOtpKey({ email = '', phone = '' }) {
  return `${String(email).trim().toLowerCase()}|${String(phone).trim()}`;
}

async function deliverOtp({ email = '', phone = '', otp = '', source = 'form' }) {
  if (mailer && email) {
    await mailer.sendMail({
      from: process.env.SMTP_FROM || process.env.SMTP_USER,
      to: email,
      subject: 'Learners\' Point OTP Verification',
      text: `Your Learners' Point OTP is ${otp}. It is valid for 5 minutes. Source: ${source}`
    });
  }
  return true;
}

const corsOptions = {
  origin: process.env.CORS_ORIGIN || '*',
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Owner-Key']
};

app.use(cors(corsOptions));
app.use(express.json());
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
app.use('/api/auth', authRouter);

app.post('/api/otp/request', async (req, res) => {
  const { email = '', phone = '', source = 'form' } = req.body || {};
  if (!email && !phone) {
    return res.status(400).json({ error: 'Email or phone is required' });
  }

  const otp = makeOtpCode();
  const key = getOtpKey({ email, phone });
  otpStore.set(key, {
    otp,
    email: String(email).trim(),
    phone: String(phone).trim(),
    source,
    expiresAt: Date.now() + OTP_TTL_MS
  });

  try {
    await deliverOtp({ email, phone, otp, source });
    const payload = { ok: true, message: 'OTP sent successfully' };
    if (!mailer) payload.devOtp = otp;
    return res.json(payload);
  } catch (err) {
    otpStore.delete(key);
    return res.status(500).json({ error: err.message || 'Unable to send OTP' });
  }
});

app.post('/api/otp/verify', (req, res) => {
  const { email = '', phone = '', otp = '' } = req.body || {};
  const key = getOtpKey({ email, phone });
  const entry = otpStore.get(key);
  if (!entry) return res.status(400).json({ error: 'OTP not requested or expired' });
  if (Date.now() > entry.expiresAt) {
    otpStore.delete(key);
    return res.status(400).json({ error: 'OTP expired' });
  }
  if (String(entry.otp) !== String(otp).trim()) {
    return res.status(400).json({ error: 'Invalid OTP' });
  }

  otpStore.delete(key);
  const otpVerificationToken = makeId('otp_verified');
  verifiedOtpTokens.set(otpVerificationToken, {
    email: entry.email,
    phone: entry.phone,
    verifiedAt: Date.now(),
    expiresAt: Date.now() + OTP_TTL_MS
  });

  return res.json({ ok: true, otpVerificationToken });
});

app.post('/api/leads', (req, res) => {
  const { source = 'general_form', action = 'general_form', details = {}, otpVerificationToken = '' } = req.body || {};
  const verified = verifiedOtpTokens.get(String(otpVerificationToken).trim());
  if (!verified || Date.now() > verified.expiresAt) {
    return res.status(400).json({ error: 'OTP verification required' });
  }

  verifiedOtpTokens.delete(String(otpVerificationToken).trim());
  const leads = getNormalizedLeads();
  const newLead = {
    id: makeId('lead'),
    createdAt: new Date().toISOString(),
    status: 'new',
    pipelineStage: String(action).includes('demo') ? 'demo requested' : 'new inquiry',
    assignedCenter: String(details.center || '').trim() || 'Unassigned',
    followUpDate: '',
    note: '',
    source,
    action,
    details
  };
  leads.unshift(newLead);
  saveNormalizedLeads(leads);
  return res.json({ ok: true, lead: newLead });
});

app.post('/api/analytics/event', (req, res) => {
  const events = getAnalytics();
  events.unshift({
    id: makeId('evt'),
    createdAt: new Date().toISOString(),
    event: req.body?.event || 'unknown',
    page: req.body?.page || '',
    metadata: req.body?.metadata || {}
  });
  saveAnalytics(events.slice(0, 5000));
  return res.json({ ok: true });
});

app.post('/api/payments/create-order', (req, res) => {
  const amount = Number(req.body?.amount || 0);
  const currency = req.body?.currency || 'INR';
  if (!amount || amount < 1) {
    return res.status(400).json({ error: 'Valid amount required' });
  }
  return res.json({
    ok: true,
    provider: 'manual',
    order: {
      id: makeId('order'),
      amount,
      currency,
      status: 'created'
    }
  });
});

app.get('/api/batches', (_req, res) => {
  res.json({ batches: getBatches() });
});

app.post('/api/batches', (req, res) => {
  if (!isOwnerRequest(req)) return res.status(401).json({ error: 'Unauthorized' });
  const { program, type, starts, mode = '', seats = 0 } = req.body || {};
  if (!program || !type || !starts) {
    return res.status(400).json({ error: 'Program, type, and starts are required' });
  }
  const batches = getBatches();
  const batch = {
    id: makeId('batch'),
    program: String(program).trim(),
    type: String(type).trim(),
    starts: String(starts).trim(),
    mode: String(mode).trim(),
    seats: Number(seats || 0)
  };
  batches.unshift(batch);
  saveBatches(batches);
  return res.json({ ok: true, batch });
});

app.patch('/api/batches/:id', (req, res) => {
  if (!isOwnerRequest(req)) return res.status(401).json({ error: 'Unauthorized' });
  const batches = getBatches();
  const batch = batches.find((x) => x.id === req.params.id);
  if (!batch) return res.status(404).json({ error: 'Batch not found' });
  if (req.body?.program) batch.program = String(req.body.program).trim();
  if (req.body?.type) batch.type = String(req.body.type).trim();
  if (req.body?.starts) batch.starts = String(req.body.starts).trim();
  if (req.body?.mode) batch.mode = String(req.body.mode).trim();
  if (req.body?.seats !== undefined) batch.seats = Number(req.body.seats || 0);
  if (req.body?.teacher) batch.teacher = String(req.body.teacher).trim();
  if (req.body?.center) batch.center = String(req.body.center).trim();
  if (req.body?.timing) batch.timing = String(req.body.timing).trim();
  saveBatches(batches);
  return res.json({ ok: true, batch });
});

app.delete('/api/batches/:id', (req, res) => {
  if (!isOwnerRequest(req)) return res.status(401).json({ error: 'Unauthorized' });
  const before = getBatches();
  const after = before.filter((batch) => batch.id !== req.params.id);
  if (after.length === before.length) {
    return res.status(404).json({ error: 'Batch not found' });
  }
  saveBatches(after);
  return res.json({ ok: true });
});

app.get('/api/social/instagram-feed', (_req, res) => {
  res.json({
    items: [
      { caption: 'Concept clarity with personal attention', permalink: 'https://www.instagram.com/learnerspointuk/?hl=en' },
      { caption: 'Online and offline coaching for better consistency', permalink: 'https://www.instagram.com/learnerspointuk/?hl=en' },
      { caption: 'Regular tests, doubt sessions, and smart learning', permalink: 'https://www.instagram.com/learnerspointuk/?hl=en' }
    ]
  });
});

app.get('/api/admin/summary', (req, res) => {
  try {
    const auth = req.user || null;
    const center = String(req.query.center || 'all').trim().toLowerCase();
    const students = getStudents().filter((s) => center === 'all' || String(s.center || '').toLowerCase() === center);
    const teachers = getTeachers().filter((t) => center === 'all' || String(t.center || '').toLowerCase() === center);
    const leads = getNormalizedLeads().filter((l) => center === 'all' || String(l.assignedCenter || '').toLowerCase() === center);
    const dueCount = students.filter((s) => String(s.feeStatus).toLowerCase().includes('due')).length;
    const partialCount = students.filter((s) => String(s.feeStatus).toLowerCase().includes('partial')).length;
    const attendanceAvg = students.length
      ? Math.round(students.reduce((sum, s) => sum + Number(s.attendance || 0), 0) / students.length)
      : 0;
    return res.json({
      summary: {
        totalStudents: students.length,
        teachers: teachers.length,
        attendance: attendanceAvg,
        feesCollectedUnits: `${students.length - dueCount}/${students.length}`,
        newAdmissions: leads.filter((x) => String(x.pipelineStage || '').toLowerCase().includes('admission')).length || Math.min(3, students.length),
        openTickets: dueCount + partialCount + leads.filter((x) => String(x.status || '').toLowerCase().includes('follow')).length
      },
      user: auth
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'summary failed' });
  }
});

app.get('/api/admin/students', (req, res) => {
  const center = String(req.query.center || 'all').trim().toLowerCase();
  const students = getStudents().filter((s) => center === 'all' || String(s.center || '').toLowerCase() === center);
  res.json({ students });
});

app.get('/api/admin/batches', (req, res) => {
  const center = String(req.query.center || 'all').trim().toLowerCase();
  const batches = getBatches().filter((b) => center === 'all' || String(b.center || '').toLowerCase() === center);
  res.json({ batches });
});

app.post('/api/admin/batches', (req, res) => {
  const { program, type, starts, mode = '', seats = 0, teacher = '', center = 'Rudrapur', timing = '' } = req.body || {};
  if (!program || !type || !starts) {
    return res.status(400).json({ error: 'Program, type, and starts are required' });
  }
  const batches = getBatches();
  const batch = {
    id: makeId('batch'),
    program: String(program).trim(),
    type: String(type).trim(),
    starts: String(starts).trim(),
    mode: String(mode).trim(),
    seats: Number(seats || 0),
    teacher: String(teacher).trim(),
    center: String(center).trim(),
    timing: String(timing).trim()
  };
  batches.unshift(batch);
  saveBatches(batches);
  res.json({ ok: true, batch });
});

app.patch('/api/admin/batches/:id', (req, res) => {
  const batches = getBatches();
  const batch = batches.find((x) => x.id === req.params.id);
  if (!batch) return res.status(404).json({ error: 'Batch not found' });
  if (req.body?.program) batch.program = String(req.body.program).trim();
  if (req.body?.type) batch.type = String(req.body.type).trim();
  if (req.body?.starts) batch.starts = String(req.body.starts).trim();
  if (req.body?.mode) batch.mode = String(req.body.mode).trim();
  if (req.body?.seats !== undefined) batch.seats = Number(req.body.seats || 0);
  if (req.body?.teacher !== undefined) batch.teacher = String(req.body.teacher || '').trim();
  if (req.body?.center !== undefined) batch.center = String(req.body.center || '').trim();
  if (req.body?.timing !== undefined) batch.timing = String(req.body.timing || '').trim();
  saveBatches(batches);
  res.json({ ok: true, batch });
});

app.delete('/api/admin/batches/:id', (req, res) => {
  const before = getBatches();
  const after = before.filter((x) => x.id !== req.params.id);
  if (after.length === before.length) return res.status(404).json({ error: 'Batch not found' });
  saveBatches(after);
  res.json({ ok: true });
});

app.post('/api/admin/students', (req, res) => {
  const { name, class: className, guardian, attendance = 0, feeStatus = 'Due', status = 'Active', center = 'Rudrapur', monthlyFee = 0, batch = '', lastPaymentDate = '' } = req.body || {};
  if (!name || !className) return res.status(400).json({ error: 'Name and class are required' });
  const students = getStudents();
  const student = {
    id: makeId('stu'),
    name: String(name).trim(),
    class: String(className).trim(),
    guardian: String(guardian || '').trim(),
    attendance: Number(attendance || 0),
    feeStatus: String(feeStatus).trim(),
    status: String(status).trim(),
    center: String(center).trim(),
    monthlyFee: Number(monthlyFee || 0),
    batch: String(batch || '').trim(),
    lastPaymentDate: String(lastPaymentDate || '').trim(),
    assignmentsPending: 0
  };
  students.unshift(student);
  saveStudents(students);
  res.json({ ok: true, student });
});

app.patch('/api/admin/students/:id/fee', (req, res) => {
  const students = getStudents();
  const target = students.find((s) => s.id === req.params.id);
  if (!target) return res.status(404).json({ error: 'Student not found' });
  target.feeStatus = String(req.body?.feeStatus || target.feeStatus).trim();
  target.lastPaymentDate = String(req.body?.lastPaymentDate || target.lastPaymentDate || '').trim();
  if (req.body?.monthlyFee !== undefined) target.monthlyFee = Number(req.body.monthlyFee || target.monthlyFee || 0);
  saveStudents(students);
  if (req.body?.recordPayment && Number(req.body.amount || 0) > 0) {
    const history = getFeeHistory();
    history.unshift({
      id: makeId('fee'),
      studentId: target.id,
      studentName: target.name,
      amount: Number(req.body.amount || 0),
      date: String(req.body.lastPaymentDate || new Date().toISOString().slice(0, 10)).trim(),
      mode: String(req.body.mode || 'Manual').trim(),
      center: target.center || 'Unassigned',
      note: String(req.body.note || '').trim()
    });
    saveFeeHistory(history);
  }
  res.json({ ok: true, student: target });
});

app.get('/api/admin/teachers', (req, res) => {
  const center = String(req.query.center || 'all').trim().toLowerCase();
  const teachers = getTeachers().filter((t) => center === 'all' || String(t.center || '').toLowerCase() === center);
  res.json({ teachers });
});

app.post('/api/admin/teachers', (req, res) => {
  const { name, subject, classes = 0, status = 'Active', center = 'Rudrapur' } = req.body || {};
  if (!name || !subject) return res.status(400).json({ error: 'Name and subject are required' });
  const teachers = getTeachers();
  const teacher = {
    id: makeId('tea'),
    name: String(name).trim(),
    subject: String(subject).trim(),
    classes: Number(classes || 0),
    status: String(status).trim(),
    center: String(center).trim()
  };
  teachers.unshift(teacher);
  saveTeachers(teachers);
  res.json({ ok: true, teacher });
});

app.get('/api/admin/activity', (req, res) => {
  const center = String(req.query.center || 'all').trim().toLowerCase();
  const leads = getNormalizedLeads().filter((l) => center === 'all' || String(l.assignedCenter || '').toLowerCase() === center);
  res.json({
    leads: leads.slice(0, 8),
    events: getAnalytics().slice(0, 8)
  });
});

app.get('/api/admin/announcements', (_req, res) => {
  res.json({ announcements: getAnnouncements() });
});

app.post('/api/admin/announcements', (req, res) => {
  const { title, message, date } = req.body || {};
  if (!title || !message) return res.status(400).json({ error: 'Title and message are required' });
  const announcements = getAnnouncements();
  const entry = {
    id: makeId('ann'),
    title: String(title).trim(),
    message: String(message).trim(),
    date: String(date || new Date().toISOString().slice(0, 10)).trim()
  };
  announcements.unshift(entry);
  saveAnnouncements(announcements.slice(0, 20));
  res.json({ ok: true, announcement: entry });
});

app.get('/api/admin/leads', (req, res) => {
  const center = String(req.query.center || 'all').trim().toLowerCase();
  const status = String(req.query.status || 'all').trim().toLowerCase();
  const leads = getNormalizedLeads().filter((lead) => {
    const centerMatch = center === 'all' || String(lead.assignedCenter || '').toLowerCase() === center;
    const statusMatch = status === 'all' || String(lead.pipelineStage || '').toLowerCase().includes(status) || String(lead.status || '').toLowerCase().includes(status);
    return centerMatch && statusMatch;
  });
  res.json({ leads });
});

app.patch('/api/admin/leads/:id', (req, res) => {
  const leads = getNormalizedLeads();
  const lead = leads.find((x) => x.id === req.params.id);
  if (!lead) return res.status(404).json({ error: 'Lead not found' });
  if (req.body?.status) lead.status = String(req.body.status).trim();
  if (req.body?.pipelineStage) lead.pipelineStage = String(req.body.pipelineStage).trim();
  if (req.body?.assignedCenter) lead.assignedCenter = String(req.body.assignedCenter).trim();
  if (req.body?.followUpDate !== undefined) lead.followUpDate = String(req.body.followUpDate || '').trim();
  if (req.body?.note !== undefined) lead.note = String(req.body.note || '').trim();
  if (req.body?.convertToAdmission) {
    lead.pipelineStage = 'admission done';
    lead.status = 'completed';
    const students = getStudents();
    const newStudent = {
      id: makeId('stu'),
      name: String(lead.details?.name || lead.details?.studentName || 'New Admission').trim(),
      class: String(lead.details?.class || lead.details?.interest || 'TBD').trim(),
      guardian: String(lead.details?.guardian || '').trim(),
      attendance: 0,
      feeStatus: 'Due',
      status: 'Active',
      center: String(req.body.assignedCenter || lead.assignedCenter || 'Rudrapur').trim(),
      monthlyFee: Number(req.body.monthlyFee || 0),
      batch: String(req.body.batch || '').trim(),
      lastPaymentDate: '',
      assignmentsPending: 0
    };
    students.unshift(newStudent);
    saveStudents(students);
  }
  saveNormalizedLeads(leads);
  res.json({ ok: true, lead });
});

app.get('/api/admin/fee-reminders', (req, res) => {
  const center = String(req.query.center || 'all').trim().toLowerCase();
  const students = getStudents().filter((student) => {
    const centerMatch = center === 'all' || String(student.center || '').toLowerCase() === center;
    const feeMatch = !String(student.feeStatus || '').toLowerCase().includes('paid');
    return centerMatch && feeMatch;
  });
  res.json({
    reminders: students.map((student) => ({
      id: student.id,
      name: student.name,
      class: student.class,
      guardian: student.guardian,
      center: student.center || 'Unassigned',
      feeStatus: student.feeStatus || 'Due',
      monthlyFee: student.monthlyFee || 0,
      lastPaymentDate: student.lastPaymentDate || 'Not recorded'
    }))
  });
});

app.get('/api/admin/fee-history', (req, res) => {
  const center = String(req.query.center || 'all').trim().toLowerCase();
  const history = getFeeHistory().filter((item) => center === 'all' || String(item.center || '').toLowerCase() === center);
  res.json({ history });
});

app.post('/api/admin/fee-history', (req, res) => {
  const { studentId, amount, date, mode = 'Manual', note = '' } = req.body || {};
  if (!studentId || !amount || !date) {
    return res.status(400).json({ error: 'studentId, amount, and date are required' });
  }
  const students = getStudents();
  const student = students.find((s) => s.id === studentId);
  if (!student) return res.status(404).json({ error: 'Student not found' });
  const history = getFeeHistory();
  const entry = {
    id: makeId('fee'),
    studentId,
    studentName: student.name,
    amount: Number(amount || 0),
    date: String(date).trim(),
    mode: String(mode).trim(),
    center: student.center || 'Unassigned',
    note: String(note || '').trim()
  };
  history.unshift(entry);
  saveFeeHistory(history);
  student.lastPaymentDate = entry.date;
  student.feeStatus = 'Paid';
  saveStudents(students);
  res.json({ ok: true, entry });
});

app.get('/api/admin/tests', (req, res) => {
  const center = String(req.query.center || 'all').trim().toLowerCase();
  const students = getStudents();
  const tests = getTests().filter((test) => {
    if (center === 'all') return true;
    const student = students.find((s) => s.id === test.studentId);
    return String(student?.center || '').toLowerCase() === center;
  });
  res.json({ tests });
});

app.post('/api/admin/tests', (req, res) => {
  const { studentId, subject, score, maxMarks = 100, exam } = req.body || {};
  if (!studentId || !subject || score === undefined || !exam) {
    return res.status(400).json({ error: 'studentId, subject, score, and exam are required' });
  }
  const students = getStudents();
  const student = students.find((s) => s.id === studentId);
  if (!student) return res.status(404).json({ error: 'Student not found' });
  const tests = getTests();
  const test = {
    id: makeId('test'),
    studentId,
    subject: String(subject).trim(),
    score: Number(score || 0),
    maxMarks: Number(maxMarks || 100),
    exam: String(exam).trim()
  };
  tests.unshift(test);
  writeJson(TESTS_FILE, tests);
  res.json({ ok: true, test });
});

app.get('/api/admin/attendance-report', (req, res) => {
  const center = String(req.query.center || 'all').trim().toLowerCase();
  const dateFrom = String(req.query.dateFrom || '').trim();
  const dateTo = String(req.query.dateTo || '').trim();
  const report = getAttendance().filter((item) => {
    const centerMatch = center === 'all' || String(item.center || '').toLowerCase() === center;
    const fromMatch = !dateFrom || item.date >= dateFrom;
    const toMatch = !dateTo || item.date <= dateTo;
    return centerMatch && fromMatch && toMatch;
  });
  res.json({ report });
});

app.get('/api/admin/attendance', (req, res) => {
  const center = String(req.query.center || 'all').trim().toLowerCase();
  const date = String(req.query.date || new Date().toISOString().slice(0, 10)).trim();
  const records = getAttendance().filter((item) => {
    const centerMatch = center === 'all' || String(item.center || '').toLowerCase() === center;
    const dateMatch = !date || item.date === date;
    return centerMatch && dateMatch;
  });
  res.json({ attendance: records });
});

app.post('/api/admin/attendance', (req, res) => {
  const { studentId, date, present } = req.body || {};
  if (!studentId || !date || typeof present !== 'boolean') {
    return res.status(400).json({ error: 'studentId, date, and present are required' });
  }
  const students = getStudents();
  const student = students.find((s) => s.id === studentId);
  if (!student) return res.status(404).json({ error: 'Student not found' });

  const attendance = getAttendance();
  const existing = attendance.find((item) => item.studentId === studentId && item.date === date);
  if (existing) {
    existing.present = present;
  } else {
    attendance.unshift({
      id: makeId('att'),
      date,
      studentId,
      studentName: student.name,
      class: student.class,
      center: student.center || 'Unassigned',
      present
    });
  }
  saveAttendance(attendance);

  const studentRecords = attendance.filter((item) => item.studentId === studentId);
  const presentCount = studentRecords.filter((item) => item.present).length;
  student.attendance = studentRecords.length ? Math.round((presentCount / studentRecords.length) * 100) : student.attendance;
  saveStudents(students);
  res.json({ ok: true, attendance: attendance.filter((item) => item.date === date), student });
});

app.get('/api/admin/demos', (req, res) => {
  const center = String(req.query.center || 'all').trim().toLowerCase();
  const demos = getDemos().filter((item) => center === 'all' || String(item.center || '').toLowerCase() === center);
  res.json({ demos });
});

app.post('/api/admin/demos', (req, res) => {
  const { studentName, classInterest, phone, center = 'Rudrapur', date, mode = 'Offline', status = 'scheduled', note = '' } = req.body || {};
  if (!studentName || !classInterest || !phone || !date) {
    return res.status(400).json({ error: 'studentName, classInterest, phone, and date are required' });
  }
  const demos = getDemos();
  const demo = {
    id: makeId('demo'),
    studentName: String(studentName).trim(),
    classInterest: String(classInterest).trim(),
    phone: String(phone).trim(),
    center: String(center).trim(),
    date: String(date).trim(),
    mode: String(mode).trim(),
    status: String(status).trim(),
    note: String(note).trim()
  };
  demos.unshift(demo);
  saveDemos(demos);
  res.json({ ok: true, demo });
});

app.patch('/api/admin/demos/:id', (req, res) => {
  const demos = getDemos();
  const demo = demos.find((item) => item.id === req.params.id);
  if (!demo) return res.status(404).json({ error: 'Demo not found' });
  if (req.body?.status) demo.status = String(req.body.status).trim();
  if (req.body?.date) demo.date = String(req.body.date).trim();
  if (req.body?.mode) demo.mode = String(req.body.mode).trim();
  if (req.body?.note !== undefined) demo.note = String(req.body.note || '').trim();
  saveDemos(demos);
  res.json({ ok: true, demo });
});

app.get('/api/portal/student/:id', (_req, res) => {
  const students = getStudents();
  const student = students.find((x) => x.id === 'stu_1') || students[0] || null;
  if (!student) return res.status(404).json({ error: 'Student not found' });
  const tests = getTests().filter((x) => x.studentId === student.id);
  const schedule = getSchedules().filter((x) => x.role === 'student' && x.ownerId === student.id);
  const messages = getMessages().filter((x) => x.role === 'student' && x.ownerId === student.id);
  const homework = getHomework().filter((x) => x.studentId === student.id);
  const feeHistory = getFeeHistory().filter((x) => x.studentId === student.id);
  const averageScore = tests.length
    ? Math.round(tests.reduce((sum, x) => sum + Number(x.score || 0), 0) / tests.length)
    : 0;
  res.json({
    student: {
      ...student,
      averageScore,
      tests,
      schedule,
      messages,
      homework,
      feeHistory
    }
  });
});

app.get('/api/portal/parent/:id', (_req, res) => {
  const students = getStudents().slice(0, 3);
  const meetings = getMeetings().filter((x) => x.parentId === 'parent_1');
  const messages = getMessages().filter((x) => x.role === 'parent' && x.ownerId === 'parent_1');
  const feeHistory = getFeeHistory().filter((item) => students.some((student) => student.id === item.studentId));
  const tests = getTests().filter((item) => students.some((student) => student.id === item.studentId));
  res.json({
    parent: {
      id: 'parent_1',
      name: 'Parent User',
      children: students,
      meetings,
      messages,
      feeHistory,
      tests
    }
  });
});

app.get('/api/portal/announcements', (_req, res) => {
  res.json({ announcements: getAnnouncements() });
});

app.post('/api/portal/parent/meetings', (req, res) => {
  const { date, mode, note, childId = 'stu_1' } = req.body || {};
  if (!date || !note) return res.status(400).json({ error: 'Date and note are required' });
  const meetings = getMeetings();
  const meeting = {
    id: makeId('meet'),
    parentId: 'parent_1',
    childId,
    date: String(date).trim(),
    mode: String(mode || 'Phone Call').trim(),
    note: String(note).trim(),
    status: 'Booked'
  };
  meetings.unshift(meeting);
  saveMeetings(meetings);
  res.json({ ok: true, meeting });
});

app.get('/api/portal/teacher/:id', (_req, res) => {
  const teachers = getTeachers();
  const teacher = teachers.find((x) => x.id === 'tea_1') || teachers[0] || null;
  if (!teacher) return res.status(404).json({ error: 'Teacher not found' });
  const schedule = getSchedules().filter((x) => x.role === 'teacher' && x.ownerId === teacher.id);
  const students = getStudents().slice(0, 4);
  const messages = getMessages().filter((x) => x.role === 'teacher' && x.ownerId === teacher.id);
  const tests = getTests().slice(0, 5);
  const homework = getHomework().filter((item) => students.some((student) => student.id === item.studentId));
  res.json({
    teacher: {
      ...teacher,
      schedule,
      students,
      messages,
      tests,
      homework,
      alerts: [
        '2 students need attendance follow-up',
        '1 fee issue flagged for parent call',
        'Weekly test marks pending final review'
      ]
    }
  });
});

app.get('/api/teacher/homework', (_req, res) => {
  res.json({ homework: getHomework() });
});

app.post('/api/teacher/homework', (req, res) => {
  const { studentId, subject, title, dueDate, note = '' } = req.body || {};
  if (!studentId || !subject || !title || !dueDate) {
    return res.status(400).json({ error: 'studentId, subject, title, and dueDate are required' });
  }
  const students = getStudents();
  const student = students.find((s) => s.id === studentId);
  if (!student) return res.status(404).json({ error: 'Student not found' });
  const homework = getHomework();
  const item = {
    id: makeId('hw'),
    class: student.class,
    studentId,
    subject: String(subject).trim(),
    title: String(title).trim(),
    dueDate: String(dueDate).trim(),
    status: 'pending',
    note: String(note).trim()
  };
  homework.unshift(item);
  saveHomework(homework);
  res.json({ ok: true, homework: item });
});

app.patch('/api/teacher/homework/:id', (req, res) => {
  const homework = getHomework();
  const item = homework.find((x) => x.id === req.params.id);
  if (!item) return res.status(404).json({ error: 'Homework not found' });
  if (req.body?.status) item.status = String(req.body.status).trim();
  if (req.body?.title) item.title = String(req.body.title).trim();
  if (req.body?.dueDate) item.dueDate = String(req.body.dueDate).trim();
  if (req.body?.note !== undefined) item.note = String(req.body.note || '').trim();
  saveHomework(homework);
  res.json({ ok: true, homework: item });
});

app.post('/api/teacher/tests', (req, res) => {
  const { studentId, subject, score, maxMarks = 100, exam } = req.body || {};
  if (!studentId || !subject || score === undefined || !exam) {
    return res.status(400).json({ error: 'studentId, subject, score, and exam are required' });
  }
  const tests = getTests();
  const test = {
    id: makeId('test'),
    studentId,
    subject: String(subject).trim(),
    score: Number(score || 0),
    maxMarks: Number(maxMarks || 100),
    exam: String(exam).trim()
  };
  tests.unshift(test);
  writeJson(TESTS_FILE, tests);
  res.json({ ok: true, test });
});

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'learners-point-backend' });
});

app.use(express.static(require("path").join(__dirname, "public")));

app.get('/', (_req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.get('*', (_req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

seedDefaultUsers().then(() => {
  app.listen(PORT, () => {
    console.log("Server running on port " + PORT);
  });
});
