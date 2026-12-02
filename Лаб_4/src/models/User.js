import { DataTypes } from 'sequelize';
import { sequelize } from '../config/database.js';

export const User = sequelize.define(
  'users',
  {
    UserID: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true
    },
    LocationID: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    FullName: {
      type: DataTypes.STRING(255),
      allowNull: false,
      validate: { len: [5, 255] }
    },
    Email: {
      type: DataTypes.STRING(150),
      allowNull: false,
      unique: true,
      validate: { isEmail: true }
    },
    PasswordHash: {
      type: DataTypes.STRING(255),
      allowNull: false
    },
    Role: {
      type: DataTypes.STRING(20),
      allowNull: false,
      defaultValue: 'visitor',
      validate: { isIn: [['admin', 'manager', 'visitor']] }
    },
    Phone: {
      type: DataTypes.STRING(20),
      allowNull: true
    },
    CreatedAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW
    }
  },
  {
    indexes: [{ fields: ['Role'] }]
  }
);
