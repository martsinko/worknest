import { Op } from 'sequelize';
import { Location, Workspace, User, Booking, Payment } from '../models/index.js';
import { resources, resourceList } from '../config/resources.js';
import { canAccessResource } from '../middleware/auth.js';
import { toPlainList } from '../utils/helpers.js';

export async function dashboard(req, res, next) {
  try {
    const isManager = req.user.Role === 'manager';
    const workspaceWhere = isManager ? { LocationID: req.user.LocationID } : {};

    const ownWorkspaces = isManager
      ? await Workspace.findAll({ where: workspaceWhere, attributes: ['WorkspaceID'] })
      : [];
    const ownWorkspaceIds = ownWorkspaces.map((item) => item.WorkspaceID);
    const bookingWhere = isManager ? { WorkspaceID: { [Op.in]: ownWorkspaceIds } } : {};

    const [locations, workspaces, visitors, pendingBookings, paidPayments, recentBookings] = await Promise.all([
      isManager ? Promise.resolve(req.user.LocationID ? 1 : 0) : Location.count(),
      Workspace.count({ where: workspaceWhere }),
      User.count({ where: { Role: 'visitor' } }),
      Booking.count({ where: { ...bookingWhere, Status: 'pending' } }),
      Payment.findAll({
        where: { Status: 'paid' },
        include: [{ model: Booking, as: 'Booking', where: bookingWhere, attributes: ['BookingID'] }]
      }),
      Booking.findAll({
        where: bookingWhere,
        include: [
          { model: User, as: 'User', attributes: ['FullName'] },
          { model: Workspace, as: 'Workspace', attributes: ['Name'] }
        ],
        order: [['CreatedAt', 'DESC']],
        limit: 6
      })
    ]);

    const paidTotal = paidPayments.reduce((sum, payment) => sum + Number(payment.Amount), 0);

    const counts = {};
    for (const resource of resourceList) {
      if (!canAccessResource(req.user, resource)) {
        counts[resource.key] = 0;
        continue;
      }
      const where = resource.scopeWhere ? await resource.scopeWhere(req.user) : {};
      counts[resource.key] = await resource.model.count({ where });
    }

    res.render('admin/dashboard.njk', {
      title: 'Панель керування — WorkNest',
      resourceList: resourceList.filter((resource) => canAccessResource(req.user, resource)),
      counts,
      isManager,
      managerLocation: req.user.ManagerLocation || null,
      stats: {
        locations,
        workspaces,
        visitors,
        pendingBookings,
        paidTotal
      },
      recentBookings: toPlainList(recentBookings)
    });
  } catch (error) {
    next(error);
  }
}

export { resources };
