import mongoose from 'mongoose';

const taskSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 240 },
  description: { type: String, trim: true, maxlength: 2000, default: '' },
  completed: { type: Boolean, default: false },
  completedAt: { type: Date, default: null },
  position: { type: Number, default: 0 },
}, { timestamps: true });

const groupSchema = new mongoose.Schema({
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  title: { type: String, required: true, trim: true, maxlength: 100 },
  description: { type: String, trim: true, maxlength: 1000, default: '' },
  pinnedBy: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  sourceGroup: { type: mongoose.Schema.Types.ObjectId, ref: 'TodoGroup', default: null },
  tasks: { type: [taskSchema], default: [] },
}, { timestamps: true });
groupSchema.index({ owner: 1, updatedAt: -1 });
groupSchema.index({ owner: 1, sourceGroup: 1 }, { unique: true, partialFilterExpression: { sourceGroup: { $type: 'objectId' } } });
export default mongoose.model('TodoGroup', groupSchema);
