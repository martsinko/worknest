import { Sequelize } from 'sequelize';
import dotenv from 'dotenv';

dotenv.config();

const common = {
  dialect: 'postgres',
  logging: false,
  define: {
    timestamps: false,
    freezeTableName: true
  }
};

export const sequelize = process.env.DATABASE_URL
  ? new Sequelize(process.env.DATABASE_URL, {
      ...common,
      dialectOptions:
        process.env.DB_SSL === 'false'
          ? {}
          : { ssl: { require: true, rejectUnauthorized: false } }
    })
  : new Sequelize(
      process.env.DB_NAME,
      process.env.DB_USER,
      process.env.DB_PASSWORD,
      {
        ...common,
        host: process.env.DB_HOST,
        port: process.env.DB_PORT
      }
    );
