import {
  Entity, PrimaryColumn, Column, ManyToOne, JoinColumn, UpdateDateColumn,
} from 'typeorm';
import type { Room } from './Room.js';
import type { User } from './User.js';

@Entity('read_receipts')
export class ReadReceipt {
  @PrimaryColumn({ name: 'room_id', type: 'varchar2', length: 36 })
  roomId: string;

  @PrimaryColumn({ name: 'user_id', type: 'varchar2', length: 36 })
  userId: string;

  @UpdateDateColumn({ name: 'last_read' })
  lastRead: Date;

  @ManyToOne('Room', 'readReceipts', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'room_id' })
  room: Room;

  @ManyToOne('User', 'readReceipts', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;
}
