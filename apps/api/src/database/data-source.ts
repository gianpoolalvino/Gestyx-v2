import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { ENTITIES } from './entities';

export default new DataSource({
  type: 'postgres',
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT),
  username: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  entities: ENTITIES,
  migrations: ['apps/api/src/database/migrations/*.ts'],
});