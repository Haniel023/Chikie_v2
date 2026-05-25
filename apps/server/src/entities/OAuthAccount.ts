import {
  Entity, PrimaryColumn, Column, ManyToOne, JoinColumn,
  BeforeInsert, Unique,
} from 'typeorm';
import { randomUUID } from 'crypto';
import type { User } from './User.js';

@Entity('oauth_accounts')
@Unique(['provider', 'providerId'])
export class OAuthAccount {
  @PrimaryColumn({ type: 'varchar2', length: 36 })
  id: string;

  @BeforeInsert()
  generateId() { if (!this.id) this.id = randomUUID(); }

  @Column({ name: 'user_id', type: 'varchar2', length: 36 })
  userId: string;

  @Column({ type: 'varchar2', length: 50 })
  provider: string; // 'google' | 'github'

  @Column({ name: 'provider_id', type: 'varchar2', length: 255 })
  providerId: string;

  @ManyToOne('User', 'oauthAccounts', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;
}
