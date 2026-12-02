import { Op } from 'sequelize';
import { Location, Workspace, WorkspaceType, Amenity, Review } from '../models/index.js';
import { toPlain, toPlainList } from '../utils/helpers.js';

export async function index(req, res, next) {
  try {
    const [locations, workspaces, availableCount, reviewCount] = await Promise.all([
      Location.findAll({ where: { IsActive: true }, order: [['LocationID', 'ASC']] }),
      Workspace.findAll({
        where: { Status: 'available' },
        include: [
          { model: Location, as: 'Location' },
          { model: WorkspaceType, as: 'Type' },
          { model: Amenity, as: 'Amenities', through: { attributes: [] } }
        ],
        order: [['PricePerHour', 'ASC']],
        limit: 3
      }),
      Workspace.count({ where: { Status: 'available' } }),
      Review.count()
    ]);

    res.render('home.njk', {
      title: 'WorkNest — бронювання робочих місць',
      locations: toPlainList(locations),
      featured: toPlainList(workspaces),
      stats: {
        locations: locations.length,
        available: availableCount,
        reviews: reviewCount
      }
    });
  } catch (error) {
    next(error);
  }
}

export async function dashboard(req, res, next) {
  try {
    const [locations, available, pending, visitors] = await Promise.all([
      Location.count(),
      Workspace.count({ where: { Status: 'available' } }),
      Workspace.count({ where: { Status: 'maintenance' } }),
      Review.count()
    ]);

    res.render('home.njk', {
      title: 'WorkNest — бронювання робочих місць',
      stats: { locations, available, pending, visitors },
      locations: [],
      featured: []
    });
  } catch (error) {
    next(error);
  }
}
