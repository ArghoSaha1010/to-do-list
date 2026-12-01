import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
  username: { type: String, required: true, trim: true, lowercase: true, minlength: 3, maxlength: 30, match: /^[a-z0-9_]+$/ },
  email: { type: String, required: true, trim: true, lowercase: true, maxlength: 254 },
  passwordHash: { type: String, required: true, select: false },
  displayName: { type: String, trim: true, maxlength: 60, default: '' },
  phone: { type: String, trim: true, maxlength: 32, default: '' },
  about: { type: String, trim: true, maxlength: 160, default: '' },
  profilePicture: { type: String, maxlength: 700000, default: '', select: false },
  sessionIds: { type: [mongoose.Schema.Types.ObjectId], default: [] },
}, { timestamps: true });
userSchema.index({ email: 1 }, { unique: true });
userSchema.index({ username: 1 }, { unique: true });
export default mongoose.model('User', userSchema);
