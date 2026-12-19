import { Router } from 'express';
import Place from './Place.js';
import CreatorReview from '../creatorReviews/CreatorReview.js';
import Favorite from '../favorites/Favorite.js';
import { protect, adminOnly } from '../../middleware/auth.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import AppError from '../../utils/AppError.js';
const router = Router();
const slugify = s => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
router.get('/featured', asyncHandler(async (req,res) => {
  const now = new Date();
  const places = await Place.find({ status:'published', 'featured.isFeatured':true,
    $and:[{ $or:[{'featured.startsAt':null},{'featured.startsAt':{$lte:now}}] },{ $or:[{'featured.expiresAt':null},{'featured.expiresAt':{$gt:now}}] }] })
    .sort({'featured.priority':-1}).limit(12).populate('categories');
  res.json({success:true,data:places});
}));
router.get('/', asyncHandler(async (req,res) => {
  const { q, type, category, cuisine, tag, sort='newest', page=1, limit=24 } = req.query;
  const filter = { status:'published' };
  if(type) filter.type=type;
  if(category) filter.categories=category;
  if(cuisine) filter.cuisines={$in:[new RegExp(`^${String(cuisine).replace(/[.*+?^${}()|[\]\\]/g,'\\$&')}$`,'i')]};
  if(tag) filter.tags={$in:[tag]};
  if(q) filter.$text={$search:q};
  const order = sort==='name' ? {name:1} : sort==='oldest' ? {createdAt:1} : {createdAt:-1};
  const p=Math.max(1,Number(page)), l=Math.min(60,Math.max(1,Number(limit)));
  const [data,total]=await Promise.all([Place.find(filter).populate('categories').sort(order).skip((p-1)*l).limit(l),Place.countDocuments(filter)]);
  res.json({success:true,data,pagination:{page:p,limit:l,total,pages:Math.ceil(total/l)}});
}));
router.get('/:id', asyncHandler(async(req,res)=>{
  const place = await Place.findOne({$or:[{_id:/^[0-9a-fA-F]{24}$/.test(req.params.id)?req.params.id:null},{slug:req.params.id}],status:'published'}).populate('categories');
  if(!place) throw new AppError('Place not found.',404);
  const reviews=await CreatorReview.find({placeId:place._id,status:'published'}).populate('creatorId').sort({publishedAt:-1});
  res.json({success:true,data:{...place.toObject(),creatorReviews:reviews}});
}));
router.post('/', protect, adminOnly, asyncHandler(async(req,res)=>{
  const body={...req.body,slug:req.body.slug || slugify(req.body.name || '')};
  if(body.location?.coordinates?.length!==2) delete body.location;
  const place=await Place.create(body); res.status(201).json({success:true,data:place});
}));
router.put('/:id', protect, adminOnly, asyncHandler(async(req,res)=>{
  const body={...req.body}; if(body.name && !body.slug) body.slug=slugify(body.name);
  const place=await Place.findByIdAndUpdate(req.params.id,body,{new:true,runValidators:true});
  if(!place) throw new AppError('Place not found.',404);
  res.json({success:true,data:place});
}));
router.delete('/:id', protect, adminOnly, asyncHandler(async(req,res)=>{
  const place=await Place.findByIdAndUpdate(req.params.id,{status:'archived'},{new:true});
  if(!place) throw new AppError('Place not found.',404);
  res.json({success:true,message:'Place archived.'});
}));
router.patch('/:id/featured', protect, adminOnly, asyncHandler(async(req,res)=>{
  const place=await Place.findByIdAndUpdate(req.params.id,{$set:{featured:req.body.featured}},{new:true,runValidators:true});
  if(!place) throw new AppError('Place not found.',404);
  res.json({success:true,data:place});
}));
router.get('/:placeId/creator-reviews', asyncHandler(async(req,res)=>{
  const data=await CreatorReview.find({placeId:req.params.placeId,status:'published'}).populate('creatorId').sort({publishedAt:-1});
  res.json({success:true,data});
}));
export default router;
