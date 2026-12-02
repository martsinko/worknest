import { DataTypes } from 'sequelize';
import { sequelize } from '../config/database.js';

export const Location = sequelize.define(
  'locations',
  {
    LocationID: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true
    },
    Name: {
      type: DataTypes.STRING(150),
      allowNull: false,
      validate: { len: [3, 150] }
    },
    City: {
      type: DataTypes.STRING(100),
      allowNull: false,
      validate: { len: [2, 100] }
    },
    Address: {
      type: DataTypes.STRING(255),
      allowNull: false,
      validate: { len: [5, 255] }
    },
    Phone: {
      type: DataTypes.STRING(20),
      allowNull: true
    },
    Description: {
      type: DataTypes.TEXT,
      allowNull: true
    },
    IsActive: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true
    },
    CreatedAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW
    }
  },
  {
    indexes: [{ fields: ['City'] }]
  }
);
