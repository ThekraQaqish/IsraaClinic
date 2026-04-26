const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const db = require('../db/database');
const { requireRole } = require('../middleware/auth');

router.post('/register', async (req, res) => {
  const { name, email, password, specialty, phone } = req.body;

  if (!name || !email || !password) {
    return res.status(400).json({ error: 'جميع الحقول مطلوبة' });
  }
  if (password.length < 6) {
    return res.status(400).json({ error: 'كلمة المرور يجب أن تكون 6 أحرف على الأقل' });
  }

  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (existing) {
    return res.status(409).json({ error: 'البريد الإلكتروني مستخدم بالفعل' });
  }

  const hashed = await bcrypt.hash(password, 10);
  const result = db.prepare(
    'INSERT INTO users (name, email, password, role, specialty, phone) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(name, email, hashed, 'doctor', specialty || null, phone || null);

  const user = {
    id: result.lastInsertRowid, name, email,
    role: 'doctor', specialty: specialty || null, phone: phone || null
  };
  req.session.user = user;
  res.json({ message: 'تم إنشاء حساب الدكتور بنجاح', user });
});

router.post('/login', async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: 'البريد الإلكتروني وكلمة المرور مطلوبان' });
  }

  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  if (!user) {
    return res.status(401).json({ error: 'البريد الإلكتروني أو كلمة المرور غير صحيحة' });
  }

  const match = await bcrypt.compare(password, user.password);
  if (!match) {
    return res.status(401).json({ error: 'البريد الإلكتروني أو كلمة المرور غير صحيحة' });
  }

  const sessionUser = {
    id: user.id, name: user.name, email: user.email,
    role: user.role, specialty: user.specialty, phone: user.phone
  };
  req.session.user = sessionUser;
  res.json({ message: 'تم تسجيل الدخول بنجاح', user: sessionUser });
});

router.post('/logout', (req, res) => {
  req.session.destroy(() => res.json({ message: 'تم تسجيل الخروج بنجاح' }));
});

router.get('/me', (req, res) => {
  if (!req.session.user) return res.status(401).json({ error: 'غير مسجل دخول' });
  res.json({ user: req.session.user });
});

module.exports = router;
