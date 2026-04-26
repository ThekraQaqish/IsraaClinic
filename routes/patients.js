const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const db = require('../db/database');
const { requireRole } = require('../middleware/auth');

router.get('/', requireRole('doctor'), (req, res) => {
  const patients = db.prepare(`
    SELECT id, name, email, phone, created_at
    FROM users
    WHERE role = 'patient'
    ORDER BY name
  `).all();
  res.json({ patients });
});

router.post('/', requireRole('doctor'), async (req, res) => {
  const { name, email, phone, password } = req.body;
  const doctorId = req.session.user.id;

  if (!name || !email || !password) {
    return res.status(400).json({ error: 'الاسم والبريد الإلكتروني وكلمة المرور مطلوبة' });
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
    'INSERT INTO users (name, email, password, role, phone, added_by_doctor) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(name, email, hashed, 'patient', phone || null, doctorId);

  const patient = db.prepare(
    'SELECT id, name, email, phone, created_at FROM users WHERE id = ?'
  ).get(result.lastInsertRowid);

  res.json({ message: 'تم إضافة المريض بنجاح', patient });
});

router.put('/:id', requireRole('doctor'), async (req, res) => {
  const { name, email, phone, password } = req.body;
  const patientId = req.params.id;

  const patient = db.prepare("SELECT * FROM users WHERE id = ? AND role = 'patient'").get(patientId);
  if (!patient) return res.status(404).json({ error: 'المريض غير موجود' });

  if (!name || !email) {
    return res.status(400).json({ error: 'الاسم والبريد مطلوبان' });
  }

  const dup = db.prepare('SELECT id FROM users WHERE email = ? AND id != ?').get(email, patientId);
  if (dup) return res.status(409).json({ error: 'البريد الإلكتروني مستخدم بالفعل' });

  if (password && password.length > 0) {
    if (password.length < 6) return res.status(400).json({ error: 'كلمة المرور يجب أن تكون 6 أحرف على الأقل' });
    const hashed = await bcrypt.hash(password, 10);
    db.prepare('UPDATE users SET name=?, email=?, phone=?, password=? WHERE id=?').run(name, email, phone || null, hashed, patientId);
  } else {
    db.prepare('UPDATE users SET name=?, email=?, phone=? WHERE id=?').run(name, email, phone || null, patientId);
  }

  const updated = db.prepare('SELECT id, name, email, phone, created_at FROM users WHERE id = ?').get(patientId);
  res.json({ message: 'تم تحديث بيانات المريض', patient: updated });
});

router.delete('/:id', requireRole('doctor'), (req, res) => {
  const patient = db.prepare("SELECT * FROM users WHERE id = ? AND role = 'patient'").get(req.params.id);
  if (!patient) return res.status(404).json({ error: 'المريض غير موجود' });

  db.prepare('DELETE FROM appointments WHERE patient_id = ?').run(req.params.id);
  db.prepare('DELETE FROM users WHERE id = ?').run(req.params.id);
  res.json({ message: 'تم حذف المريض بنجاح' });
});

module.exports = router;
