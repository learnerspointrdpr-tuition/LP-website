const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const router = express.Router();
const JWT_SECRET = process.env.JWT_SECRET || 'lp-dev-secret';

const users = [
  { id: 1, name: 'Admin User', email: 'admin@learnerspoint.edu', role: 'admin', passwordHash: '' },
  { id: 2, name: 'Teacher User', email: 'teacher@learnerspoint.edu', role: 'teacher', passwordHash: '' },
  { id: 3, name: 'Student User', email: 'student@learnerspoint.edu', role: 'student', passwordHash: '' },
  { id: 4, name: 'Parent User', email: 'parent@learnerspoint.edu', role: 'parent', passwordHash: '' }
];

const defaultPasswords = {
  admin: 'LPAdmin@2026',
  teacher: 'LPTeacher@2026',
  student: 'LPStudent@2026',
  parent: 'LPParent@2026'
};

async function seedDefaultUsers() {
  for (const u of users) {
    if (!u.passwordHash) {
      const plain = defaultPasswords[u.role] || 'LPUser@2026';
      u.passwordHash = await bcrypt.hash(plain, 10);
    }
  }
}

function authMiddleware(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Missing token' });

  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid token' });
  }
}

router.post('/login', async (req, res) => {
  const { email, password, role } = req.body || {};
  if (!email || !password) return res.status(400).json({ error: 'Email and password required' });

  const user = users.find(u => u.email === email && (!role || u.role === role));
  if (!user) return res.status(401).json({ error: 'Invalid credentials' });

  const ok = await bcrypt.compare(password, user.passwordHash);
  if (!ok) return res.status(401).json({ error: 'Invalid credentials' });

  const payload = { sub: user.id, name: user.name, role: user.role };
  const token = jwt.sign(payload, JWT_SECRET, { expiresIn: '30m' });
  return res.json({ token, user: payload });
});

router.post('/logout', (_req, res) => res.json({ message: 'Logged out' }));

router.get('/me', authMiddleware, (req, res) => res.json({ user: req.user }));

module.exports = { router, seedDefaultUsers, authMiddleware };
