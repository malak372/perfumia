import 'temporal-polyfill/full/global';
import 'dotenv/config';
import type { Contract } from './contract.d.js';
export declare const db: import("@prisma/orm-postgres/runtime").PostgresClient<Contract>;
