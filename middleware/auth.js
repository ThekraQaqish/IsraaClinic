function requireAuth(req, res, next) {
  if (!req.session.user) {
    return res.status(401).json({ error: 'يجب تسجيل الدخول أولاً' });
  }
  next();
}

function requireRole(role) {
  return (req, res, next) => {
    if (!req.session.user) {
      return res.status(401).json({ error: 'يجب تسجيل الدخول أولاً' });
    }
    if (req.session.user.role !== role) {
      return res.status(403).json({ error: 'غير مصرح لك بالوصول' });
    }
    next();
  };
}

module.exports = { requireAuth, requireRole };
