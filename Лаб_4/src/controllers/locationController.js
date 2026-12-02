import { Location, Workspace, WorkspaceType, Amenity } from '../models/index.js';
import { toPlain, toPlainList } from '../utils/helpers.js';

export async function index(req, res, next) {
  try {
    const locations = toPlainList(
      await Location.findAll({ where: { IsActive: true }, order: [['LocationID', 'ASC']] })
    );
    const workspaces = toPlainList(
      await Workspace.findAll({
        where: { Status: 'available' },
        attributes: ['WorkspaceID', 'LocationID', 'Capacity', 'PricePerHour']
      })
    );

    for (const location of locations) {
      const own = workspaces.filter((w) => w.LocationID === location.LocationID);
      location.WorkspaceCount = own.length;
      location.MinPrice = own.length ? Math.min(...own.map((w) => Number(w.PricePerHour))) : 0;
    }

    res.render('locations/index.njk', {
      title: 'Локації — WorkNest',
      locations
    });
  } catch (error) {
    next(error);
  }
}

export async function show(req, res, next) {
  try {
    const location = await Location.findByPk(req.params.id);
    if (!location) {
      return res.status(404).render('errors/404.njk', { title: 'Локацію не знайдено' });
    }

    const workspaces = await Workspace.findAll({
      where: { LocationID: location.LocationID, Status: 'available' },
      include: [
        { model: WorkspaceType, as: 'Type' },
        { model: Amenity, as: 'Amenities', through: { attributes: [] } }
      ],
      order: [['PricePerHour', 'ASC']]
    });

    res.render('locations/show.njk', {
      title: `${location.Name} — WorkNest`,
      location: toPlain(location),
      workspaces: toPlainList(workspaces)
    });
  } catch (error) {
    next(error);
  }
}
