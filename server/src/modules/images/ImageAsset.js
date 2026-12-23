import mongoose from 'mongoose';

const imageAssetSchema = new mongoose.Schema({
  content: { type: Buffer, required: true },
  contentType: { type: String, required: true, enum: ['image/jpeg', 'image/png', 'image/gif', 'image/webp'] }
}, { timestamps: true, collection: 'images' });

export default mongoose.model('ImageAsset', imageAssetSchema);
