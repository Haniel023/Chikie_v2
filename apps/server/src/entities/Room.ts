import {
  Entity, PrimaryColumn, Column, CreateDateColumn,
  OneToMany, OneToOne, BeforeInsert,
} from 'typeorm';
import { randomUUID } from 'crypto';
import type { RoomMember } from './RoomMember.js';
import type { Message } from './Message.js';
import type { DmKey } from './DmKey.js';
import type { ReadReceipt } from './ReadReceipt.js';

// Oracle has no boolean — store as NUMBER(1) with transformer
const boolTransformer = {
  to: (v: boolean) => (v ? 1 : 0),
  from: (v: number | null) => (v === 1),
};

@Entity('rooms')
export class Room {
  @PrimaryColumn({ type: 'varchar2', length: 36 })
  id: string;

  @BeforeInsert()
  generateId() { if (!this.id) this.id = randomUUID(); }

  @Column({ nullable: true, type: 'varchar2', length: 255 })
  name: string | null;

  @Column({
    name: 'is_dm',
    type: 'number',
    default: 0,
    transformer: boolTransformer,
  })
  isDm: boolean;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @OneToMany('RoomMember', 'room')
  members: RoomMember[];

  @OneToMany('Message', 'room')
  messages: Message[];

  @OneToOne('DmKey', 'room')
  dmKey: DmKey | null;

  @OneToMany('ReadReceipt', 'room')
  readReceipts: ReadReceipt[];
}
