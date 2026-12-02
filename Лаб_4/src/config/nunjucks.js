import path from 'path';
import { fileURLToPath } from 'url';
import nunjucks from 'nunjucks';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const MONTHS = [
  'січня', 'лютого', 'березня', 'квітня', 'травня', 'червня',
  'липня', 'серпня', 'вересня', 'жовтня', 'листопада', 'грудня'
];

function pad(value) {
  return String(value).padStart(2, '0');
}

export function formatDate(value, withTime = false) {
  if (!value) return '—';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  const base = `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()}`;
  if (!withTime) return base;
  return `${base} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function formatDateLong(value) {
  if (!value) return '—';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

export const STATUS_LABELS = {
  available: 'Доступне',
  maintenance: 'На обслуговуванні',
  hidden: 'Приховане',
  pending: 'Очікує',
  confirmed: 'Підтверджено',
  cancelled: 'Скасовано',
  completed: 'Завершено',
  paid: 'Оплачено',
  refunded: 'Повернено',
  card: 'Картка',
  cash: 'Готівка',
  invoice: 'Рахунок',
  admin: 'Адміністратор',
  manager: 'Менеджер',
  visitor: 'Відвідувач'
};

export function configureNunjucks(app) {
  const env = nunjucks.configure(path.join(__dirname, '..', 'views'), {
    express: app,
    autoescape: true,
    watch: false,
    noCache: process.env.NODE_ENV !== 'production'
  });

  env.addFilter('money', (value) => `${Number(value || 0).toFixed(2)} грн`);
  env.addFilter('date', (value) => formatDate(value));
  env.addFilter('datetime', (value) => formatDate(value, true));
  env.addFilter('dateLong', (value) => formatDateLong(value));
  env.addFilter('statusLabel', (value) => STATUS_LABELS[value] || value || '—');
  env.addFilter('initial', (value) => (value || '?').trim().charAt(0).toUpperCase());
  env.addFilter('firstName', (value) => String(value || '').trim().split(/\s+/)[0] || '');
  env.addFilter('stars', (value) => {
    const rating = Math.round(Number(value) || 0);
    return '★★★★★'.slice(0, rating) + '☆☆☆☆☆'.slice(0, 5 - rating);
  });

  env.addGlobal('currentYear', new Date().getFullYear());
  env.addGlobal('statusLabels', STATUS_LABELS);

  return env;
}
