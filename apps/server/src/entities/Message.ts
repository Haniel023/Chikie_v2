import {
  Entity, PrimaryColumn, Column, ManyToOne, JoinColumn,
  CreateDateColumn, BeforeInsert,
} from 'typeorm';
import { randomUUID } from 'crypto';
import type { Room } from './Room.js';
import type { User } from './User.js';

@Entity('messages')
export class Message {
  @PrimaryColumn({ type: 'varchar2', length: 36 })
  id: string;

  @BeforeInsert()
  generateId() { if (!this.id) this.id = randomUUID(); }

  @Column({ name: 'room_id', type: 'varchar2', length: 36 })
  roomId: string;

  @Column({ name: 'user_id', nullable: true, type: 'varchar2', length: 36 })
  userId: string | null;

  // Encrypted content for DMs; plain text for channels. Use CLOB for unlimited length.
  @Column({ nullable: true, type: 'clob' })
  content: string | null;

  // AES-GCM IV (hex, 24 chars) — only set for DMs
  @Column({ nullable: true, type: 'varchar2', length: 24 })
  iv: string | null;

  @Column({ name: 'media_url', nullable: true, type: 'varchar2', length: 1000 })
  mediaUrl: string | null;

  @Column({ name: 'edited_at', type: 'timestamp', nullable: true })
  editedAt: Date | null;

  @Column({ name: 'deleted_at', type: 'timestamp', nullable: true })
  deletedAt: Date | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @ManyToOne('Room', 'messages', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'room_id' })
  room: Room;

  @ManyToOne('User', 'messages', { nullable: true })
  @JoinColumn({ name: 'user_id' })
  user: User | null;
}
