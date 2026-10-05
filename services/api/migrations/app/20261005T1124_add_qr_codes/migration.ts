#!/usr/bin/env -S node

import type { Contract as Start } from '../../snapshots/818f3e52d06f96f678ec575a53c3b8849959b3ece6cf93165487b12f71cd7142/contract';
import startContract from '../../snapshots/818f3e52d06f96f678ec575a53c3b8849959b3ece6cf93165487b12f71cd7142/contract.json' with { type: 'json' };

import type { Contract as End } from '../../snapshots/b82c2e2413d208ccdbddb36ea4541ce561ed39f2cffb2b6cf3b280c3b0971f7e/contract';
import endContract from '../../snapshots/b82c2e2413d208ccdbddb36ea4541ce561ed39f2cffb2b6cf3b280c3b0971f7e/contract.json' with { type: 'json' };

import {
  Migration,
  MigrationCLI,
  col,
  fn,
  primaryKey,
} from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'qrCode',

        columns: [
          col('id', 'uuid', {
            notNull: true,
            codecRef: {
              codecId: 'pg/uuid@1',
            },
          }),

          col('token', 'uuid', {
            notNull: true,
            codecRef: {
              codecId: 'pg/uuid@1',
            },
          }),

          col('giftId', 'uuid', {
            codecRef: {
              codecId: 'pg/uuid@1',
            },
          }),

          col('createdAt', 'timestamptz', {
            notNull: true,
            default: fn('now()'),
            codecRef: {
              codecId: 'pg/timestamptz-temporal@1',
            },
          }),

          col('assignedAt', 'timestamptz', {
            codecRef: {
              codecId: 'pg/timestamptz-temporal@1',
            },
          }),
        ],

        constraints: [
          primaryKey(['id']),
        ],
      }),

      this.addUnique({
        schema: 'public',
        table: 'qrCode',
        constraint: 'qrCode_token_key',
        columns: ['token'],
      }),

      this.addUnique({
        schema: 'public',
        table: 'qrCode',
        constraint: 'qrCode_giftId_key',
        columns: ['giftId'],
      }),

      this.createIndex({
        schema: 'public',
        table: 'qrCode',
        index: 'qrCode_assignedAt_idx',
        columns: ['assignedAt'],
      }),

      this.addForeignKey({
        schema: 'public',
        table: 'qrCode',

        foreignKey: {
          name: 'qrCode_giftId_fkey',
          columns: ['giftId'],

          references: {
            schema: 'public',
            table: 'giftMessage',
            columns: ['id'],
          },

          onDelete: 'setNull',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);