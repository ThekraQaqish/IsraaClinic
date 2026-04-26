const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const db = require('../db/database');
const { requireAuth } = require('../middleware/auth');

router.get('/', requireAuth, (req, res) => {
  const user = db.prepare(
    'SELECT id, name, email, role, specialty, phone, created_at FROM users WHERE id = ?'
  ).get(req.session.user.id);
  res.json({ user });
});

router.put('/', requireAuth, async (req, res) => {
  const { name, phone, specialty, current_password, new_password } = req.body;
  const userId = req.session.user.id;

  if (!name) return res.status(400).json({ error: 'الاسم مطلوب' });

  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);

  if (new_password) {
    if (!current_password) return res.status(400).json({ error: 'كلمة المرور الحالية مطلوبة' });
    const match = await bcrypt.compare(current_password, user.password);
    if (!match) return res.status(401).json({ error: 'كلمة المرور الحالية غير صحيحة' });
    if (new_password.length < 6) return res.status(400).json({ error: 'كلمة المرور الجديدة 6 أحرف على الأقل' });
    const hashed = await bcrypt.hash(new_password, 10);
    db.prepare('UPDATE users SET name=?, phone=?, specialty=?, password=? WHERE id=?').run(name, phone || null, specialty || null, hashed, userId);
  } else {
    db.prepare('UPDATE users SET name=?, phone=?, specialty=? WHERE id=?').run(name, phone || null, specialty || null, userId);
  }

  const updated = db.prepare('SELECT id, name, email, role, specialty, phone FROM users WHERE id = ?').get(userId);
  req.session.user = updated;
  res.json({ message: 'تم تحديث البيانات بنجاح', user: updated });
});

module.exports = router;
