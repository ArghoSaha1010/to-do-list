import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  tokenHash: { type: String, required: true, unique: true, select: false },
  device: { type: String, maxlength: 120, default: 'Unknown device' },
  ipAddress: { type: String, maxlength: 64 },
  lastSeenAt: { type: Date, default: Date.now },
  expiresAt: { type: Date, required: true },
}, { timestamps: true });
// Expired rows are retained until the next login so the matching user session slot
// can be removed atomically before enforcing the device limit.
schema.index({ user: 1, expiresAt: 1 });
export default mongoose.model('DeviceSession', schema);
