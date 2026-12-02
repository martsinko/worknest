import { DataTypes } from 'sequelize';
import { sequelize } from '../config/database.js';

export const WorkspaceType = sequelize.define(
  'workspace_types',
  {
    TypeID: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true
    },
    TypeName: {
      type: DataTypes.STRING(100),
      allowNull: false,
      unique: true,
      validate: { len: [2, 100] }
    },
    Description: {
      type: DataTypes.STRING(255),
      allowNull: true
    }
  }
);
