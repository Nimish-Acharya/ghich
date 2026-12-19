import mongoose from 'mongoose';
const schema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  slug: { type: String, required: true, unique: true },
  kind: { type: String, enum: ['establishment', 'cuisine', 'food', 'tag'], required: true },
  description: String
}, { timestamps: true });
export default mongoose.model('Category', schema);
