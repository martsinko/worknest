import path from 'path';
import { fileURLToPath } from 'url';
import express from 'express';
import { sequelize } from './models/index.js';
import { configureNunjucks } from './config/nunjucks.js';
import routes from './routes/index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 3000;

configureNunjucks(app);

app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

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
