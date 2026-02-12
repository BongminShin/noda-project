import bcrypt from 'bcryptjs';
import { randomUUID } from 'crypto';
import { eq } from 'drizzle-orm';
import { db, schema } from '../db/index.js';
import type { FastifyInstance } from 'fastify';

const SALT_ROUNDS = 12;
const ACCESS_TOKEN_EXPIRY = '15m';
const REFRESH_TOKEN_DAYS = 7;

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, SALT_ROUNDS);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export async function createUser(email: string, password: string, name: string) {
  const passwordHash = await hashPassword(password);
  const [user] = await db
    .insert(schema.users)
    .values({ email, passwordHash, name })
    .returning({ id: schema.users.id, email: schema.users.email, name: schema.users.name, role: schema.users.role });
  return user;
}

export async function findUserByEmail(email: string) {
  const [user] = await db.select().from(schema.users).where(eq(schema.users.email, email)).limit(1);
  return user || null;
}

export async function findUserById(id: string) {
  const [user] = await db.select().from(schema.users).where(eq(schema.users.id, id)).limit(1);
  return user || null;
}

export function generateTokens(app: FastifyInstance, userId: string, userRole: string) {
  const accessToken = app.jwt.sign(
    { sub: userId, role: userRole },
    { expiresIn: ACCESS_TOKEN_EXPIRY }
  );
  const refreshToken = randomUUID();
  return { accessToken, refreshToken };
}

export async function storeRefreshToken(userId: string, token: string) {
  const expiresAt = new Date(Date.now() + REFRESH_TOKEN_DAYS * 24 * 60 * 60 * 1000);
  await db.insert(schema.refreshTokens).values({ userId, token, expiresAt });
}

export async function validateRefreshToken(token: string) {
  const [row] = await db
    .select()
    .from(schema.refreshTokens)
    .where(eq(schema.refreshTokens.token, token))
    .limit(1);

  if (!row || new Date(row.expiresAt) < new Date()) return null;
  return row;
}

export async function revokeRefreshToken(token: string) {
  await db.delete(schema.refreshTokens).where(eq(schema.refreshTokens.token, token));
}

// ─── Audit Logger ───

export async function logAudit(
  userId: string | null,
  action: string,
  resource: string,
  resourceId?: string,
  metadata?: Record<string, unknown>
) {
  await db.insert(schema.auditLog).values({
    userId,
    action,
    resource,
    resourceId,
    metadata: metadata || {},
  });
}

// ─── Secrets Encryption ───

import { createCipheriv, createDecipheriv, randomBytes } from 'crypto';

const ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || '0'.repeat(64); // 32 bytes hex

export function encryptSecret(value: string): { encrypted: string; iv: string; authTag: string } {
  const key = Buffer.from(ENCRYPTION_KEY, 'hex');
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  let encrypted = cipher.update(value, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  const authTag = cipher.getAuthTag().toString('hex');
  return { encrypted, iv: iv.toString('hex'), authTag };
}

export function decryptSecret(encrypted: string, ivHex: string, authTagHex: string): string {
  const key = Buffer.from(ENCRYPTION_KEY, 'hex');
  const iv = Buffer.from(ivHex, 'hex');
  const authTag = Buffer.from(authTagHex, 'hex');
  const decipher = createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(authTag);
  let decrypted = decipher.update(encrypted, 'hex', 'utf8');
  decrypted += decipher.final('utf8');
  return decrypted;
}
