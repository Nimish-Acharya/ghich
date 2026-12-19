import mongoose from 'mongoose';
const schema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  platforms: [{ name: { type: String, required: true }, profileUrl: String }],
  profileUrl: String,
  profileImage: String,
  description: String,
  status: { type: String, enum: ['active', 'archived'], default: 'active' }
}, { timestamps: true });
export default mongoose.model('Creator', schema);
