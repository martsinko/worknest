import express from 'express';
import { sequelize, Workspace, Location, WorkspaceType, Amenity } from './models/index.js';

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

app.get('/favicon.ico', (req, res) => res.status(204).end());

/*
 * Демонстраційний JSON-доступ до моделі даних.
 * Повноцінний REST API з'явиться в лабораторній роботі 6.
 */
app.get('/api/workspaces', async (req, res) => {
  try {
    const workspaces = await Workspace.findAll({
      include: [
        { model: Location, as: 'Location' },
        { model: WorkspaceType, as: 'Type' },
        { model: Amenity, as: 'Amenities', through: { attributes: [] } }
      ],
      order: [['WorkspaceID', 'ASC']]
    });
    res.json(workspaces);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/locations', async (req, res) => {
  try {
    const locations = await Location.findAll({
      include: [{ model: Workspace, as: 'Workspaces' }],
      order: [['LocationID', 'ASC']]
    });
    res.json(locations);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/', async (req, res, next) => {
  try {
    const workspaces = await Workspace.findAll({
      include: [
        { model: Location, as: 'Location' },
        { model: WorkspaceType, as: 'Type' }
      ],
      order: [['WorkspaceID', 'ASC']]
    });

    const statusLabels = {
      available: 'Доступне',
      maintenance: 'На обслуговуванні',
      hidden: 'Приховане'
    };

    const rows = workspaces
      .map(
        (w) => `
          <tr>
            <td>${w.WorkspaceID}</td>
            <td>${w.Name}</td>
            <td>${w.Type ? w.Type.TypeName : '—'}</td>
            <td>${w.Location ? w.Location.Name : '—'}</td>
            <td>${w.Capacity}</td>
            <td>${Number(w.PricePerHour).toFixed(2)} грн/год</td>
            <td>${statusLabels[w.Status] || w.Status}</td>
          </tr>`
      )
      .join('');

    res.send(`
      <!DOCTYPE html>
      <html lang="uk">
      <head>
        <meta charset="UTF-8">
        <title>WorkNest — робочі місця</title>
        <style>
          body { font-family: Arial, sans-serif; margin: 40px; color: #1f2933; }
          h1 { margin-bottom: 4px; }
          p.subtitle { color: #616e7c; margin-top: 0; }
          table { border-collapse: collapse; width: 100%; margin-top: 24px; }
          th, td { border: 1px solid #cbd2d9; padding: 10px 12px; text-align: left; }
          th { background: #f0f4f8; }
          tr:nth-child(even) td { background: #fafcfe; }
        </style>
      </head>
      <body>
        <h1>WorkNest</h1>
        <p class="subtitle">Платформа бронювання робочих місць у коворкінгу</p>
        <table>
          <thead>
            <tr>
              <th>ID</th><th>Робоче місце</th><th>Тип</th><th>Локація</th>
              <th>Місткість</th><th>Ціна</th><th>Статус</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </body>
      </html>
    `);
  } catch (error) {
    next(error);
  }
});

app.use((req, res) => res.status(404).json({ error: 'Ресурс не знайдено' }));

app.use((error, req, res, next) => {
  console.error(error);
  res.status(500).json({ error: 'Внутрішня помилка сервера' });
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
