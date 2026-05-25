import {
  Entity, PrimaryColumn, Column, OneToOne, JoinColumn,
} from 'typeorm';
import type { Room } from './Room.js';

@Entity('dm_keys')
export class DmKey {
  // Same as room id — 1-to-1
  @PrimaryColumn({ name: 'room_id', type: 'varchar2', length: 36 })
  roomId: string;

  // AES-256 key encrypted with DM_MASTER_KEY; can be long hex — use CLOB
  @Column({ name: 'enc_key', type: 'clob' })
  encKey: string;

  @OneToOne('Room', 'dmKey', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'room_id' })
  room: Room;
}
