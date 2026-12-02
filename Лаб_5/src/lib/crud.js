import { Op } from 'sequelize';
import { resources, getResource } from '../config/resources.js';
import { requireRole } from '../middleware/auth.js';
import { normalizeValues, validateValues, hasErrors } from './validation.js';
import { toPlain, toPlainList } from '../utils/helpers.js';

/*
 * Універсальний CRUD-контролер для довідників.
 * Опис ресурсу (поля, правила, зв’язки) міститься у config/resources.js,
 * тому всі таблиці редагуються через однакові контролери та шаблони.
 */

function pad(value) {
  return String(value).padStart(2, '0');
}

function formatForInput(value, type) {
  if (value === null || value === undefined || value === '') return '';
  if (type === 'datetime-local') {
    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
  }
  if (type === 'date') {
    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  }
  return value;
}

async function buildFormFields(resource, values, user) {
  return Promise.all(
    resource.fields.map(async (field) => {
      const rawOptions = typeof field.options === 'function' ? await field.options({ user }) : field.options || [];
      const options = rawOptions.map((option) => ({ value: String(option.value), label: option.label }));
      const value = values[field.name];
      const selected = Array.isArray(value) ? value.map(String) : [];

      return {
        ...field,
        options,
        value: field.redisplay === false ? '' : formatForInput(value, field.type),
        selectedValue: value === null || value === undefined ? '' : String(value),
        selected
      };
    })
  );
}

async function loadLookups(resource) {
  const lookups = {};
  const refs = [...new Set((resource.listColumns || []).filter((column) => column.ref).map((column) => column.ref))];

  await Promise.all(
    refs.map(async (key) => {
      const ref = getResource(key);
      if (!ref) return;
      const items = await ref.model.findAll({ attributes: [ref.idField, ref.labelField] });
      lookups[key] = Object.fromEntries(items.map((item) => [String(item[ref.idField]), item[ref.labelField]]));
    })
  );

  return lookups;
}

async function renderForm(req, res, resource, { mode, item, values, errors = {}, status = 200 }) {
  const fields = await buildFormFields(resource, values, req.user);
  const id = item ? item[resource.idField] : null;

  return res.status(status).render('admin/form.njk', {
    title: `${mode === 'create' ? 'Новий запис' : 'Редагування'} — ${resource.title}`,
    resource,
    fields,
    errors,
    item,
    mode,
    formAction: mode === 'create'
      ? `/admin/${resource.key}`
      : `/admin/${resource.key}/${id}?_method=PUT`,
    cancelUrl: `/admin/${resource.key}`
  });
}

export function createCrudController(resource) {
  return {
    async list(req, res, next) {
      try {
        const where = resource.scopeWhere ? await resource.scopeWhere(req.user) : {};
        const items = toPlainList(
          await resource.model.findAll({ where, order: resource.order || [] })
        );
        const lookups = await loadLookups(resource);

        res.render('admin/list.njk', {
          title: `${resource.title} — Адміністрування`,
          resource,
          columns: resource.listColumns,
          items,
          lookups
        });
      } catch (error) {
        next(error);
      }
    },

    async newForm(req, res, next) {
      try {
        const values = { ...(resource.defaults || {}) };
        if (resource.defaultsFor) {
          Object.assign(values, await resource.defaultsFor(req.user));
        }
        for (const field of resource.fields) {
          if (!(field.name in values)) {
            values[field.name] = field.type === 'checkbox' ? false : field.type === 'multiselect' ? [] : null;
          }
        }
        await renderForm(req, res, resource, { mode: 'create', item: null, values });
      } catch (error) {
        next(error);
      }
    },

    async create(req, res, next) {
      try {
        const values = normalizeValues(resource.fields, req.body);
        if (resource.prepareForUser) {
          await resource.prepareForUser(values, req.user, 'create');
        }
        const errors = {
          ...validateValues(resource.fields, values),
          ...(resource.validate ? await resource.validate(values, { id: null, mode: 'create', user: req.user }) : {})
        };

        if (hasErrors(errors)) {
          return renderForm(req, res, resource, { mode: 'create', item: null, values, errors, status: 422 });
        }

        const modelValues = {};
        for (const field of resource.fields) {
          if (Object.prototype.hasOwnProperty.call(resource.model.rawAttributes, field.name)) {
            modelValues[field.name] = values[field.name];
          }
        }

        const prepared = resource.beforeSave
          ? await resource.beforeSave(modelValues, values, { id: null, mode: 'create', req, user: req.user })
          : modelValues;

        const instance = await resource.model.create(prepared);

        if (resource.afterSave) {
          await resource.afterSave(instance, values, { id: null, mode: 'create', req, user: req.user });
        }

        req.flash('success', `${resource.title}: запис успішно створено.`);
        return res.redirect(`/admin/${resource.key}`);
      } catch (error) {
        next(error);
      }
    },

    async editForm(req, res, next) {
      try {
        const instance = await resource.model.findByPk(req.params.id);
        if (!instance) {
          return res.status(404).render('errors/404.njk', { title: 'Запис не знайдено' });
        }
        if (resource.canManage && !(await resource.canManage(req.user, instance))) {
          return res.status(403).render('errors/403.njk', { title: 'Доступ заборонено — WorkNest' });
        }

        const values = { ...toPlain(instance) };
        if (resource.loadExtra) {
          Object.assign(values, await resource.loadExtra(instance));
        }

        await renderForm(req, res, resource, { mode: 'edit', item: toPlain(instance), values });
      } catch (error) {
        next(error);
      }
    },

    async update(req, res, next) {
      try {
        const instance = await resource.model.findByPk(req.params.id);
        if (!instance) {
          return res.status(404).render('errors/404.njk', { title: 'Запис не знайдено' });
        }
        if (resource.canManage && !(await resource.canManage(req.user, instance))) {
          return res.status(403).render('errors/403.njk', { title: 'Доступ заборонено — WorkNest' });
        }

        const values = normalizeValues(resource.fields, req.body);
        if (resource.prepareForUser) {
          await resource.prepareForUser(values, req.user, 'edit');
        }
        const errors = {
          ...validateValues(resource.fields, values),
          ...(resource.validate ? await resource.validate(values, { id: req.params.id, mode: 'edit', user: req.user }) : {})
        };

        if (hasErrors(errors)) {
          return renderForm(req, res, resource, {
            mode: 'edit',
            item: toPlain(instance),
            values,
            errors,
            status: 422
          });
        }

        const modelValues = {};
        for (const field of resource.fields) {
          if (Object.prototype.hasOwnProperty.call(resource.model.rawAttributes, field.name)) {
            modelValues[field.name] = values[field.name];
          }
        }

        const prepared = resource.beforeSave
          ? await resource.beforeSave(modelValues, values, { id: req.params.id, mode: 'edit', req, user: req.user })
          : modelValues;

        await instance.update(prepared);

        if (resource.afterSave) {
          await resource.afterSave(instance, values, { id: req.params.id, mode: 'edit', req, user: req.user });
        }

        req.flash('success', `${resource.title}: зміни збережено.`);
        return res.redirect(`/admin/${resource.key}`);
      } catch (error) {
        next(error);
      }
    },

    async remove(req, res, next) {
      try {
        const instance = await resource.model.findByPk(req.params.id);
        if (!instance) {
          req.flash('error', 'Запис уже видалено або його не існує.');
          return res.redirect(`/admin/${resource.key}`);
        }
        if (resource.canManage && !(await resource.canManage(req.user, instance))) {
          return res.status(403).render('errors/403.njk', { title: 'Доступ заборонено — WorkNest' });
        }
        if (resource.beforeDelete) {
          const message = await resource.beforeDelete(instance, req.user);
          if (message) {
            req.flash('error', message);
            return res.redirect(`/admin/${resource.key}`);
          }
        }

        await instance.destroy();
        req.flash('success', `${resource.title}: запис видалено.`);
        return res.redirect(`/admin/${resource.key}`);
      } catch (error) {
        if (error.name === 'SequelizeForeignKeyConstraintError') {
          req.flash('error', 'Неможливо видалити запис: на нього посилаються інші дані.');
          return res.redirect(`/admin/${resource.key}`);
        }
        next(error);
      }
    }
  };
}

export function registerAdminRoutes(router) {
  for (const resource of Object.values(resources)) {
    const controller = createCrudController(resource);
    const guard = requireRole(...(resource.roles || ['admin', 'manager']));

    router.get(`/${resource.key}`, guard, controller.list);
    router.get(`/${resource.key}/new`, guard, controller.newForm);
    router.post(`/${resource.key}`, guard, controller.create);
    router.get(`/${resource.key}/:id/edit`, guard, controller.editForm);
    router.put(`/${resource.key}/:id`, guard, controller.update);
    router.post(`/${resource.key}/:id/delete`, guard, controller.remove);
  }
}
