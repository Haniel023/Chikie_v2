import {
  Entity, PrimaryColumn, Column, CreateDateColumn,
  OneToMany, BeforeInsert,
} from 'typeorm';
import { randomUUID } from 'crypto';
import type { OAuthAccount } from './OAuthAccount.js';
import type { RoomMember } from './RoomMember.js';
import type { Message } from './Message.js';
import type { ReadReceipt } from './ReadReceipt.js';
import type { PushSubscription } from './PushSubscription.js';

@Entity('users')
export class User {
  @PrimaryColumn({ type: 'varchar2', length: 36 })
  id: string;

  @BeforeInsert()
  generateId() { if (!this.id) this.id = randomUUID(); }

  @Column({ unique: true, type: 'varchar2', length: 100 })
  username: string;

  @Column({ unique: true, type: 'varchar2', length: 255 })
  email: string;

  @Column({ nullable: true, type: 'varchar2', length: 255 })
  password: string | null;

  @Column({ nullable: true, name: 'avatar_url', type: 'varchar2', length: 500 })
  avatarUrl: string | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @OneToMany('OAuthAccount', 'user')
  oauthAccounts: OAuthAccount[];

  @OneToMany('RoomMember', 'user')
  roomMembers: RoomMember[];

  @OneToMany('Message', 'user')
  messages: Message[];

  @OneToMany('ReadReceipt', 'user')
  readReceipts: ReadReceipt[];

  @OneToMany('PushSubscription', 'user')
  pushSubscriptions: PushSubscription[];
}
