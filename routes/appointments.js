const express = require('express');
const router = express.Router();
const db = require('../db/database');
const { requireAuth, requireRole } = require('../middleware/auth');

router.post('/', requireRole('doctor'), (req, res) => {
  const doctorId = req.session.user.id;
  const { patient_id, date, start_time, end_time } = req.body;

  if (!patient_id || !date || !start_time || !end_time) {
    return res.status(400).json({ error: 'جميع الحقول مطلوبة' });
  }
  if (start_time >= end_time) {
    return res.status(400).json({ error: 'وقت البداية يجب أن يكون قبل وقت النهاية' });
  }

  const patient = db.prepare("SELECT id FROM users WHERE id = ? AND role = 'patient'").get(patient_id);
  if (!patient) return res.status(404).json({ error: 'المريض غير موجود' });

  const conflict = db.prepare(`
    SELECT id FROM appointments
    WHERE doctor_id = ? AND date = ? AND status NOT IN ('cancelled')
    AND (
      (start_time < ? AND end_time > ?) OR
      (start_time < ? AND end_time > ?) OR
      (start_time >= ? AND end_time <= ?)
    )
  `).get(doctorId, date, end_time, start_time, end_time, start_time, start_time, end_time);

  if (conflict) return res.status(409).json({ error: 'يوجد موعد آخر في هذا الوقت' });

  const result = db.prepare(
    'INSERT INTO appointments (patient_id, doctor_id, date, start_time, end_time) VALUES (?, ?, ?, ?, ?)'
  ).run(patient_id, doctorId, date, start_time, end_time);

  const apt = db.prepare(`
    SELECT a.*, p.name as patient_name, d.name as doctor_name, d.specialty
    FROM appointments a
    JOIN users p ON a.patient_id = p.id
    JOIN users d ON a.doctor_id = d.id
    WHERE a.id = ?
  `).get(result.lastInsertRowid);

  res.json({ message: 'تم إضافة الموعد بنجاح', appointment: apt });
});

router.get('/my', requireAuth, (req, res) => {
  const user = req.session.user;
  const col = user.role === 'patient' ? 'patient_id' : 'doctor_id';
  const appointments = db.prepare(`
    SELECT a.*, p.name as patient_name, d.name as doctor_name, d.specialty
    FROM appointments a
    JOIN users p ON a.patient_id = p.id
    JOIN users d ON a.doctor_id = d.id
    WHERE a.${col} = ?
    ORDER BY a.date DESC, a.start_time DESC
  `).all(user.id);
  res.json({ appointments });
});

router.patch('/:id/status', requireRole('doctor'), (req, res) => {
  const { status } = req.body;
  if (!['pending','confirmed','completed','cancelled'].includes(status)) {
    return res.status(400).json({ error: 'الحالة غير صحيحة' });
  }
  const apt = db.prepare('SELECT * FROM appointments WHERE id = ? AND doctor_id = ?').get(req.params.id, req.session.user.id);
  if (!apt) return res.status(404).json({ error: 'الموعد غير موجود' });
  db.prepare('UPDATE appointments SET status = ? WHERE id = ?').run(status, req.params.id);
  res.json({ message: 'تم تحديث الحالة' });
});

router.patch('/:id/notes', requireRole('doctor'), (req, res) => {
  const { notes } = req.body;
  const apt = db.prepare('SELECT * FROM appointments WHERE id = ? AND doctor_id = ?').get(req.params.id, req.session.user.id);
  if (!apt) return res.status(404).json({ error: 'الموعد غير موجود' });
  db.prepare('UPDATE appointments SET notes = ? WHERE id = ?').run(notes || null, req.params.id);
  res.json({ message: 'تم حفظ الملاحظات' });
});

router.delete('/:id', requireRole('doctor'), (req, res) => {
  const apt = db.prepare('SELECT * FROM appointments WHERE id = ? AND doctor_id = ?').get(req.params.id, req.session.user.id);
  if (!apt) return res.status(404).json({ error: 'الموعد غير موجود' });
  db.prepare('DELETE FROM appointments WHERE id = ?').run(req.params.id);
  res.json({ message: 'تم حذف الموعد' });
});

module.exports = router;
