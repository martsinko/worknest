import { DataTypes } from 'sequelize';
import { sequelize } from '../config/database.js';

export const Workspace = sequelize.define(
  'workspaces',
  {
    WorkspaceID: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true
    },
    LocationID: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    TypeID: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    Name: {
      type: DataTypes.STRING(150),
      allowNull: false,
      validate: { len: [3, 150] }
    },
    Capacity: {
      type: DataTypes.INTEGER,
      allowNull: false,
      validate: { min: 1, max: 100 }
    },
    PricePerHour: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
      validate: { min: 0 }
    },
    Status: {
      type: DataTypes.STRING(20),
      allowNull: false,
      defaultValue: 'available',
      validate: { isIn: [['available', 'maintenance', 'hidden']] }
    },
    Description: {
      type: DataTypes.TEXT,
      allowNull: true
    },
    CreatedAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW
    }
  },
  {
    indexes: [{ fields: ['LocationID'] }, { fields: ['TypeID'] }]
  }
);
