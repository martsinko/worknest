import { Op } from 'sequelize';
import { resources } from '../../config/resources.js';
import { normalizeValues, validateValues, hasErrors } from '../../lib/validation.js';
import { toPlain, toPlainList } from '../../utils/helpers.js';
import { parseId, getPagination, sendValidationError } from '../../middleware/apiAuth.js';
import { Location, WorkspaceType, Amenity } from '../../models/index.js';

const includes = {
  workspaces: {
    list: [
      { model: Location, as: 'Location' },
      { model: WorkspaceType, as: 'Type' }
    ],
    detail: [
      { model: Location, as: 'Location' },
      { model: WorkspaceType, as: 'Type' },
      { model: Amenity, as: 'Amenities', through: { attributes: [] } }
    ]
  },
  users: {
    list: [{ model: Location, as: 'ManagerLocation' }],
    detail: [{ model: Location, as: 'ManagerLocation' }]
  }
};

function serialize(resource, instance) {
  const plain = toPlain(instance);
  delete plain.PasswordHash;
  return plain;
}

function applyFilters(resource, req, where) {
  const { q, status, location, type, minCapacity, role, method } = req.query;

  if (q && resource.labelField && resource.key !== 'bookings') {
    where[resource.labelField] = { [Op.iLike]: `%${String(q).trim()}%` };
  }
  if (status && resource.model.rawAttributes.Status) {
    where.Status = String(status);
  }
  if (method && resource.model.rawAttributes.Method) {
    where.Method = String(method);
  }
  if (role && resource.model.rawAttributes.Role) {
    where.Role = String(role);
  }
  if (resource.key === 'workspaces') {
    if (location && Number.isInteger(Number(location))) where.LocationID = Number(location);
    if (type && Number.isInteger(Number(type))) where.TypeID = Number(type);
    if (minCapacity && Number(minCapacity) > 0) where.Capacity = { [Op.gte]: Number(minCapacity) };
  }
}

export function createResourceApi(resource, options = {}) {
  const publicRead = Boolean(options.publicRead);
  const readRoles = options.readRoles || null;
  const writeRoles = options.writeRoles || resource.roles || ['admin', 'manager'];
  const includeList = (includes[resource.key] && includes[resource.key].list) || [];
  const includeDetail = (includes[resource.key] && includes[resource.key].detail) || includeList;

  async function readWhere(req) {
    if (!req.user) {
      if (!publicRead) return null;
      return { ...(options.publicWhere || {}) };
    }
    if (readRoles && !readRoles.includes(req.user.Role)) return null;
    if (options.scopeWhere) return options.scopeWhere(req.user);
    if (resource.scopeWhere) return resource.scopeWhere(req.user);
    return {};
  }

  async function canRead(req, instance) {
    if (!req.user) {
      if (!publicRead) return false;
      if (options.publicVisible && !options.publicVisible(instance)) return false;
      return true;
    }
    if (readRoles && !readRoles.includes(req.user.Role)) return false;
    if (options.canRead) return options.canRead(req.user, instance);
    if (resource.scopeWhere && req.user.Role === 'manager' && resource.canManage) {
      return resource.canManage(req.user, instance);
    }
    return true;
  }

  return {
    async list(req, res, next) {
      try {
        const where = await readWhere(req);
        if (where === null) {
          return res.status(publicRead ? 403 : 401).json({ error: 'Недостатньо прав для перегляду колекції' });
        }

        applyFilters(resource, req, where);
        const { page, limit, offset } = getPagination(req);

        const result = await resource.model.findAndCountAll({
          where,
          include: includeList,
          order: resource.order || [],
          limit,
          offset,
          distinct: true
        });

        return res.json({
          data: toPlainList(result.rows).map((row) => {
            delete row.PasswordHash;
            return row;
          }),
          meta: {
            page,
            limit,
            total: result.count,
            pages: Math.ceil(result.count / limit) || 1
          }
        });
      } catch (error) {
        next(error);
      }
    },

    async get(req, res, next) {
      try {
        const id = parseId(req.params.id);
        if (!id) return res.status(400).json({ error: 'Некоректний ідентифікатор' });

        const instance = await resource.model.findByPk(id, { include: includeDetail });
        if (!instance) return res.status(404).json({ error: 'Запис не знайдено' });
        if (!(await canRead(req, instance))) {
          return res.status(403).json({ error: 'Недостатньо прав для перегляду запису' });
        }

        return res.json({ data: serialize(resource, instance) });
      } catch (error) {
        next(error);
      }
    },

    async create(req, res, next) {
      try {
        if (!req.user) return res.status(401).json({ error: 'Потрібна авторизація' });
        if (!writeRoles.includes(req.user.Role)) {
          return res.status(403).json({ error: 'Недостатньо прав для створення запису' });
        }

        const values = normalizeValues(resource.fields, req.body);
        if (resource.prepareForUser) {
          await resource.prepareForUser(values, req.user, 'create');
        }

        const errors = {
          ...validateValues(resource.fields, values),
          ...(resource.validate ? await resource.validate(values, { id: null, mode: 'create', user: req.user }) : {})
        };
        if (hasErrors(errors)) return sendValidationError(res, errors);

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

        const fresh = await resource.model.findByPk(instance[resource.idField], { include: includeDetail });
        return res.status(201).json({ data: serialize(resource, fresh) });
      } catch (error) {
        if (error.name === 'SequelizeUniqueConstraintError') {
          return res.status(409).json({ error: 'Запис із такими унікальними полями вже існує' });
        }
        if (error.name === 'SequelizeForeignKeyConstraintError') {
          return res.status(409).json({ error: 'Порушено цілісність зв’язків' });
        }
        next(error);
      }
    },

    async update(req, res, next) {
      try {
        if (!req.user) return res.status(401).json({ error: 'Потрібна авторизація' });
        if (!writeRoles.includes(req.user.Role)) {
          return res.status(403).json({ error: 'Недостатньо прав для редагування запису' });
        }

        const id = parseId(req.params.id);
        const instance = id ? await resource.model.findByPk(id) : null;
        if (!instance) return res.status(404).json({ error: 'Запис не знайдено' });
        if (resource.canManage && !(await resource.canManage(req.user, instance))) {
          return res.status(403).json({ error: 'Недостатньо прав для редагування цього запису' });
        }

        const values = normalizeValues(resource.fields, req.body);
        if (resource.prepareForUser) {
          await resource.prepareForUser(values, req.user, 'edit');
        }

        const errors = {
          ...validateValues(resource.fields, values),
          ...(resource.validate ? await resource.validate(values, { id, mode: 'edit', user: req.user }) : {})
        };
        if (hasErrors(errors)) return sendValidationError(res, errors);

        const modelValues = {};
        for (const field of resource.fields) {
          if (Object.prototype.hasOwnProperty.call(resource.model.rawAttributes, field.name)) {
            modelValues[field.name] = values[field.name];
          }
        }

        const prepared = resource.beforeSave
          ? await resource.beforeSave(modelValues, values, { id, mode: 'edit', req, user: req.user })
          : modelValues;

        await instance.update(prepared);
        if (resource.afterSave) {
          await resource.afterSave(instance, values, { id, mode: 'edit', req, user: req.user });
        }

        const fresh = await resource.model.findByPk(id, { include: includeDetail });
        return res.json({ data: serialize(resource, fresh) });
      } catch (error) {
        if (error.name === 'SequelizeUniqueConstraintError') {
          return res.status(409).json({ error: 'Запис із такими унікальними полями вже існує' });
        }
        next(error);
      }
    },

    async remove(req, res, next) {
      try {
        if (!req.user) return res.status(401).json({ error: 'Потрібна авторизація' });
        if (!writeRoles.includes(req.user.Role)) {
          return res.status(403).json({ error: 'Недостатньо прав для видалення запису' });
        }

        const id = parseId(req.params.id);
        const instance = id ? await resource.model.findByPk(id) : null;
        if (!instance) return res.status(404).json({ error: 'Запис не знайдено' });
        if (resource.canManage && !(await resource.canManage(req.user, instance))) {
          return res.status(403).json({ error: 'Недостатньо прав для видалення цього запису' });
        }
        if (resource.beforeDelete) {
          const message = await resource.beforeDelete(instance, req.user);
          if (message) return res.status(409).json({ error: message });
        }

        await instance.destroy();
        return res.status(204).send();
      } catch (error) {
        next(error);
      }
    }
  };
}
