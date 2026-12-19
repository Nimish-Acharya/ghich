import mongoose from 'mongoose';
const schema = new mongoose.Schema({
  placeId: { type: mongoose.Schema.Types.ObjectId, ref: 'Place', required: true, index: true },
  creatorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Creator', required: true, index: true },
  platform: { type: String, required: true },
  originalUrl: { type: String, required: true, unique: true },
  title: { type: String, required: true },
  publishedAt: Date,
  summary: { type: String, required: true },
  sentiment: { type: String, enum: ['positive', 'mixed', 'critical', 'neutral'], default: 'neutral' },
  mentionedDishes: [String],
  reviewedAt: Date,
  status: { type: String, enum: ['draft', 'published', 'archived'], default: 'draft' }
}, { timestamps: true });
schema.index({ placeId: 1, status: 1, publishedAt: -1 });
export default mongoose.model('CreatorReview', schema);
