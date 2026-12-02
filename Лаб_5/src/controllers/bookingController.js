import { Booking, User, Workspace, Location, Payment } from '../models/index.js';
import { toPlainList } from '../utils/helpers.js';

export async function index(req, res, next) {
  try {
    const status = req.query.status;
    const where = {};

    if (req.user.Role === 'visitor') {
      where.UserID = req.user.UserID;
    }
    if (['pending', 'confirmed', 'cancelled', 'completed'].includes(status)) {
      where.Status = status;
    }

    const bookings = await Booking.findAll({
      where,
      include: [
        { model: User, as: 'User', attributes: ['UserID', 'FullName', 'Email'] },
        {
          model: Workspace,
          as: 'Workspace',
          include: [{ model: Location, as: 'Location', attributes: ['LocationID', 'Name', 'City'] }]
        },
        { model: Payment, as: 'Payment', attributes: ['PaymentID', 'Status', 'Method'] }
      ],
      order: [['StartTime', 'DESC']],
      limit: 100
    });

    res.render('bookings/index.njk', {
      title: 'Бронювання — WorkNest',
      bookings: toPlainList(bookings),
      status: status || ''
    });
  } catch (error) {
    next(error);
  }
}
