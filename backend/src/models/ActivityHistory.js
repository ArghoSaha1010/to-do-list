import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  group: { type: mongoose.Schema.Types.ObjectId, ref: 'TodoGroup', default: null, index: true },
  taskId: { type: mongoose.Schema.Types.ObjectId, default: null },
  action: { type: String, required: true, enum: ['group_created','group_renamed','group_deleted','group_imported','task_created','task_edited','task_completed','task_uncompleted','task_deleted'] },
  itemName: { type: String, required: true, maxlength: 240 },
  details: { type: String, maxlength: 500, default: '' },
}, { timestamps: true });
schema.index({ owner: 1, createdAt: -1 });
export default mongoose.model('ActivityHistory', schema);
