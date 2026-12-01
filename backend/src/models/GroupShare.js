import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  group: { type: mongoose.Schema.Types.ObjectId, ref: 'TodoGroup', required: true, index: true },
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  recipient: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
  email: { type: String, trim: true, lowercase: true, default: null },
  tokenHash: { type: String, unique: true, sparse: true, select: false },
  expiresAt: { type: Date, default: null },
  revokedAt: { type: Date, default: null },
  importedBy: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
}, { timestamps: true });
schema.index({ group: 1, recipient: 1 });
export default mongoose.model('GroupShare', schema);
