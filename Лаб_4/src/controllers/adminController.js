import { Op } from 'sequelize';
import { Location, Workspace, User, Booking, Payment, Review } from '../models/index.js';
import { resources, resourceList } from '../config/resources.js';
import { canAccessResource } from '../middleware/auth.js';
import { toPlainList } from '../utils/helpers.js';

export async function dashboard(req, res, next) {
  try {
    const [
      locations,
      workspaces,
      visitors,
      pendingBookings,
      paidTotal,
      recentBookings
    ] = await Promise.all([
      Location.count(),
      Workspace.count(),
      User.count({ where: { Role: 'visitor' } }),
      Booking.count({ where: { Status: 'pending' } }),
      Payment.sum('Amount', { where: { Status: 'paid' } }),
      Booking.findAll({
        include: [
          { model: User, as: 'User', attributes: ['FullName'] },
          { model: Workspace, as: 'Workspace', attributes: ['Name'] }
        ],
        order: [['CreatedAt', 'DESC']],
        limit: 6
      })
    ]);

    const counts = {};
    for (const resource of resourceList) {
      counts[resource.key] = await resource.model.count();
    }

    res.render('admin/dashboard.njk', {
      title: 'Панель керування — WorkNest',
      resourceList: resourceList.filter((resource) => canAccessResource(req.user, resource)),
      counts,
      stats: {
        locations,
        workspaces,
        visitors,
        pendingBookings,
        paidTotal: paidTotal || 0
      },
      recentBookings: toPlainList(recentBookings)
    });
  } catch (error) {
    next(error);
  }
}

export { resources };
