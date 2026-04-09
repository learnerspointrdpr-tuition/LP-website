(function () {
  const key = 'lp_user';
  const maxAgeMs = 30 * 60 * 1000;
  const publicPages = ['login.html', 'index.html', 'courses.html', 'about.html', 'contact.html', 'testimonials.html', 'payments.html'];
  const page = location.pathname.split('/').pop();
  const inDashboardFolder = location.pathname.includes('/dashboards/');

  if (publicPages.includes(page)) return;

  const raw = localStorage.getItem(key);
  if (!raw) {
    location.href = inDashboardFolder ? '../login.html' : 'login.html';
    return;
  }

  try {
    const session = JSON.parse(raw);
    const now = Date.now();
    const expiresAt = session.expiresAt || ((session.loginAt || now) + maxAgeMs);

    if (now > expiresAt) {
      localStorage.removeItem(key);
      alert('Session expired. Please login again.');
      location.href = inDashboardFolder ? '../login.html' : 'login.html';
      return;
    }

    session.expiresAt = now + maxAgeMs;
    localStorage.setItem(key, JSON.stringify(session));

    const map = {
      admin: ['admin-dashboard.html', 'admin-batches.html', 'admin-admissions.html', 'admin-reports.html'],
      teacher: ['teacher.html', 'teacher-schedule.html', 'teacher-students.html'],
      student: ['student.html', 'student-schedule.html', 'student-tests.html'],
      parent: ['parent.html', 'parent-children.html', 'parent-meetings.html']
    };

    const role = session.role || 'student';
    const allowed = Object.entries(map).some(([r, pages]) => role === r && pages.some(p => page.includes(p)));

    if (!allowed) {
      if (role === 'admin') location.href = inDashboardFolder ? '../admin-dashboard.html' : 'admin-dashboard.html';
      if (role === 'teacher') location.href = inDashboardFolder ? 'teacher.html' : 'dashboards/teacher.html';
      if (role === 'student') location.href = inDashboardFolder ? 'student.html' : 'dashboards/student.html';
      if (role === 'parent') location.href = inDashboardFolder ? 'parent.html' : 'dashboards/parent.html';
    }
  } catch {
    localStorage.removeItem(key);
    location.href = inDashboardFolder ? '../login.html' : 'login.html';
  }
})();
