import { Op } from 'sequelize';
import { Review, User, Workspace } from '../../models/index.js';
import { toPlain } from '../../utils/helpers.js';
import { parseId, getPagination, sendValidationError } from '../../middleware/apiAuth.js';

const reviewInclude = [
  { model: User, as: 'User', attributes: ['UserID', 'FullName'] },
  { model: Workspace, as: 'Workspace', attributes: ['WorkspaceID', 'Name'] }
];

function validateReview(body) {
  const errors = {};
  const rating = Number(body.Rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    errors.Rating = 'Оцінка має бути цілим числом від 1 до 5';
  }
  if (!Number.isInteger(Number(body.WorkspaceID))) {
    errors.WorkspaceID = 'WorkspaceID є обов’язковим';
  }
  if (body.Comment && String(body.Comment).length > 1000) {
    errors.Comment = 'Коментар не може перевищувати 1000 символів';
  }
  return errors;
}

export async function list(req, res, next) {
  try {
    const where = {};
    if (req.query.workspace && Number.isInteger(Number(req.query.workspace))) {
      where.WorkspaceID = Number(req.query.workspace);
    }
    if (req.query.user && Number.isInteger(Number(req.query.user))) {
      where.UserID = Number(req.query.user);
    }

    const { page, limit, offset } = getPagination(req);
    const result = await Review.findAndCountAll({
      where,
      include: reviewInclude,
      order: [['CreatedAt', 'DESC']],
      limit,
      offset,
      distinct: true
    });

    return res.json({
      data: result.rows.map(toPlain),
      meta: { page, limit, total: result.count, pages: Math.ceil(result.count / limit) || 1 }
    });
  } catch (error) {
    next(error);
  }
}

export async function create(req, res, next) {
  try {
    const workspaceId = Number(req.body.WorkspaceID);
    const workspace = Number.isInteger(workspaceId) ? await Workspace.findByPk(workspaceId) : null;
    if (!workspace) return sendValidationError(res, { WorkspaceID: 'Робочого місця не існує' });

    const errors = validateReview(req.body);
    if (Object.keys(errors).length) return sendValidationError(res, errors);

    const userId = req.user.Role === 'admin' && req.body.UserID
      ? Number(req.body.UserID)
      : req.user.UserID;

    const existing = await Review.findOne({ where: { UserID: userId, WorkspaceID: workspaceId } });
    if (existing) {
      return res.status(409).json({ error: 'Ви вже залишили відгук про цей простір' });
    }

    const review = await Review.create({
      UserID: userId,
      WorkspaceID: workspaceId,
      Rating: Number(req.body.Rating),
      Comment: req.body.Comment ? String(req.body.Comment).trim() : null
    });

    const fresh = await Review.findByPk(review.ReviewID, { include: reviewInclude });
    return res.status(201).json({ data: toPlain(fresh) });
  } catch (error) {
    if (error.name === 'SequelizeUniqueConstraintError') {
      return res.status(409).json({ error: 'Відгук для цього простору вже існує' });
    }
    next(error);
  }
}

function canManage(user, review) {
  return user.Role === 'admin' || review.UserID === user.UserID;
}

export async function update(req, res, next) {
  try {
    const id = parseId(req.params.id);
    const review = id ? await Review.findByPk(id) : null;
    if (!review) return res.status(404).json({ error: 'Відгук не знайдено' });
    if (!canManage(req.user, review)) {
      return res.status(403).json({ error: 'Можна редагувати лише власний відгук' });
    }

    const errors = {};
    if (req.body.Rating !== undefined) {
      const rating = Number(req.body.Rating);
      if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
        errors.Rating = 'Оцінка має бути цілим числом від 1 до 5';
      }
    }
    if (req.body.Comment && String(req.body.Comment).length > 1000) {
      errors.Comment = 'Коментар не може перевищувати 1000 символів';
    }
    if (Object.keys(errors).length) return sendValidationError(res, errors);

    await review.update({
      ...(req.body.Rating !== undefined ? { Rating: Number(req.body.Rating) } : {}),
      ...(req.body.Comment !== undefined ? { Comment: req.body.Comment ? String(req.body.Comment).trim() : null } : {})
    });

    const fresh = await Review.findByPk(id, { include: reviewInclude });
    return res.json({ data: toPlain(fresh) });
  } catch (error) {
    next(error);
  }
}

export async function remove(req, res, next) {
  try {
    const id = parseId(req.params.id);
    const review = id ? await Review.findByPk(id) : null;
    if (!review) return res.status(404).json({ error: 'Відгук не знайдено' });
    if (!canManage(req.user, review)) {
      return res.status(403).json({ error: 'Можна видаляти лише власний відгук' });
    }

    await review.destroy();
    return res.status(204).send();
  } catch (error) {
    next(error);
  }
}
