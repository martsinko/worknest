import { DataTypes } from 'sequelize';
import { sequelize } from '../config/database.js';

export const WorkspaceAmenity = sequelize.define(
  'workspace_amenities',
  {
    WorkspaceID: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      allowNull: false
    },
    AmenityID: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      allowNull: false
    }
  },
  {
    indexes: [{ fields: ['AmenityID'] }]
  }
);
