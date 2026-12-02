import bcrypt from 'bcryptjs';
import { Op } from 'sequelize';
import passport from '../config/passport.js';
import { User, Booking, Workspace, Location, Payment } from '../models/index.js';
import { validateValues, hasErrors } from '../lib/validation.js';
import { toPlain, toPlainList } from '../utils/helpers.js';

const REGISTER_FIELDS = [
  { name: 'FullName', label: 'ПІБ', rules: ['required', 'len:5,255'] },
  { name: 'Email', label: 'Email', rules: ['required', 'email'] },
  { name: 'Phone', label: 'Телефон', rules: ['phone'] },
  { name: 'Password', label: 'Пароль', rules: ['required', 'len:8,72'] },
  { name: 'PasswordConfirm', label: 'Підтвердження пароля', rules: ['required'] }
];

export function loginForm(req, res) {
  if (req.isAuthenticated()) {
    return res.redirect(req.user.Role === 'visitor' ? '/profile' : '/admin');
  }
  res.render('auth/login.njk', {
    title: 'Вхід — WorkNest',
    email: '',
    next: req.query.next || ''
  });
}

export function login(req, res, next) {
  passport.authenticate('local', (error, user, info) => {
    if (error) return next(error);

    if (!user) {
      req.flash('error', info && info.message ? info.message : 'Невірний email або пароль');
      return res.status(401).render('auth/login.njk', {
        title: 'Вхід — WorkNest',
        email: req.body.email || '',
        next: req.body.next || ''
      });
    }

    return req.logIn(user, (loginError) => {
      if (loginError) return next(loginError);

      req.flash('success', `Вітаємо, ${user.FullName}!`);
      const requested = req.body.next || req.session.returnTo;
      delete req.session.returnTo;

      if (requested && requested.startsWith('/')) {
        return res.redirect(requested);
      }
      return res.redirect(user.Role === 'visitor' ? '/profile' : '/admin');
    });
  })(req, res, next);
}

export function registerForm(req, res) {
  if (req.isAuthenticated()) {
    return res.redirect('/profile');
  }
  res.render('auth/register.njk', {
    title: 'Реєстрація — WorkNest',
    values: {},
    errors: {}
  });
}

export async function register(req, res, next) {
  try {
    const values = {
      FullName: (req.body.FullName || '').trim(),
      Email: (req.body.Email || '').trim(),
      Phone: (req.body.Phone || '').trim(),
      Password: req.body.Password || '',
      PasswordConfirm: req.body.PasswordConfirm || ''
    };

    const errors = validateValues(REGISTER_FIELDS, values);

    if (!errors.Password && values.Password !== values.PasswordConfirm) {
      errors.PasswordConfirm = 'Паролі не збігаються';
    }

    if (!errors.Email) {
      const existing = await User.findOne({ where: { Email: { [Op.iLike]: values.Email } } });
      if (existing) {
        errors.Email = 'Користувач із такою поштою вже зареєстрований';
      }
    }

    if (hasErrors(errors)) {
      return res.status(422).render('auth/register.njk', {
        title: 'Реєстрація — WorkNest',
        values,
        errors
      });
    }

    const user = await User.create({
      FullName: values.FullName,
      Email: values.Email,
      Phone: values.Phone || null,
      PasswordHash: await bcrypt.hash(values.Password, 10),
      Role: 'visitor'
    });

    return req.logIn(user, (error) => {
      if (error) return next(error);
      req.flash('success', 'Реєстрацію завершено. Вітаємо у WorkNest!');
      return res.redirect('/profile');
    });
  } catch (error) {
    next(error);
  }
}

export function logout(req, res, next) {
  req.logout((error) => {
    if (error) return next(error);
    req.flash('success', 'Ви вийшли з облікового запису.');
    res.redirect('/');
  });
}

export async function profile(req, res, next) {
  try {
    const bookings = await Booking.findAll({
      where: { UserID: req.user.UserID },
      include: [
        { model: Workspace, as: 'Workspace', include: [{ model: Location, as: 'Location' }] },
        { model: Payment, as: 'Payment' }
      ],
      order: [['StartTime', 'DESC']]
    });

    res.render('auth/profile.njk', {
      title: 'Мій профіль — WorkNest',
      bookings: toPlainList(bookings)
    });
  } catch (error) {
    next(error);
  }
}
