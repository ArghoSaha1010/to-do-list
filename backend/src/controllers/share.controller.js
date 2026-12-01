import { randomBytes, createHash } from 'node:crypto';
import { z } from 'zod';
import User from '../models/User.js';
import TodoGroup from '../models/TodoGroup.js';
import GroupShare from '../models/GroupShare.js';
import { recordActivity } from '../services/history.js';

const hash = (s) => createHash('sha256').update(s).digest('hex');
const shareSchema = z.object({ identifier: z.string().trim().min(1).max(254) });
const copyGroup = async (source, owner) => {
  try {
    const group = await TodoGroup.create({
      owner, title: source.title, description: source.description, sourceGroup: source._id,
      tasks: source.tasks.map((task, position) => ({ title: task.title, description: task.description, completed: task.completed, completedAt: task.completedAt, position })),
    });
    await recordActivity({ owner, group: group._id, action: 'group_imported', itemName: group.title, details: 'Imported an independent copy' });
    return group;
  } catch (e) {
    if (e.code !== 11000) throw e;
    return TodoGroup.findOne({ owner, sourceGroup: source._id });
  }
};

export async function shareWithUser(req, res) {
  const { identifier } = shareSchema.parse(req.body);
  const group = await TodoGroup.findOne({ _id: req.params.groupId, owner: req.user._id });
  if (!group) return res.status(404).json({ error: { message: 'Group not found' } });
  const target = await User.findOne({ $or: [{ email: identifier.toLowerCase() }, { username: identifier.toLowerCase() }] });
  if (!target) return res.status(404).json({ error: { message: 'No registered account matches that email or username' } });
  if (String(target._id) === String(req.user._id)) return res.status(400).json({ error: { message: 'You cannot share a group with yourself' } });
  const existing = await GroupShare.findOne({ group: group._id, recipient: target._id, revokedAt: null });
  const share = existing || await GroupShare.create({ group: group._id, owner: req.user._id, recipient: target._id });
  res.status(existing ? 200 : 201).json({ share: { id: share.id, recipient: { username: target.username, email: target.email } } });
}

export async function createLink(req, res) {
  const group = await TodoGroup.findOne({ _id: req.params.groupId, owner: req.user._id });
  if (!group) return res.status(404).json({ error: { message: 'Group not found' } });
  const { expiresInDays } = z.object({ expiresInDays: z.number().int().min(1).max(90).optional() }).parse(req.body || {});
  const token = randomBytes(32).toString('base64url');
  const expiresAt = expiresInDays ? new Date(Date.now() + expiresInDays * 86400000) : null;
  const share = await GroupShare.create({ group: group._id, owner: req.user._id, tokenHash: hash(token), expiresAt });
  res.status(201).json({ share: { id: share.id, token, expiresAt } });
}

export async function revokeShare(req, res) {
  const share = await GroupShare.findOneAndUpdate({ _id: req.params.shareId, group: req.params.groupId, owner: req.user._id, revokedAt: null }, { $set: { revokedAt: new Date() } }, { new: true });
  if (!share) return res.status(404).json({ error: { message: 'Active share not found' } });
  res.json({ ok: true });
}

export async function listGroupShares(req, res) {
  const group = await TodoGroup.exists({ _id: req.params.groupId, owner: req.user._id });
  if (!group) return res.status(404).json({ error: { message: 'Group not found' } });
  const shares = await GroupShare.find({ group: req.params.groupId, owner: req.user._id, revokedAt: null }).populate('recipient', 'username email').sort({ createdAt: -1 });
  res.json({ shares: shares.map((share) => ({ id: share.id, type: share.recipient ? 'member' : 'link', recipient: share.recipient ? { username: share.recipient.username, email: share.recipient.email } : null, expiresAt: share.expiresAt, createdAt: share.createdAt })) });
}

export async function incoming(req, res) {
  const shares = await GroupShare.find({ recipient: req.user._id, revokedAt: null }).populate('group', 'title description tasks owner').populate('owner', 'username').sort({ createdAt: -1 });
  const available = shares.filter((s) => s.group && (!s.expiresAt || s.expiresAt > new Date()) && !s.importedBy.some((id) => String(id) === String(req.user._id)));
  res.json({ shares: available.map((s) => ({ id: s.id, group: { id: s.group.id, title: s.group.title, description: s.group.description, taskCount: s.group.tasks.length }, sharedBy: s.owner?.username, createdAt: s.createdAt })) });
}

export async function importUserShare(req, res) {
  const share = await GroupShare.findOne({ _id: req.params.shareId, recipient: req.user._id, revokedAt: null }).populate('group');
  if (!share || !share.group || (share.expiresAt && share.expiresAt <= new Date())) return res.status(404).json({ error: { message: 'This share is unavailable or has expired' } });
  if (share.importedBy.some((id) => String(id) === String(req.user._id))) return res.status(409).json({ error: { message: 'You have already imported this group' } });
  const group = await copyGroup(share.group, req.user._id);
  await GroupShare.updateOne({ _id: share._id }, { $addToSet: { importedBy: req.user._id } });
  res.status(201).json({ group });
}

export async function importLink(req, res) {
  const { token } = z.object({ token: z.string().min(20).max(200) }).parse(req.body);
  const share = await GroupShare.findOne({ tokenHash: hash(token), revokedAt: null }).select('+tokenHash').populate('group');
  if (!share || !share.group || (share.expiresAt && share.expiresAt <= new Date())) return res.status(404).json({ error: { message: 'This share link is invalid or has expired' } });
  if (share.owner.equals(req.user._id)) return res.status(400).json({ error: { message: 'This group already belongs to your account' } });
  const group = await copyGroup(share.group, req.user._id);
  await GroupShare.updateOne({ _id: share._id }, { $addToSet: { importedBy: req.user._id } });
  res.status(201).json({ group });
}
