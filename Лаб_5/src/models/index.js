import { sequelize } from '../config/database.js';
import { Location } from './Location.js';
import { WorkspaceType } from './WorkspaceType.js';
import { Amenity } from './Amenity.js';
import { Workspace } from './Workspace.js';
import { WorkspaceAmenity } from './WorkspaceAmenity.js';
import { User } from './User.js';
import { Booking } from './Booking.js';
import { Payment } from './Payment.js';
import { Review } from './Review.js';

/* Локації та робочі місця */
Location.hasMany(Workspace, { foreignKey: 'LocationID', as: 'Workspaces' });
Workspace.belongsTo(Location, { foreignKey: 'LocationID', as: 'Location' });

WorkspaceType.hasMany(Workspace, { foreignKey: 'TypeID', as: 'Workspaces' });
Workspace.belongsTo(WorkspaceType, { foreignKey: 'TypeID', as: 'Type' });

/* Зручності робочого місця (багато-до-багатьох) */
Workspace.belongsToMany(Amenity, {
  through: WorkspaceAmenity,
  foreignKey: 'WorkspaceID',
  otherKey: 'AmenityID',
  as: 'Amenities'
});
Amenity.belongsToMany(Workspace, {
  through: WorkspaceAmenity,
  foreignKey: 'AmenityID',
  otherKey: 'WorkspaceID',
  as: 'Workspaces'
});

/* Менеджер закріплений за локацією */
Location.hasMany(User, { foreignKey: 'LocationID', as: 'Managers' });
User.belongsTo(Location, { foreignKey: 'LocationID', as: 'ManagerLocation' });

/* Бронювання */
User.hasMany(Booking, { foreignKey: 'UserID', as: 'Bookings' });
Booking.belongsTo(User, { foreignKey: 'UserID', as: 'User' });

Workspace.hasMany(Booking, { foreignKey: 'WorkspaceID', as: 'Bookings' });
Booking.belongsTo(Workspace, { foreignKey: 'WorkspaceID', as: 'Workspace' });

/* Оплата бронювання */
Booking.hasOne(Payment, { foreignKey: 'BookingID', as: 'Payment' });
Payment.belongsTo(Booking, { foreignKey: 'BookingID', as: 'Booking' });

/* Відгуки */
User.hasMany(Review, { foreignKey: 'UserID', as: 'Reviews' });
Review.belongsTo(User, { foreignKey: 'UserID', as: 'User' });

Workspace.hasMany(Review, { foreignKey: 'WorkspaceID', as: 'Reviews' });
Review.belongsTo(Workspace, { foreignKey: 'WorkspaceID', as: 'Workspace' });

export {
  sequelize,
  Location,
  WorkspaceType,
  Amenity,
  Workspace,
  WorkspaceAmenity,
  User,
  Booking,
  Payment,
  Review
};
