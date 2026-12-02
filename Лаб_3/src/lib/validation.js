/*
 * Серверна валідація форм.
 * Жодне поле у шаблонах не має HTML-атрибута required — усі перевірки
 * виконуються на сервері та повертають зрозумілі повідомлення українською.
 */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_RE = /^\+?[\d\s()\-]{7,20}$/;

export function isEmpty(value) {
  return value === null || value === undefined || value === '' ||
    (Array.isArray(value) && value.length === 0);
}

function checkRule(rule, value, label) {
  if (rule === 'required') {
    return isEmpty(value) ? `${label}: поле є обов’язковим` : null;
  }

  // Для необов’язкових полів решта перевірок застосовується лише до заповненого значення
  if (isEmpty(value)) return null;

  const [name, arg] = rule.split(':');

  switch (name) {
    case 'len': {
      const [min, max] = arg.split(',').map(Number);
      const length = String(value).trim().length;
      if (length < min) return `${label}: мінімальна довжина — ${min} символів`;
      if (max && length > max) return `${label}: максимальна довжина — ${max} символів`;
      return null;
    }
    case 'min':
      return Number(value) < Number(arg) ? `${label}: значення не може бути меншим за ${arg}` : null;
    case 'max':
      return Number(value) > Number(arg) ? `${label}: значення не може бути більшим за ${arg}` : null;
    case 'int':
      return Number.isInteger(Number(value)) ? null : `${label}: введіть ціле число`;
    case 'num':
      return Number.isFinite(Number(value)) ? null : `${label}: введіть число`;
    case 'email':
      return EMAIL_RE.test(String(value).trim()) ? null : `${label}: некоректна адреса електронної пошти`;
    case 'phone':
      return PHONE_RE.test(String(value).trim()) ? null : `${label}: некоректний формат телефону`;
    case 'in': {
      const allowed = arg.split('|');
      return allowed.includes(String(value)) ? null : `${label}: недопустиме значення`;
    }
    case 'date': {
      const date = value instanceof Date ? value : new Date(value);
      return Number.isNaN(date.getTime()) ? `${label}: некоректна дата` : null;
    }
    default:
      return null;
  }
}

export function validateValues(fields, values) {
  const errors = {};

  for (const field of fields) {
    for (const rule of field.rules || []) {
      const message = checkRule(rule, values[field.name], field.label);
      if (message) {
        errors[field.name] = message;
        break;
      }
    }
  }

  return errors;
}

/*
 * Перетворює дані з тіла запиту у значення, придатні для моделі.
 * Порожні необов’язкові рядки стають null, числа — Number, дати — Date.
 */
export function normalizeValues(fields, body) {
  const values = {};

  for (const field of fields) {
    const raw = body[field.name];

    if (field.type === 'checkbox') {
      values[field.name] = raw === 'on' || raw === 'true' || raw === true;
      continue;
    }

    if (field.type === 'multiselect') {
      if (Array.isArray(raw)) {
        values[field.name] = raw.map((item) => Number(item)).filter((item) => Number.isInteger(item));
      } else if (raw !== undefined && raw !== '') {
        values[field.name] = [Number(raw)].filter((item) => Number.isInteger(item));
      } else {
        values[field.name] = [];
      }
      continue;
    }

    if (raw === undefined || raw === null) {
      values[field.name] = null;
      continue;
    }

    const text = String(raw).trim();
    if (text === '') {
      values[field.name] = null;
      continue;
    }

    switch (field.type) {
      case 'number':
        values[field.name] = Number(text);
        break;
      case 'date':
      case 'datetime-local': {
        const date = new Date(text);
        values[field.name] = Number.isNaN(date.getTime()) ? text : date;
        break;
      }
      default:
        values[field.name] = text;
    }
  }

  return values;
}

export function hasErrors(errors) {
  return Object.keys(errors).length > 0;
}
