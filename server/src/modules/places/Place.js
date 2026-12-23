import mongoose from 'mongoose';
const locationSchema=new mongoose.Schema({
  type:{type:String,enum:['Point'],required:true},
  coordinates:{type:[Number],required:true}
},{_id:false});
const placeSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  slug: { type: String, required: true, unique: true, lowercase: true },
  description: { type: String, default: '' },
  type: { type: String, required: true, enum: ['restaurant', 'cafe', 'street-food', 'bakery', 'bar','hotel','local', 'other'] },
  customType: { type: String, trim: true, maxlength: 80 },
  address: { type: String, required: true },
  location: { type: locationSchema, default: undefined },
  categories: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Category' }],
  cuisines: [{ type: String, trim: true }],
  tags: [{ type: String, trim: true }],
  images: [{ imageId: { type: mongoose.Schema.Types.ObjectId, ref: 'ImageAsset' }, url: String, alt: String }],
  contactInformation: { phone: String, website: String },
  featured: { isFeatured: { type: Boolean, default: false }, priority: { type: Number, default: 0 }, startsAt: Date, expiresAt: Date, imageUrl: String },
  sponsored: { isSponsored: { type: Boolean, default: false }, startsAt: Date, expiresAt: Date },
  submittedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  status: { type: String, enum: ['published', 'draft', 'archived'], default: 'published' }
}, { timestamps: true });
placeSchema.index({ location: '2dsphere' });
placeSchema.index({ name: 'text', description: 'text', address: 'text', tags: 'text', cuisines: 'text' });
export default mongoose.model('Place', placeSchema);
