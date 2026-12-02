import { Op } from 'sequelize';
import { Location, Workspace, WorkspaceType, Amenity, Review, User } from '../models/index.js';
import { toPlain, toPlainList, averageRating, stars } from '../utils/helpers.js';

export async function index(req, res, next) {
  try {
    const { q, location, type, capacity } = req.query;
    const where = { Status: 'available' };

    if (q && String(q).trim()) {
      where.Name = { [Op.iLike]: `%${String(q).trim()}%` };
    }
    if (location && Number.isInteger(Number(location))) {
      where.LocationID = Number(location);
    }
    if (type && Number.isInteger(Number(type))) {
      where.TypeID = Number(type);
    }
    if (capacity && Number(capacity) > 0) {
      where.Capacity = { [Op.gte]: Number(capacity) };
    }

    const [workspaces, locations, types] = await Promise.all([
      Workspace.findAll({
        where,
        include: [
          { model: Location, as: 'Location' },
          { model: WorkspaceType, as: 'Type' },
          { model: Amenity, as: 'Amenities', through: { attributes: [] } }
        ],
        order: [['PricePerHour', 'ASC']]
      }),
      Location.findAll({ where: { IsActive: true }, order: [['Name', 'ASC']] }),
      WorkspaceType.findAll({ order: [['TypeName', 'ASC']] })
    ]);

    res.render('workspaces/index.njk', {
      title: 'Робочі місця — WorkNest',
      workspaces: toPlainList(workspaces),
      locations: toPlainList(locations),
      types: toPlainList(types),
      filters: {
        q: q || '',
        location: location || '',
        type: type || '',
        capacity: capacity || ''
      }
    });
  } catch (error) {
    next(error);
  }
}

export async function show(req, res, next) {
  try {
    const workspace = await Workspace.findByPk(req.params.id, {
      include: [
        { model: Location, as: 'Location' },
        { model: WorkspaceType, as: 'Type' },
        { model: Amenity, as: 'Amenities', through: { attributes: [] } },
        {
          model: Review,
          as: 'Reviews',
          include: [{ model: User, as: 'User', attributes: ['UserID', 'FullName'] }],
          separate: true,
          order: [['CreatedAt', 'DESC']]
        }
      ]
    });

    if (!workspace) {
      return res.status(404).render('errors/404.njk', { title: 'Робоче місце не знайдено' });
    }

    const plain = toPlain(workspace);
    const reviews = plain.Reviews || [];

    res.render('workspaces/show.njk', {
      title: `${plain.Name} — WorkNest`,
      workspace: plain,
      reviews,
      rating: averageRating(reviews),
      stars
    });
  } catch (error) {
    next(error);
  }
}
