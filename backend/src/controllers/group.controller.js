import { z } from 'zod';
import TodoGroup from '../models/TodoGroup.js';
import ActivityHistory from '../models/ActivityHistory.js';
import { recordActivity } from '../services/history.js';

const groupInput = z.object({ title: z.string().trim().min(1).max(100), description: z.string().trim().max(1000).optional().default('') });
const taskInput = z.object({ title: z.string().trim().min(1).max(240), description: z.string().trim().max(2000).optional().default('') });
const owns = (group, userId) => group && String(group.owner) === String(userId);

export async function listGroups(req, res) {
  const groups = await TodoGroup.find({ owner: req.user._id }).sort({ updatedAt: -1 }).lean();
  res.json({ groups: groups.map((g) => ({ ...g, pinned: g.pinnedBy.some((id) => String(id) === String(req.user._id)) })) });
}

export async function createGroup(req, res) {
  const data = groupInput.parse(req.body);
  const group = await TodoGroup.create({ owner: req.user._id, ...data });
  await recordActivity({ owner: req.user._id, group: group._id, action: 'group_created', itemName: group.title });
  res.status(201).json({ group });
}

export async function getGroup(req, res) {
  const group = await TodoGroup.findOne({ _id: req.params.groupId, owner: req.user._id });
  if (!group) return res.status(404).json({ error: { message: 'Group not found' } });
  res.json({ group: { ...group.toObject(), pinned: group.pinnedBy.some((id) => String(id) === String(req.user._id)) } });
}

export async function updateGroup(req, res) {
  const data = groupInput.partial().refine((v) => Object.keys(v).length > 0).parse(req.body);
  const group = await TodoGroup.findOne({ _id: req.params.groupId, owner: req.user._id });
  if (!group) return res.status(404).json({ error: { message: 'Group not found' } });
  const oldTitle = group.title;
  Object.assign(group, data);
  await group.save();
  if (data.title && data.title !== oldTitle) await recordActivity({ owner: req.user._id, group: group._id, action: 'group_renamed', itemName: data.title, details: `Renamed from “${oldTitle}”` });
  res.json({ group });
}

export async function deleteGroup(req, res) {
  const group = await TodoGroup.findOne({ _id: req.params.groupId, owner: req.user._id });
  if (!group) return res.status(404).json({ error: { message: 'Group not found' } });
  await recordActivity({ owner: req.user._id, group: null, action: 'group_deleted', itemName: group.title });
  await group.deleteOne();
  res.json({ ok: true });
}

export async function pinGroup(req, res) {
  const { pinned } = z.object({ pinned: z.boolean() }).parse(req.body);
  const op = pinned ? { $addToSet: { pinnedBy: req.user._id } } : { $pull: { pinnedBy: req.user._id } };
  const group = await TodoGroup.findOneAndUpdate({ _id: req.params.groupId, owner: req.user._id }, op, { new: true });
  if (!group) return res.status(404).json({ error: { message: 'Group not found' } });
  res.json({ pinned });
}

export async function addTask(req, res) {
  const data = taskInput.parse(req.body);
  const group = await TodoGroup.findOne({ _id: req.params.groupId, owner: req.user._id });
  if (!group) return res.status(404).json({ error: { message: 'Group not found' } });
  const task = { ...data, position: group.tasks.length };
  group.tasks.push(task);
  await group.save();
  const created = group.tasks.at(-1);
  await recordActivity({ owner: req.user._id, group: group._id, taskId: created._id, action: 'task_created', itemName: created.title });
  res.status(201).json({ task: created });
}

export async function updateTask(req, res) {
  const data = taskInput.partial().extend({ completed: z.boolean().optional(), position: z.number().int().min(0).optional() }).refine((v) => Object.keys(v).length > 0).parse(req.body);
  const group = await TodoGroup.findOne({ _id: req.params.groupId, owner: req.user._id });
  if (!group) return res.status(404).json({ error: { message: 'Group not found' } });
  const task = group.tasks.id(req.params.taskId);
  if (!task) return res.status(404).json({ error: { message: 'Task not found' } });
  const oldTitle = task.title;
  let action = 'task_edited', details = '';
  if (data.completed !== undefined && data.completed !== task.completed) {
    task.completed = data.completed;
    task.completedAt = data.completed ? new Date() : null;
    action = data.completed ? 'task_completed' : 'task_uncompleted';
  }
  if (data.title !== undefined) task.title = data.title;
  if (data.description !== undefined) task.description = data.description;
  if (data.position !== undefined) task.position = data.position;
  if (data.title && data.title !== oldTitle) details = `Renamed from “${oldTitle}”`;
  await group.save();
  await recordActivity({ owner: req.user._id, group: group._id, taskId: task._id, action, itemName: task.title, details });
  res.json({ task });
}

export async function deleteTask(req, res) {
  const group = await TodoGroup.findOne({ _id: req.params.groupId, owner: req.user._id });
  if (!group) return res.status(404).json({ error: { message: 'Group not found' } });
  const task = group.tasks.id(req.params.taskId);
  if (!task) return res.status(404).json({ error: { message: 'Task not found' } });
  await recordActivity({ owner: req.user._id, group: group._id, taskId: task._id, action: 'task_deleted', itemName: task.title });
  task.deleteOne();
  await group.save();
  res.json({ ok: true });
}

export async function history(req, res) {
  const filter = { owner: req.user._id };
  if (req.query.groupId) {
    const group = await TodoGroup.exists({ _id: req.query.groupId, owner: req.user._id });
    if (!group) return res.status(404).json({ error: { message: 'Group not found' } });
    filter.group = req.query.groupId;
  }
  const limit = Math.min(Math.max(Number(req.query.limit) || 100, 1), 200);
  const entries = await ActivityHistory.find(filter).sort({ createdAt: -1 }).limit(limit).lean();
  res.json({ history: entries });
}
