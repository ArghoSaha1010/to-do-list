import { randomBytes, createHash } from 'node:crypto';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { z } from 'zod';
import User from '../models/User.js';
import DeviceSession from '../models/DeviceSession.js';
import { env } from '../config/env.js';

const registerSchema = z.object({ username: z.string().trim().min(3).max(30).regex(/^[a-zA-Z0-9_]+$/), email: z.string().trim().email().max(254), password: z.string().min(10).max(128) });
const loginSchema = z.object({ identifier: z.string().trim().min(1).max(254), password: z.string().min(1).max(128) });
const profileSchema = z.object({
  displayName: z.string().trim().max(60).optional(),
  phone: z.string().trim().max(32).optional(),
  about: z.string().trim().max(160).optional(),
  profilePicture: z.string().max(700000).nullable().optional(),
}).refine((data) => Object.keys(data).length > 0, 'Provide at least one profile field');
const hash = (s) => createHash('sha256').update(s).digest('hex');
const cookieOptions = () => ({ httpOnly: true, secure: env.nodeEnv === 'production', sameSite: env.nodeEnv === 'production' ? 'none' : 'lax', path: '/', maxAge: env.sessionDays * 86400000 });
function getDeviceLabel(req) {
  const userAgent = String(req.get('user-agent') || 'Unknown device');
  const platform = userAgent.match(/\(([^)]*)\)/)?.[1];
  const label = platform || userAgent;
  return label.split('; rv:')[0].trim().slice(0, 120) || 'Unknown device';
}

export async function register(req, res) {
  const data = registerSchema.parse(req.body);
  const username = data.username.toLowerCase(), email = data.email.toLowerCase();
  try {
    const user = await User.create({ username, email, passwordHash: await bcrypt.hash(data.password, 12) });
    res.status(201).json({ user: { id: user.id, username: user.username, email: user.email } });
  } catch (e) {
    if (e.code === 11000) return res.status(409).json({ error: { message: 'That email or username is already registered' } });
    throw e;
  }
}

export async function login(req, res) {
  const data = loginSchema.parse(req.body);
  const identifier = data.identifier.toLowerCase();
  let matches;
  try {
    matches = await User.find({ $or: [{ email: identifier }, { username: identifier }] })
      .limit(1)
      .select('+passwordHash +profilePicture')
      .exec();
  } catch (error) {
    const isDatabaseError = error instanceof mongoose.Error || error?.name?.startsWith('Mongo');
    if (!isDatabaseError) throw error;

    console.error('Login database operation failed:', error.name, error.message);
    return res.status(503).json({ error: { message: 'Login is temporarily unavailable. Please try again shortly.' } });
  }

  const user = matches[0];
  if (!user || !(await bcrypt.compare(data.password, user.passwordHash))) {
    return res.status(401).json({ error: { message: 'Incorrect username/email or password' } });
  }

  const now = new Date();
  const stale = await DeviceSession.find({ user: user._id, expiresAt: { $lte: now } }).select('_id');
  if (stale.length) await User.updateOne({ _id: user._id }, { $pull: { sessionIds: { $in: stale.map((s) => s._id) } } });
  await DeviceSession.deleteMany({ user: user._id, expiresAt: { $lte: now } });

  const raw = randomBytes(32).toString('base64url');
  const expiresAt = new Date(now.getTime() + env.sessionDays * 86400000);
  const session = await DeviceSession.create({ user: user._id, tokenHash: hash(raw), device: getDeviceLabel(req), ipAddress: req.ip, expiresAt });
  const reserved = await User.updateOne({ _id: user._id, $expr: { $lt: [{ $size: { $ifNull: ['$sessionIds', []] } }, 3] } }, { $addToSet: { sessionIds: session._id } });
  if (reserved.modifiedCount !== 1) {
    await DeviceSession.deleteOne({ _id: session._id });
    return res.status(429).json({ error: { message: 'Maximum login limit reached! Please log out from one of your active devices before logging in here.' } });
  }
  res.cookie(env.cookieName, raw, cookieOptions()).json({ user: publicUser(user), expiresAt });
}

export async function logout(req, res) {
  await User.updateOne({ _id: req.user._id }, { $pull: { sessionIds: req.session._id } });
  await DeviceSession.deleteOne({ _id: req.session._id });
  res.clearCookie(env.cookieName, { httpOnly: true, secure: env.nodeEnv === 'production', sameSite: env.nodeEnv === 'production' ? 'none' : 'lax', path: '/' }).json({ ok: true });
}

export async function logoutAll(req, res) {
  await DeviceSession.deleteMany({ user: req.user._id });
  await User.updateOne({ _id: req.user._id }, { $set: { sessionIds: [] } });
  res.clearCookie(env.cookieName, { httpOnly: true, secure: env.nodeEnv === 'production', sameSite: env.nodeEnv === 'production' ? 'none' : 'lax', path: '/' }).json({ ok: true });
}

function publicUser(user) {
  return { id: user.id, username: user.username, email: user.email, displayName: user.displayName || '', phone: user.phone || '', about: user.about || '', profilePicture: user.profilePicture || '' };
}

export async function me(req, res) {
  const user = await User.findById(req.user._id).select('+profilePicture');
  res.json({ user: publicUser(user) });
}

export async function updateProfile(req, res) {
  const data = profileSchema.parse(req.body);
  if (typeof data.profilePicture === 'string') {
    const match = data.profilePicture.match(/^data:image\/(?:jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/);
    if (!match || Buffer.from(match[1], 'base64').length > 512 * 1024) {
      return res.status(400).json({ error: { message: 'Choose a JPEG, PNG, or WebP image smaller than 512 KB after resizing' } });
    }
  }
  const updates = { ...data, ...(data.profilePicture === null ? { profilePicture: '' } : {}) };
  const user = await User.findByIdAndUpdate(req.user._id, { $set: updates }, { new: true, runValidators: true }).select('+profilePicture');
  res.json({ user: publicUser(user) });
}

export async function listSessions(req, res) {
  const sessions = await DeviceSession.find({ user: req.user._id, expiresAt: { $gt: new Date() } }).sort({ createdAt: -1 }).select('device expiresAt');
  res.json({ sessions: sessions.map((s) => ({ id: s.id, device: s.device, expiresAt: s.expiresAt, current: s.id === req.session.id })) });
}

export async function revokeSession(req, res) {
  const session = await DeviceSession.findOneAndDelete({ _id: req.params.id, user: req.user._id });
  if (!session) return res.status(404).json({ error: { message: 'Session not found' } });
  await User.updateOne({ _id: req.user._id }, { $pull: { sessionIds: session._id } });
  if (session.id === req.session.id) res.clearCookie(env.cookieName, { httpOnly: true, secure: env.nodeEnv === 'production', sameSite: env.nodeEnv === 'production' ? 'none' : 'lax', path: '/' });
  res.json({ ok: true });
}
