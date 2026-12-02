import { Op } from 'sequelize';
import bcrypt from 'bcryptjs';
import {
  Location,
  WorkspaceType,
  Amenity,
  Workspace,
  WorkspaceAmenity,
  User,
  Booking,
  Payment,
  Review
} from '../models/index.js';

const ROLE_OPTIONS = [
  { value: 'admin', label: 'Адміністратор' },
  { value: 'manager', label: 'Менеджер локації' },
  { value: 'visitor', label: 'Відвідувач' }
];

const WORKSPACE_STATUS_OPTIONS = [
  { value: 'available', label: 'Доступне' },
  { value: 'maintenance', label: 'На обслуговуванні' },
  { value: 'hidden', label: 'Приховане' }
];

const BOOKING_STATUS_OPTIONS = [
  { value: 'pending', label: 'Очікує підтвердження' },
  { value: 'confirmed', label: 'Підтверджено' },
  { value: 'cancelled', label: 'Скасовано' },
  { value: 'completed', label: 'Завершено' }
];

const PAYMENT_METHOD_OPTIONS = [
  { value: 'card', label: 'Картка' },
  { value: 'cash', label: 'Готівка' },
  { value: 'invoice', label: 'Рахунок' }
];

const PAYMENT_STATUS_OPTIONS = [
  { value: 'pending', label: 'Очікує оплати' },
  { value: 'paid', label: 'Оплачено' },
  { value: 'refunded', label: 'Повернено' }
];

const RATING_OPTIONS = [1, 2, 3, 4, 5].map((value) => ({
  value: String(value),
  label: `${value} — ${'★'.repeat(value)}${'☆'.repeat(5 - value)}`
}));

async function isDuplicate(model, field, value, idField, id, extra = {}) {
  if (value === null || value === undefined || value === '') return false;
  const where = { ...extra, [field]: { [Op.iLike]: String(value) } };
  if (id) where[idField] = { [Op.ne]: id };
  return Boolean(await model.findOne({ where }));
}

export const resources = {
  locations: {
    roles: ['admin'],
    key: 'locations',
    model: Location,
    idField: 'LocationID',
    labelField: 'Name',
    title: 'Локації',
    singular: 'локацію',
    description: 'Філії коворкінгу, адреси та контакти',
    icon: '◆',
    order: [['LocationID', 'ASC']],
    listColumns: [
      { field: 'LocationID', label: 'ID', type: 'id' },
      { field: 'Name', label: 'Назва' },
      { field: 'City', label: 'Місто' },
      { field: 'Address', label: 'Адреса' },
      { field: 'Phone', label: 'Телефон' },
      { field: 'IsActive', label: 'Активна', type: 'boolean' }
    ],
    fields: [
      { name: 'Name', label: 'Назва локації', type: 'text', rules: ['required', 'len:3,150'] },
      { name: 'City', label: 'Місто', type: 'text', rules: ['required', 'len:2,100'] },
      { name: 'Address', label: 'Адреса', type: 'text', rules: ['required', 'len:5,255'] },
      { name: 'Phone', label: 'Телефон', type: 'text', rules: ['phone'], help: 'Формат: +380441234567' },
      { name: 'Description', label: 'Опис', type: 'textarea', rules: ['len:0,1000'], full: true },
      { name: 'IsActive', label: 'Локація активна', type: 'checkbox', help: 'Неактивні локації не показуються відвідувачам' }
    ],
    defaults: { IsActive: true },
    async beforeDelete(instance) {
      const count = await Workspace.count({ where: { LocationID: instance.LocationID } });
      if (count > 0) {
        return `Неможливо видалити локацію: до неї прив’язано робочих місць — ${count}.`;
      }
      return null;
    }
  },

  'workspace-types': {
    roles: ['admin'],
    key: 'workspace-types',
    model: WorkspaceType,
    idField: 'TypeID',
    labelField: 'TypeName',
    title: 'Типи просторів',
    singular: 'тип простору',
    description: 'Класифікація робочих місць',
    icon: '▣',
    order: [['TypeID', 'ASC']],
    listColumns: [
      { field: 'TypeID', label: 'ID', type: 'id' },
      { field: 'TypeName', label: 'Назва' },
      { field: 'Description', label: 'Опис' }
    ],
    fields: [
      { name: 'TypeName', label: 'Назва типу', type: 'text', rules: ['required', 'len:2,100'] },
      { name: 'Description', label: 'Опис', type: 'textarea', rules: ['len:0,255'], full: true }
    ],
    async validate(values, { id }) {
      const errors = {};
      if (await isDuplicate(WorkspaceType, 'TypeName', values.TypeName, 'TypeID', id)) {
        errors.TypeName = 'Тип простору з такою назвою вже існує';
      }
      return errors;
    },
    async beforeDelete(instance) {
      const count = await Workspace.count({ where: { TypeID: instance.TypeID } });
      if (count > 0) {
        return `Неможливо видалити тип: він використовується у ${count} робочих місцях.`;
      }
      return null;
    }
  },

  amenities: {
    roles: ['admin'],
    key: 'amenities',
    model: Amenity,
    idField: 'AmenityID',
    labelField: 'AmenityName',
    title: 'Зручності',
    singular: 'зручність',
    description: 'Оснащення, яке можна додати простору',
    icon: '✦',
    order: [['AmenityID', 'ASC']],
    listColumns: [
      { field: 'AmenityID', label: 'ID', type: 'id' },
      { field: 'AmenityName', label: 'Назва' },
      { field: 'Description', label: 'Опис' }
    ],
    fields: [
      { name: 'AmenityName', label: 'Назва зручності', type: 'text', rules: ['required', 'len:2,100'] },
      { name: 'Description', label: 'Опис', type: 'textarea', rules: ['len:0,255'], full: true }
    ],
    async validate(values, { id }) {
      const errors = {};
      if (await isDuplicate(Amenity, 'AmenityName', values.AmenityName, 'AmenityID', id)) {
        errors.AmenityName = 'Така зручність уже є в довіднику';
      }
      return errors;
    },
    async beforeDelete(instance) {
      const count = await WorkspaceAmenity.count({ where: { AmenityID: instance.AmenityID } });
      if (count > 0) {
        return `Неможливо видалити зручність: вона призначена ${count} робочим місцям.`;
      }
      return null;
    }
  },

  workspaces: {
    key: 'workspaces',
    model: Workspace,
    idField: 'WorkspaceID',
    labelField: 'Name',
    title: 'Робочі місця',
    singular: 'робоче місце',
    description: 'Простори, доступні для бронювання',
    icon: '▤',
    order: [['WorkspaceID', 'ASC']],
    listColumns: [
      { field: 'WorkspaceID', label: 'ID', type: 'id' },
      { field: 'Name', label: 'Назва' },
      { field: 'LocationID', label: 'Локація', ref: 'locations' },
      { field: 'TypeID', label: 'Тип', ref: 'workspace-types' },
      { field: 'Capacity', label: 'Місць', type: 'number' },
      { field: 'PricePerHour', label: 'Ціна/год', type: 'money' },
      { field: 'Status', label: 'Статус', type: 'status' }
    ],
    fields: [
      { name: 'Name', label: 'Назва простору', type: 'text', rules: ['required', 'len:3,150'] },
      {
        name: 'LocationID',
        label: 'Локація',
        type: 'select',
        rules: ['required', 'int'],
        options: async ({ user } = {}) => {
          const where = user && user.Role === 'manager' ? { LocationID: user.LocationID } : {};
          const items = await Location.findAll({ where, order: [['Name', 'ASC']] });
          return items.map((item) => ({ value: String(item.LocationID), label: `${item.Name} (${item.City})` }));
        }
      },
      {
        name: 'TypeID',
        label: 'Тип простору',
        type: 'select',
        rules: ['required', 'int'],
        options: async () => {
          const items = await WorkspaceType.findAll({ order: [['TypeName', 'ASC']] });
          return items.map((item) => ({ value: String(item.TypeID), label: item.TypeName }));
        }
      },
      { name: 'Capacity', label: 'Місткість, осіб', type: 'number', rules: ['required', 'int', 'min:1', 'max:100'] },
      { name: 'PricePerHour', label: 'Ціна за годину, грн', type: 'number', rules: ['required', 'num', 'min:0', 'max:100000'] },
      {
        name: 'Status',
        label: 'Статус',
        type: 'select',
        rules: ['required', 'in:available|maintenance|hidden'],
        options: WORKSPACE_STATUS_OPTIONS
      },
      { name: 'Description', label: 'Опис', type: 'textarea', rules: ['len:0,2000'], full: true },
      {
        name: 'AmenityIDs',
        label: 'Зручності',
        type: 'multiselect',
        full: true,
        help: 'Позначте все, що доступно на цьому просторі',
        options: async () => {
          const items = await Amenity.findAll({ order: [['AmenityName', 'ASC']] });
          return items.map((item) => ({ value: String(item.AmenityID), label: item.AmenityName }));
        }
      }
    ],
    defaults: { Status: 'available', Capacity: 4, PricePerHour: 100 },
    async defaultsFor(user) {
      return user && user.Role === 'manager' ? { LocationID: user.LocationID } : {};
    },
    async prepareForUser(values, user) {
      if (user && user.Role === 'manager') {
        values.LocationID = user.LocationID;
      }
    },
    async scopeWhere(user) {
      return user && user.Role === 'manager' ? { LocationID: user.LocationID } : {};
    },
    async canManage(user, instance) {
      return user.Role === 'admin' || Number(instance.LocationID) === Number(user.LocationID);
    },
    async beforeDelete(instance) {
      const count = await Booking.count({ where: { WorkspaceID: instance.WorkspaceID } });
      if (count > 0) {
        return `Неможливо видалити простір: для нього є ${count} бронювань.`;
      }
      return null;
    },
    async validate(values, { id }) {
      const errors = {};
      if (values.LocationID && !(await Location.findByPk(values.LocationID))) {
        errors.LocationID = 'Обраної локації не існує';
      }
      if (values.TypeID && !(await WorkspaceType.findByPk(values.TypeID))) {
        errors.TypeID = 'Обраного типу не існує';
      }
      if (await isDuplicate(Workspace, 'Name', values.Name, 'WorkspaceID', id, { LocationID: values.LocationID })) {
        errors.Name = 'У цій локації вже є простір із такою назвою';
      }
      return errors;
    },
    async loadExtra(instance) {
      const amenities = await instance.getAmenities();
      return { AmenityIDs: amenities.map((item) => item.AmenityID) };
    },
    async afterSave(instance, values) {
      await instance.setAmenities(values.AmenityIDs || []);
    }
  },

  users: {
    roles: ['admin'],
    key: 'users',
    model: User,
    idField: 'UserID',
    labelField: 'FullName',
    title: 'Користувачі',
    singular: 'користувача',
    description: 'Облікові записи, ролі та доступи',
    icon: '●',
    order: [['UserID', 'ASC']],
    listColumns: [
      { field: 'UserID', label: 'ID', type: 'id' },
      { field: 'FullName', label: 'ПІБ' },
      { field: 'Email', label: 'Email' },
      { field: 'Role', label: 'Роль', type: 'role' },
      { field: 'LocationID', label: 'Локація', ref: 'locations' },
      { field: 'Phone', label: 'Телефон' }
    ],
    fields: [
      { name: 'FullName', label: 'ПІБ', type: 'text', rules: ['required', 'len:5,255'] },
      { name: 'Email', label: 'Email', type: 'email', rules: ['required', 'email'] },
      { name: 'Password', label: 'Пароль', type: 'password', help: 'Мінімум 8 символів; під час редагування залиште порожнім, щоб не змінювати', redisplay: false },
      { name: 'Role', label: 'Роль', type: 'select', rules: ['required', 'in:admin|manager|visitor'], options: ROLE_OPTIONS },
      {
        name: 'LocationID',
        label: 'Локація менеджера',
        type: 'select',
        help: 'Обов’язково для ролі «Менеджер»',
        options: async () => {
          const items = await Location.findAll({ order: [['Name', 'ASC']] });
          return [{ value: '', label: '— не призначено —' }, ...items.map((item) => ({ value: String(item.LocationID), label: item.Name }))];
        }
      },
      { name: 'Phone', label: 'Телефон', type: 'text', rules: ['phone'] }
    ],
    defaults: { Role: 'visitor' },
    async validate(values, { id }) {
      const errors = {};
      if (await isDuplicate(User, 'Email', values.Email, 'UserID', id)) {
        errors.Email = 'Користувач із такою поштою вже зареєстрований';
      }
      if (values.Role === 'manager' && !values.LocationID) {
        errors.LocationID = 'Для менеджера потрібно вказати локацію';
      }
      if (!id && !values.Password) {
        errors.Password = 'Пароль є обов’язковим для нового користувача';
      }
      if (values.Password && String(values.Password).length < 8) {
        errors.Password = 'Пароль має містити щонайменше 8 символів';
      }
      return errors;
    },
    async beforeSave(modelValues, values) {
      if (values.Password) {
        modelValues.PasswordHash = await bcrypt.hash(values.Password, 10);
      }
      if (values.Role !== 'manager') {
        modelValues.LocationID = null;
      }
      return modelValues;
    },
    async beforeDelete(instance, user) {
      if (instance.UserID === user.UserID) {
        return 'Не можна видалити власний обліковий запис.';
      }
      const count = await Booking.count({ where: { UserID: instance.UserID } });
      if (count > 0) {
        return `Неможливо видалити користувача: у нього є ${count} бронювань.`;
      }
      return null;
    }
  },

  bookings: {
    key: 'bookings',
    model: Booking,
    idField: 'BookingID',
    labelField: 'BookingID',
    title: 'Бронювання',
    singular: 'бронювання',
    description: 'Замовлення просторів відвідувачами',
    icon: '▦',
    order: [['StartTime', 'DESC']],
    listColumns: [
      { field: 'BookingID', label: '№', type: 'id' },
      { field: 'UserID', label: 'Відвідувач', ref: 'users' },
      { field: 'WorkspaceID', label: 'Простір', ref: 'workspaces' },
      { field: 'StartTime', label: 'Початок', type: 'datetime' },
      { field: 'EndTime', label: 'Завершення', type: 'datetime' },
      { field: 'Status', label: 'Статус', type: 'status' },
      { field: 'TotalPrice', label: 'Сума', type: 'money' }
    ],
    fields: [
      {
        name: 'UserID',
        label: 'Відвідувач',
        type: 'select',
        rules: ['required', 'int'],
        options: async () => {
          const items = await User.findAll({ order: [['FullName', 'ASC']] });
          return items.map((item) => ({ value: String(item.UserID), label: `${item.FullName} (${item.Email})` }));
        }
      },
      {
        name: 'WorkspaceID',
        label: 'Робоче місце',
        type: 'select',
        rules: ['required', 'int'],
        options: async ({ user } = {}) => {
          const where = user && user.Role === 'manager' ? { LocationID: user.LocationID } : {};
          const items = await Workspace.findAll({
            where,
            include: [{ model: Location, as: 'Location' }],
            order: [['Name', 'ASC']]
          });
          return items.map((item) => ({
            value: String(item.WorkspaceID),
            label: `${item.Name} — ${item.Location ? item.Location.Name : 'без локації'}`
          }));
        }
      },
      { name: 'StartTime', label: 'Початок', type: 'datetime-local', rules: ['required', 'date'] },
      { name: 'EndTime', label: 'Завершення', type: 'datetime-local', rules: ['required', 'date'] },
      {
        name: 'Status',
        label: 'Статус',
        type: 'select',
        rules: ['required', 'in:pending|confirmed|cancelled|completed'],
        options: BOOKING_STATUS_OPTIONS
      },
      { name: 'Comment', label: 'Коментар', type: 'textarea', rules: ['len:0,1000'], full: true }
    ],
    defaults: { Status: 'pending' },
    async scopeWhere(user) {
      if (!user || user.Role !== 'manager') return {};
      const workspaces = await Workspace.findAll({
        where: { LocationID: user.LocationID },
        attributes: ['WorkspaceID']
      });
      return { WorkspaceID: { [Op.in]: workspaces.map((item) => item.WorkspaceID) } };
    },
    async canManage(user, instance) {
      if (user.Role === 'admin') return true;
      const workspace = await Workspace.findByPk(instance.WorkspaceID);
      return Boolean(workspace) && Number(workspace.LocationID) === Number(user.LocationID);
    },
    async validate(values, { id, user }) {
      const errors = {};

      if (values.StartTime && values.EndTime) {
        const start = new Date(values.StartTime);
        const end = new Date(values.EndTime);
        if (end <= start) {
          errors.EndTime = 'Час завершення має бути пізніше часу початку';
        } else {
          const workspace = await Workspace.findByPk(values.WorkspaceID);
          if (!workspace) {
            errors.WorkspaceID = 'Обраного робочого місця не існує';
          } else if (user && user.Role === 'manager' && Number(workspace.LocationID) !== Number(user.LocationID)) {
            errors.WorkspaceID = 'Менеджер може бронювати лише простори своєї локації';
          } else {
            const conflict = await Booking.findOne({
              where: {
                WorkspaceID: values.WorkspaceID,
                ...(id ? { BookingID: { [Op.ne]: id } } : {}),
                Status: { [Op.in]: ['pending', 'confirmed'] },
                StartTime: { [Op.lt]: end },
                EndTime: { [Op.gt]: start }
              }
            });
            if (conflict) {
              errors.StartTime = 'Цей простір уже заброньовано на обраний проміжок часу';
            }
          }
        }
      }

      if (values.UserID && !(await User.findByPk(values.UserID))) {
        errors.UserID = 'Обраного користувача не існує';
      }

      return errors;
    },
    async beforeSave(modelValues, values) {
      if (modelValues.WorkspaceID && modelValues.StartTime && modelValues.EndTime) {
        const workspace = await Workspace.findByPk(modelValues.WorkspaceID);
        const hours = (new Date(modelValues.EndTime) - new Date(modelValues.StartTime)) / 3600000;
        if (workspace && hours > 0) {
          modelValues.TotalPrice = Math.round(hours * Number(workspace.PricePerHour) * 100) / 100;
        }
      }
      return modelValues;
    }
  },

  payments: {
    roles: ['admin'],
    key: 'payments',
    model: Payment,
    idField: 'PaymentID',
    labelField: 'PaymentID',
    title: 'Оплати',
    singular: 'оплату',
    description: 'Рахунки та статуси оплати бронювань',
    icon: '₴',
    order: [['PaymentID', 'ASC']],
    listColumns: [
      { field: 'PaymentID', label: 'ID', type: 'id' },
      { field: 'BookingID', label: 'Бронювання', ref: 'bookings', prefix: '#' },
      { field: 'Amount', label: 'Сума', type: 'money' },
      { field: 'Method', label: 'Спосіб', type: 'status' },
      { field: 'Status', label: 'Статус', type: 'status' },
      { field: 'PaidAt', label: 'Сплачено', type: 'datetime' }
    ],
    fields: [
      {
        name: 'BookingID',
        label: 'Бронювання',
        type: 'select',
        rules: ['required', 'int'],
        options: async () => {
          const items = await Booking.findAll({
            include: [
              { model: User, as: 'User' },
              { model: Workspace, as: 'Workspace' }
            ],
            order: [['StartTime', 'DESC']]
          });
          return items.map((item) => ({
            value: String(item.BookingID),
            label: `#${item.BookingID} — ${item.User ? item.User.FullName : '—'}, ${item.Workspace ? item.Workspace.Name : '—'}`
          }));
        }
      },
      { name: 'Amount', label: 'Сума, грн', type: 'number', rules: ['required', 'num', 'min:0.01', 'max:1000000'] },
      { name: 'Method', label: 'Спосіб оплати', type: 'select', rules: ['required', 'in:card|cash|invoice'], options: PAYMENT_METHOD_OPTIONS },
      { name: 'Status', label: 'Статус', type: 'select', rules: ['required', 'in:pending|paid|refunded'], options: PAYMENT_STATUS_OPTIONS },
      { name: 'PaidAt', label: 'Дата оплати', type: 'datetime-local', help: 'Заповнюється автоматично для оплачених рахунків' }
    ],
    defaults: { Method: 'card', Status: 'pending' },
    async validate(values, { id }) {
      const errors = {};
      if (values.BookingID && !(await Booking.findByPk(values.BookingID))) {
        errors.BookingID = 'Обраного бронювання не існує';
      }
      if (values.BookingID) {
        const existing = await Payment.findOne({
          where: { BookingID: values.BookingID, ...(id ? { PaymentID: { [Op.ne]: id } } : {}) }
        });
        if (existing) {
          errors.BookingID = 'Для цього бронювання вже створено оплату';
        }
      }
      if (values.Status === 'paid' && !values.PaidAt) {
        // значення буде встановлене у beforeSave
      }
      return errors;
    },
    async beforeSave(modelValues, values) {
      if (modelValues.Status === 'paid' && !modelValues.PaidAt) {
        modelValues.PaidAt = new Date();
      }
      if (modelValues.Status !== 'paid' && !values.PaidAt) {
        modelValues.PaidAt = null;
      }
      return modelValues;
    }
  },

  reviews: {
    roles: ['admin'],
    key: 'reviews',
    model: Review,
    idField: 'ReviewID',
    labelField: 'ReviewID',
    title: 'Відгуки',
    singular: 'відгук',
    description: 'Оцінки та коментарі відвідувачів',
    icon: '★',
    order: [['CreatedAt', 'DESC']],
    listColumns: [
      { field: 'ReviewID', label: 'ID', type: 'id' },
      { field: 'UserID', label: 'Автор', ref: 'users' },
      { field: 'WorkspaceID', label: 'Простір', ref: 'workspaces' },
      { field: 'Rating', label: 'Оцінка', type: 'rating' },
      { field: 'Comment', label: 'Коментар' },
      { field: 'CreatedAt', label: 'Створено', type: 'date' }
    ],
    fields: [
      {
        name: 'UserID',
        label: 'Автор',
        type: 'select',
        rules: ['required', 'int'],
        options: async () => {
          const items = await User.findAll({ order: [['FullName', 'ASC']] });
          return items.map((item) => ({ value: String(item.UserID), label: `${item.FullName} (${item.Email})` }));
        }
      },
      {
        name: 'WorkspaceID',
        label: 'Робоче місце',
        type: 'select',
        rules: ['required', 'int'],
        options: async () => {
          const items = await Workspace.findAll({ order: [['Name', 'ASC']] });
          return items.map((item) => ({ value: String(item.WorkspaceID), label: item.Name }));
        }
      },
      {
        name: 'Rating',
        label: 'Оцінка',
        type: 'select',
        rules: ['required', 'int', 'min:1', 'max:5'],
        options: RATING_OPTIONS
      },
      { name: 'Comment', label: 'Коментар', type: 'textarea', rules: ['len:0,1000'], full: true }
    ],
    defaults: { Rating: '5' },
    async validate(values, { id }) {
      const errors = {};
      const existing = await Review.findOne({
        where: {
          UserID: values.UserID,
          WorkspaceID: values.WorkspaceID,
          ...(id ? { ReviewID: { [Op.ne]: id } } : {})
        }
      });
      if (existing) {
        errors.WorkspaceID = 'Цей користувач уже залишив відгук про цей простір';
      }
      return errors;
    }
  }
};

export const resourceList = Object.values(resources);

export function getResource(key) {
  return resources[key] || null;
}
