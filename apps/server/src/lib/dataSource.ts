import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { User } from '../entities/User.js';
import { OAuthAccount } from '../entities/OAuthAccount.js';
import { Room } from '../entities/Room.js';
import { RoomMember } from '../entities/RoomMember.js';
import { DmKey } from '../entities/DmKey.js';
import { Message } from '../entities/Message.js';
import { ReadReceipt } from '../entities/ReadReceipt.js';
import { PushSubscription } from '../entities/PushSubscription.js';

export const AppDataSource = new DataSource({
  type: 'oracle',
  host: process.env.ORACLE_HOST ?? 'localhost',
  port: Number(process.env.ORACLE_PORT ?? 1521),
  username: process.env.ORACLE_USER ?? 'chikie',
  password: process.env.ORACLE_PASSWORD ?? '',
  serviceName: process.env.ORACLE_SERVICE,   // preferred over SID for modern Oracle
  sid: process.env.ORACLE_SID,               // fallback if DBA uses SID instead
  // Auto-creates / updates tables on startup.
  // Set to false once the schema is stable in production.
  synchronize: true,
  logging: process.env.NODE_ENV !== 'production',
  entities: [User, OAuthAccount, Room, RoomMember, DmKey, Message, ReadReceipt, PushSubscription],
});

// Convenience repositories — import these instead of calling AppDataSource.getRepository() everywhere
export const userRepo        = () => AppDataSource.getRepository(User);
export const oauthRepo       = () => AppDataSource.getRepository(OAuthAccount);
export const roomRepo        = () => AppDataSource.getRepository(Room);
export const memberRepo      = () => AppDataSource.getRepository(RoomMember);
export const dmKeyRepo       = () => AppDataSource.getRepository(DmKey);
export const messageRepo     = () => AppDataSource.getRepository(Message);
export const receiptRepo     = () => AppDataSource.getRepository(ReadReceipt);
export const pushSubRepo     = () => AppDataSource.getRepository(PushSubscription);
