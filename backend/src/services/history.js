import ActivityHistory from '../models/ActivityHistory.js';

export function recordActivity({ owner, group = null, taskId = null, action, itemName, details = '' }) {
  return ActivityHistory.create({ owner, group, taskId, action, itemName, details });
}
