import path from 'path';
import { fileURLToPath } from 'url';
import express from 'express';
import session from 'express-session';
import flash from 'connect-flash';
import methodOverride from 'method-override';
import connectPgSimple from 'connect-pg-simple';
import { sequelize } from './models/index.js';
import { configureNunjucks } from './config/nunjucks.js';
import passport, { configurePassport } from './config/passport.js';
import { loadCurrentUser } from './middleware/auth.js';
import routes from './routes/index.js';
import apiRoutes from './routes/api/index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 3000;
const isVercel = Boolean(process.env.VERCEL);

app.set('trust proxy', 1);

configureNunjucks(app);
configurePassport();

app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(methodOverride('_method'));
app.use(express.static(path.join(__dirname, 'public')));

const PgSession = connectPgSimple(session);
const sessionStore = process.env.DATABASE_URL
  ? new PgSession({
      conObject: {
        connectionString: process.env.DATABASE_URL,
        ssl: process.env.DB_SSL === 'false' ? false : { rejectUnauthorized: false }
      },
      tableName: 'session',
      createTableIfNotExists: true
    })
  : undefined;

app.use(
  session({
    store: sessionStore,
    secret: process.env.SESSION_SECRET || 'worknest-lab3-secret',
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: 'lax',
      secure: isVercel || process.env.NODE_ENV === 'production',
      maxAge: 1000 * 60 * 60 * 8
    }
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
app.use('/api/v1', apiRoutes);

app.use('/api', (req, res) => {
  res.status(404).json({ error: 'API-ресурс не знайдено', path: req.originalUrl });
});

app.use((req, res) => {
  res.status(404).render('errors/404.njk', { title: 'Сторінку не знайдено — WorkNest' });
});

app.use((error, req, res, next) => {
  console.error(error);
  if (req.originalUrl.startsWith('/api')) {
    return res.status(500).json({ error: 'Внутрішня помилка сервера' });
  }
  res.status(500).render('errors/500.njk', { title: 'Помилка сервера — WorkNest' });
});

export default app;

if (!isVercel) {
  app.listen(PORT, async () => {
    try {
      await sequelize.authenticate();
      console.log('Сервер успішно запущено');
      console.log('Адреса: http://localhost:' + PORT);
    } catch (error) {
      console.error('Помилка підключення до БД:', error.message);
    }
  });
}
