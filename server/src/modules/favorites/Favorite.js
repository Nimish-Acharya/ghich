import mongoose from 'mongoose';
const schema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  placeId: { type: mongoose.Schema.Types.ObjectId, ref: 'Place', required: true }
}, { timestamps: true });
schema.index({ userId: 1, placeId: 1 }, { unique: true });
export default mongoose.model('Favorite', schema);
