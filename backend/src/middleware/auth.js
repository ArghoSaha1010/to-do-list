import { createHash } from 'node:crypto';
import DeviceSession from '../models/DeviceSession.js';
import User from '../models/User.js';
import { env } from '../config/env.js';

export async function requireAuth(req, res, next) {
  try {
    const raw = req.cookies?.[env.cookieName];
    if (!raw) return res.status(401).json({ error: { message: 'Please log in to continue' } });
    const tokenHash = createHash('sha256').update(raw).digest('hex');
    const session = await DeviceSession.findOne({ tokenHash, expiresAt: { $gt: new Date() } }).select('+tokenHash');
    if (!session) return res.status(401).json({ error: { message: 'Your session has expired. Please log in again.' } });
    const user = await User.findOneAndUpdate({ _id: session.user, sessionIds: session._id }, { $set: { 'sessionIds.$': session._id } }, { new: true });
    if (!user) return res.status(401).json({ error: { message: 'This session has been revoked' } });
    session.lastSeenAt = new Date();
    await session.save();
    req.user = user;
    req.session = session;
    next();
  } catch (error) { next(error); }
}
