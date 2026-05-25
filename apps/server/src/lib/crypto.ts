import crypto from 'crypto';

// Fallback is 32 zero-bytes (valid for dev only — never use in production)
const MASTER_KEY = Buffer.from(process.env.DM_MASTER_KEY ?? '0'.repeat(64), 'hex');
const ALGORITHM = 'aes-256-gcm';

// Generate a random AES-256 room key and encrypt it with the master key
export function generateRoomKey(): { encKey: string } {
  const roomKey = crypto.randomBytes(32);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALGORITHM, MASTER_KEY, iv);
  const encrypted = Buffer.concat([cipher.update(roomKey), cipher.final()]);
  const tag = cipher.getAuthTag();
  // Store as iv:tag:ciphertext (all hex)
  const encKey = [iv.toString('hex'), tag.toString('hex'), encrypted.toString('hex')].join(':');
  return { encKey };
}

function decryptRoomKey(encKey: string): Buffer {
  const [ivHex, tagHex, ctHex] = encKey.split(':');
  const iv = Buffer.from(ivHex, 'hex');
  const tag = Buffer.from(tagHex, 'hex');
  const ct = Buffer.from(ctHex, 'hex');
  const decipher = crypto.createDecipheriv(ALGORITHM, MASTER_KEY, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ct), decipher.final()]);
}

export function encryptMessage(plaintext: string, encKey: string): { content: string; iv: string } {
  const roomKey = decryptRoomKey(encKey);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALGORITHM, roomKey, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  const content = [tag.toString('hex'), encrypted.toString('hex')].join(':');
  return { content, iv: iv.toString('hex') };
}

export function decryptMessage(content: string, ivHex: string, encKey: string): string {
  const roomKey = decryptRoomKey(encKey);
  const [tagHex, ctHex] = content.split(':');
  const iv = Buffer.from(ivHex, 'hex');
  const tag = Buffer.from(tagHex, 'hex');
  const ct = Buffer.from(ctHex, 'hex');
  const decipher = crypto.createDecipheriv(ALGORITHM, roomKey, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ct), decipher.final()]).toString('utf8');
}
