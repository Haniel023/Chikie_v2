import {
  Entity, PrimaryColumn, Column, ManyToOne, JoinColumn,
  CreateDateColumn, BeforeInsert, Unique,
} from 'typeorm';
import { randomUUID } from 'crypto';
import type { User } from './User.js';

@Entity('push_subscriptions')
export class PushSubscription {
  @PrimaryColumn({ type: 'varchar2', length: 36 })
  id: string;

  @BeforeInsert()
  generateId() { if (!this.id) this.id = randomUUID(); }

  @Column({ name: 'user_id', type: 'varchar2', length: 36 })
  userId: string;

  @Column({ unique: true, type: 'varchar2', length: 1000 })
  endpoint: string;

  @Column({ type: 'varchar2', length: 500 })
  p256dh: string;

  @Column({ type: 'varchar2', length: 255 })
  auth: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @ManyToOne('User', 'pushSubscriptions', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;
}
