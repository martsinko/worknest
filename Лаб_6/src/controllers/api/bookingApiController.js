import { Op } from 'sequelize';
import { Booking, User, Workspace, Location, Payment } from '../../models/index.js';
import { resources } from '../../config/resources.js';
import { normalizeValues, validateValues, hasErrors } from '../../lib/validation.js';
import { toPlain } from '../../utils/helpers.js';
import { parseId, getPagination, sendValidationError } from '../../middleware/apiAuth.js';

const resource = resources.bookings;

const bookingInclude = [
  { model: User, as: 'User', attributes: ['UserID', 'FullName', 'Email'] },
  {
    model: Workspace,
    as: 'Workspace',
    include: [{ model: Location, as: 'Location', attributes: ['LocationID', 'Name', 'City'] }]
  },
  { model: Payment, as: 'Payment' }
];

async function managerWorkspaceIds(user) {
  const workspaces = await Workspace.findAll({
    where: { LocationID: user.LocationID },
    attributes: ['WorkspaceID']
  });
  return workspaces.map((item) => item.WorkspaceID);
}

async function canAccessBooking(user, booking) {
  if (user.Role === 'admin') return true;
  if (user.Role === 'visitor') return booking.UserID === user.UserID;

  if (user.Role === 'manager') {
    const workspace = await Workspace.findByPk(booking.WorkspaceID);
    return Boolean(workspace) && Number(workspace.LocationID) === Number(user.LocationID);
  }

  return false;
}

function serialize(booking) {
  return toPlain(booking);
}

export async function list(req, res, next) {
  try {
    const where = {};

    if (req.user.Role === 'visitor') {
      where.UserID = req.user.UserID;
    } else if (req.user.Role === 'manager') {
      where.WorkspaceID = { [Op.in]: await managerWorkspaceIds(req.user) };
    }

    if (req.query.status && ['pending', 'confirmed', 'cancelled', 'completed'].includes(req.query.status)) {
      where.Status = req.query.status;
    }
    if (req.query.workspace && Number.isInteger(Number(req.query.workspace))) {
      where.WorkspaceID = Number(req.query.workspace);
    }
    if (req.query.user && Number.isInteger(Number(req.query.user)) && req.user.Role !== 'visitor') {
      where.UserID = Number(req.query.user);
    }
    if (req.query.from || req.query.to) {
      where.StartTime = {};
      if (req.query.from) where.StartTime[Op.gte] = new Date(req.query.from);
      if (req.query.to) where.StartTime[Op.lte] = new Date(req.query.to);
    }

    const { page, limit, offset } = getPagination(req);
    const result = await Booking.findAndCountAll({
      where,
      include: bookingInclude,
      order: [['StartTime', 'DESC']],
      limit,
      offset,
      distinct: true
    });

    return res.json({
      data: result.rows.map(serialize),
      meta: { page, limit, total: result.count, pages: Math.ceil(result.count / limit) || 1 }
    });
  } catch (error) {
    next(error);
  }
}

export async function get(req, res, next) {
  try {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: 'Некоректний ідентифікатор' });

    const booking = await Booking.findByPk(id, { include: bookingInclude });
    if (!booking) return res.status(404).json({ error: 'Бронювання не знайдено' });
    if (!(await canAccessBooking(req.user, booking))) {
      return res.status(403).json({ error: 'Недостатньо прав для перегляду цього бронювання' });
    }

    return res.json({ data: serialize(booking) });
  } catch (error) {
    next(error);
  }
}

export async function create(req, res, next) {
  try {
    const values = normalizeValues(resource.fields, req.body);

    if (req.user.Role === 'visitor') {
      values.UserID = req.user.UserID;
      values.Status = 'pending';
    }

    const workspace = values.WorkspaceID ? await Workspace.findByPk(values.WorkspaceID) : null;
    if (!workspace) {
      return sendValidationError(res, { WorkspaceID: 'Обраного робочого місця не існує' });
    }
    if (req.user.Role === 'visitor' && workspace.Status !== 'available') {
      return res.status(409).json({ error: 'Цей простір недоступний для бронювання' });
    }
    if (req.user.Role === 'manager' && Number(workspace.LocationID) !== Number(req.user.LocationID)) {
      return res.status(403).json({ error: 'Менеджер може створювати бронювання лише для своєї локації' });
    }

    const errors = {
      ...validateValues(resource.fields, values),
      ...(await resource.validate(values, { id: null, mode: 'create', user: req.user }))
    };
    if (hasErrors(errors)) return sendValidationError(res, errors);

    const modelValues = {};
    for (const field of resource.fields) {
      if (Object.prototype.hasOwnProperty.call(Booking.rawAttributes, field.name)) {
        modelValues[field.name] = values[field.name];
      }
    }

    const prepared = await resource.beforeSave(modelValues, values, {
      id: null,
      mode: 'create',
      req,
      user: req.user
    });

    const booking = await Booking.create(prepared);
    const fresh = await Booking.findByPk(booking.BookingID, { include: bookingInclude });

    return res.status(201).json({ data: serialize(fresh) });
  } catch (error) {
    if (error.name === 'SequelizeForeignKeyConstraintError') {
      return res.status(409).json({ error: 'Порушено цілісність зв’язків' });
    }
    next(error);
  }
}

export async function update(req, res, next) {
  try {
    const id = parseId(req.params.id);
    const booking = id ? await Booking.findByPk(id) : null;
    if (!booking) return res.status(404).json({ error: 'Бронювання не знайдено' });

    if (req.user.Role === 'visitor') {
      return res.status(403).json({ error: 'Відвідувач може лише скасувати власне бронювання' });
    }
    if (!(await canAccessBooking(req.user, booking))) {
      return res.status(403).json({ error: 'Недостатньо прав для редагування цього бронювання' });
    }

    const values = normalizeValues(resource.fields, req.body);
    const workspace = values.WorkspaceID ? await Workspace.findByPk(values.WorkspaceID) : null;
    if (workspace && req.user.Role === 'manager' && Number(workspace.LocationID) !== Number(req.user.LocationID)) {
      return res.status(403).json({ error: 'Менеджер може працювати лише з просторами своєї локації' });
    }

    const errors = {
      ...validateValues(resource.fields, values),
      ...(await resource.validate(values, { id, mode: 'edit', user: req.user }))
    };
    if (hasErrors(errors)) return sendValidationError(res, errors);

    const modelValues = {};
    for (const field of resource.fields) {
      if (Object.prototype.hasOwnProperty.call(Booking.rawAttributes, field.name)) {
        modelValues[field.name] = values[field.name];
      }
    }

    const prepared = await resource.beforeSave(modelValues, values, {
      id,
      mode: 'edit',
      req,
      user: req.user
    });

    await booking.update(prepared);
    const fresh = await Booking.findByPk(id, { include: bookingInclude });

    return res.json({ data: serialize(fresh) });
  } catch (error) {
    next(error);
  }
}

export async function cancel(req, res, next) {
  try {
    const id = parseId(req.params.id);
    const booking = id ? await Booking.findByPk(id) : null;
    if (!booking) return res.status(404).json({ error: 'Бронювання не знайдено' });
    if (!(await canAccessBooking(req.user, booking))) {
      return res.status(403).json({ error: 'Недостатньо прав для скасування цього бронювання' });
    }
    if (!['pending', 'confirmed'].includes(booking.Status)) {
      return res.status(409).json({ error: `Бронювання зі статусом «${booking.Status}» не можна скасувати` });
    }

    await booking.update({ Status: 'cancelled' });
    const fresh = await Booking.findByPk(id, { include: bookingInclude });
    return res.json({ data: serialize(fresh) });
  } catch (error) {
    next(error);
  }
}

export async function remove(req, res, next) {
  try {
    if (req.user.Role === 'visitor') {
      return res.status(403).json({ error: 'Відвідувач не може видаляти бронювання; використайте скасування' });
    }

    const id = parseId(req.params.id);
    const booking = id ? await Booking.findByPk(id) : null;
    if (!booking) return res.status(404).json({ error: 'Бронювання не знайдено' });
    if (!(await canAccessBooking(req.user, booking))) {
      return res.status(403).json({ error: 'Недостатньо прав для видалення цього бронювання' });
    }

    await booking.destroy();
    return res.status(204).send();
  } catch (error) {
    next(error);
  }
}
