/*
 * Перевірки доступу. Роль перевіряється на сервері для кожного
 * захищеного маршруту, а не лише приховується у шаблонах.
 */

export function ensureAuthenticated(req, res, next) {
  if (req.isAuthenticated && req.isAuthenticated()) {
    return next();
  }

  if (req.originalUrl.startsWith('/api')) {
    return res.status(401).json({ error: 'Потрібна авторизація' });
  }

  req.session.returnTo = req.originalUrl;
  req.flash('error', 'Щоб відкрити цю сторінку, увійдіть у систему.');
  return res.redirect('/login');
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.isAuthenticated || !req.isAuthenticated()) {
      if (req.originalUrl.startsWith('/api')) {
        return res.status(401).json({ error: 'Потрібна авторизація' });
      }
      req.session.returnTo = req.originalUrl;
      return res.redirect('/login');
    }

    if (!roles.includes(req.user.Role)) {
      if (req.originalUrl.startsWith('/api')) {
        return res.status(403).json({ error: 'Недостатньо прав' });
      }
      return res.status(403).render('errors/403.njk', {
        title: 'Доступ заборонено — WorkNest'
      });
    }

    return next();
  };
}

export function loadCurrentUser(req, res, next) {
  res.locals.currentUser = req.user || null;
  res.locals.isAdmin = req.user ? req.user.Role === 'admin' : false;
  res.locals.isManager = req.user ? req.user.Role === 'manager' : false;
  res.locals.isVisitor = req.user ? req.user.Role === 'visitor' : false;
  next();
}

export function canAccessResource(user, resource) {
  if (!user) return false;
  const roles = resource.roles || ['admin', 'manager'];
  return roles.includes(user.Role);
}
