import {
  Entity, Column, ManyToOne, JoinColumn, CreateDateColumn, PrimaryColumn,
} from 'typeorm';
import type { Room } from './Room.js';
import type { User } from './User.js';

const boolTransformer = {
  to: (v: boolean) => (v ? 1 : 0),
  from: (v: number | string | null) => v === 1 || v === '1',
};

@Entity('room_members')
export class RoomMember {
  @PrimaryColumn({ name: 'room_id', type: 'varchar2', length: 36 })
  roomId: string;

  @PrimaryColumn({ name: 'user_id', type: 'varchar2', length: 36 })
  userId: string;

  @CreateDateColumn({ name: 'joined_at' })
  joinedAt: Date;

  // null = visible; set = hidden for this user only
  @Column({ name: 'deleted_at', type: 'timestamp', nullable: true })
  deletedAt: Date | null;

  // Pinned to top of inbox for this user
  @Column({ name: 'is_pinned', type: 'number', transformer: boolTransformer, default: 0 })
  isPinned: boolean;

  @ManyToOne('Room', 'members', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'room_id' })
  room: Room;

  @ManyToOne('User', 'roomMembers', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;
}
