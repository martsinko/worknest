import { Router } from 'express';
import { Op } from 'sequelize';
import { resources } from '../../config/resources.js';
import { Booking, Workspace } from '../../models/index.js';
import { authenticateApi, optionalApiAuth } from '../../middleware/apiAuth.js';
import { createResourceApi } from '../../controllers/api/resourceApiController.js';
import * as authApi from '../../controllers/api/authApiController.js';
import * as bookingApi from '../../controllers/api/bookingApiController.js';
import * as reviewApi from '../../controllers/api/reviewApiController.js';

const router = Router();

router.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'WorkNest API',
    version: '1.0.0',
    time: new Date().toISOString()
  });
});

/* Авторизація */
router.post('/auth/login', authApi.login);
router.get('/auth/me', authenticateApi, authApi.me);

/* Довідники та простір */
const locationsApi = createResourceApi(resources.locations, {
  publicRead: true,
  publicWhere: { IsActive: true },
  publicVisible: (item) => item.IsActive === true,
  writeRoles: ['admin']
});

const typesApi = createResourceApi(resources['workspace-types'], {
  publicRead: true,
  writeRoles: ['admin']
});

const amenitiesApi = createResourceApi(resources.amenities, {
  publicRead: true,
  writeRoles: ['admin']
});

const workspacesApi = createResourceApi(resources.workspaces, {
  publicRead: true,
  publicWhere: { Status: 'available' },
  publicVisible: (item) => item.Status === 'available',
  writeRoles: ['admin', 'manager']
});

for (const [path, controller] of [
  ['locations', locationsApi],
  ['workspace-types', typesApi],
  ['amenities', amenitiesApi],
  ['workspaces', workspacesApi]
]) {
  router.get(`/${path}`, optionalApiAuth, controller.list);
  router.get(`/${path}/:id`, optionalApiAuth, controller.get);
  router.post(`/${path}`, authenticateApi, controller.create);
  router.put(`/${path}/:id`, authenticateApi, controller.update);
  router.patch(`/${path}/:id`, authenticateApi, controller.update);
  router.delete(`/${path}/:id`, authenticateApi, controller.remove);
}

/* Користувачі — лише адміністратор */
const usersApi = createResourceApi(resources.users, {
  publicRead: false,
  readRoles: ['admin'],
  writeRoles: ['admin']
});

router.get('/users', authenticateApi, usersApi.list);
router.get('/users/:id', authenticateApi, usersApi.get);
router.post('/users', authenticateApi, usersApi.create);
router.put('/users/:id', authenticateApi, usersApi.update);
router.patch('/users/:id', authenticateApi, usersApi.update);
router.delete('/users/:id', authenticateApi, usersApi.remove);

/* Оплати — адміністратор і менеджер своєї локації */
async function paymentScope(user) {
  if (user.Role !== 'manager') return {};
  const workspaces = await Workspace.findAll({
    where: { LocationID: user.LocationID },
    attributes: ['WorkspaceID']
  });
  const bookings = await Booking.findAll({
    where: { WorkspaceID: { [Op.in]: workspaces.map((item) => item.WorkspaceID) } },
    attributes: ['BookingID']
  });
  return { BookingID: { [Op.in]: bookings.map((item) => item.BookingID) } };
}

async function canReadPayment(user, payment) {
  if (user.Role === 'admin') return true;
  const booking = await Booking.findByPk(payment.BookingID);
  if (!booking) return false;
  const workspace = await Workspace.findByPk(booking.WorkspaceID);
  return Boolean(workspace) && Number(workspace.LocationID) === Number(user.LocationID);
}

const paymentsApi = createResourceApi(resources.payments, {
  publicRead: false,
  readRoles: ['admin', 'manager'],
  writeRoles: ['admin'],
  scopeWhere: paymentScope,
  canRead: canReadPayment
});

router.get('/payments', authenticateApi, paymentsApi.list);
router.get('/payments/:id', authenticateApi, paymentsApi.get);
router.post('/payments', authenticateApi, paymentsApi.create);
router.put('/payments/:id', authenticateApi, paymentsApi.update);
router.patch('/payments/:id', authenticateApi, paymentsApi.update);
router.delete('/payments/:id', authenticateApi, paymentsApi.remove);

/* Бронювання */
router.get('/bookings', authenticateApi, bookingApi.list);
router.get('/bookings/:id', authenticateApi, bookingApi.get);
router.post('/bookings', authenticateApi, bookingApi.create);
router.put('/bookings/:id', authenticateApi, bookingApi.update);
router.patch('/bookings/:id/cancel', authenticateApi, bookingApi.cancel);
router.delete('/bookings/:id', authenticateApi, bookingApi.remove);

/* Відгуки */
router.get('/reviews', optionalApiAuth, reviewApi.list);
router.post('/reviews', authenticateApi, reviewApi.create);
router.put('/reviews/:id', authenticateApi, reviewApi.update);
router.patch('/reviews/:id', authenticateApi, reviewApi.update);
router.delete('/reviews/:id', authenticateApi, reviewApi.remove);

export default router;
