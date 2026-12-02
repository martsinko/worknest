import path from 'path';
import { fileURLToPath } from 'url';
import express from 'express';
import session from 'express-session';
import flash from 'connect-flash';
import methodOverride from 'method-override';
import { sequelize } from './models/index.js';
import { configureNunjucks } from './config/nunjucks.js';
import passport, { configurePassport } from './config/passport.js';
import { loadCurrentUser } from './middleware/auth.js';
import routes from './routes/index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 3000;

configureNunjucks(app);
configurePassport();

app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(methodOverride('_method'));
app.use(express.static(path.join(__dirname, 'public')));

app.use(
  session({
    secret: process.env.SESSION_SECRET || 'worknest-lab3-secret',
    resave: false,
    saveUninitialized: false,
    cookie: { httpOnly: true, sameSite: 'lax', maxAge: 1000 * 60 * 60 * 8 }
  })
);
app.use(passport.initialize());
app.use(passport.session());
app.use(loadCurrentUser);
app.use(flash());
app.use((req, res, next) => {
  res.locals.messages = {
    success: req.flash('success'),
    error: req.flash('error'),
    info: req.flash('info')
  };
  next();
});

app.use((req, res, next) => {
  const section = req.path.split('/')[1] || 'home';
  res.locals.activeNav = section === '' ? 'home' : section;
  res.locals.currentPath = req.path;
  next();
});

app.get('/favicon.ico', (req, res) => res.status(204).end());

app.use(routes);

app.use((req, res) => {
  res.status(404).render('errors/404.njk', { title: 'Сторінку не знайдено — WorkNest' });
});

app.use((error, req, res, next) => {
  console.error(error);
  res.status(500).render('errors/500.njk', { title: 'Помилка сервера — WorkNest' });
});

app.listen(PORT, async () => {
  try {
    await sequelize.authenticate();
    console.log('Сервер успішно запущено');
    console.log('Адреса: http://localhost:' + PORT);
  } catch (error) {
    console.error('Помилка підключення до БД:', error.message);
  }
});
