import { Router } from 'express';
import mongoose from 'mongoose';
import Place from './Place.js';
import ImageAsset from '../images/ImageAsset.js';
import CreatorReview from '../creatorReviews/CreatorReview.js';
import Favorite from '../favorites/Favorite.js';
import { protect, adminOnly } from '../../middleware/auth.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import AppError from '../../utils/AppError.js';
const router = Router();
const slugify = s => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
const escapeRegex = value => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const fuzzyRegex = value => new RegExp(Array.from(value).map(escapeRegex).join('.*'), 'i');
async function validateImages(images) {
  if(!Array.isArray(images)) return;
  for(const image of images) {
    if(!image?.imageId) continue;
    if(!mongoose.isValidObjectId(image.imageId)) throw new AppError('Invalid image identifier.');
    if(!await ImageAsset.exists({_id:image.imageId})) throw new AppError('Uploaded image not found.',404);
  }
}
router.get('/featured', asyncHandler(async (req,res) => {
  const now = new Date();
  const places = await Place.find({ status:'published', 'featured.isFeatured':true,
    $and:[{ $or:[{'featured.startsAt':null},{'featured.startsAt':{$lte:now}}] },{ $or:[{'featured.expiresAt':null},{'featured.expiresAt':{$gt:now}}] }] })
    .sort({'featured.priority':-1}).limit(12).populate('categories');
  res.json({success:true,data:places});
}));
router.get('/sponsored', asyncHandler(async (req,res) => {
  const now = new Date();
  const places = await Place.find({
    status:'published',
    'sponsored.isSponsored':true,
    $and:[
      { $or:[{'sponsored.startsAt':null},{'sponsored.startsAt':{$lte:now}}] },
      { $or:[{'sponsored.expiresAt':null},{'sponsored.expiresAt':{$gt:now}}] }
    ]
  }).sort({updatedAt:-1}).limit(12).populate('categories');
  res.json({success:true,data:places});
}));
router.get('/roulette', asyncHandler(async (req,res) => {
  const { type, cuisine, category, tag, latitude, longitude, radius, exclude } = req.query;
  const filter = { status:'published' };
  if(type) {
    if(!['restaurant','cafe','street-food','bakery','bar','hotel','local','other'].includes(type)) throw new AppError('Invalid establishment type.');
    filter.type=type;
  }
  if(cuisine) filter.cuisines={$in:[new RegExp(`^${String(cuisine).replace(/[.*+?^${}()|[\]\\]/g,'\\$&')}$`,'i')]};
  if(tag) filter.tags={$in:[tag]};
  if(category) {
    if(!mongoose.isValidObjectId(category)) throw new AppError('Invalid category.');
    filter.categories=new mongoose.Types.ObjectId(category);
  }
  if(latitude !== undefined || longitude !== undefined || radius !== undefined) {
    const lat=Number(latitude), lng=Number(longitude), km=Number(radius);
    if(!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180 ||
      !Number.isFinite(km) || km < 1 || km > 100)
      throw new AppError('Provide valid coordinates and a radius from 1 to 100 km.');
    filter.location={$geoWithin:{$centerSphere:[[lng,lat],km/6378.1]}};
  }
  const validExclude=typeof exclude==='string' && /^[0-9a-fA-F]{24}$/.test(exclude);
  const match=validExclude?{...filter,_id:{$ne:new mongoose.Types.ObjectId(exclude)}}:filter;
  let [selected]=await Place.aggregate([{$match:match},{$sample:{size:1}}]);
  if(!selected && validExclude) [selected]=await Place.aggregate([{$match:filter},{$sample:{size:1}}]);
  const place=selected?await Place.findById(selected._id).populate('categories'):null;
  res.json({success:true,data:place});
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
  let [data,total]=await Promise.all([Place.find(filter).populate('categories').sort(order).skip((p-1)*l).limit(l),Place.countDocuments(filter)]);
  if(q && total===0) {
    const terms=String(q).trim().split(/\s+/).filter(Boolean);
    if(terms.length && terms.every(term=>Array.from(term).length<=32) && terms.some(term=>Array.from(term).length>=2)) {
      const partialFilter={...filter};
      delete partialFilter.$text;
      partialFilter.$and=terms.map(term=>({
        $or:['name','description','address','tags','cuisines'].map(field=>({[field]:fuzzyRegex(term)}))
      }));
      [data,total]=await Promise.all([
        Place.find(partialFilter).populate('categories').sort(order).skip((p-1)*l).limit(l),
        Place.countDocuments(partialFilter)
      ]);
    }
  }
  res.json({success:true,data,pagination:{page:p,limit:l,total,pages:Math.ceil(total/l)}});
}));
router.get('/:id', asyncHandler(async(req,res)=>{
  const place = await Place.findOne({$or:[{_id:/^[0-9a-fA-F]{24}$/.test(req.params.id)?req.params.id:null},{slug:req.params.id}],status:'published'}).populate('categories');
  if(!place) throw new AppError('Place not found.',404);
  const reviews=await CreatorReview.find({placeId:place._id,status:'published'}).populate('creatorId').sort({publishedAt:-1});
  res.json({success:true,data:{...place.toObject(),creatorReviews:reviews}});
}));
router.post('/', protect, asyncHandler(async(req,res)=>{
  const {name,description,type,customType,address,categories,cuisines,tags,images,location,contactInformation}=req.body;
  if(typeof name!=='string' || !name.trim() || typeof address!=='string' || !address.trim())
    throw new AppError('Place name and address are required.');
  if(!['restaurant','cafe','street-food','bakery','bar','hotel','local','other'].includes(type)) throw new AppError('Choose a valid establishment type.');
  if(type==='other'&&(typeof customType!=='string'||!customType.trim()))
    throw new AppError('Describe the establishment type when choosing Other.');
  const duplicate=await Place.exists({
    status:{$ne:'archived'},
    name:new RegExp(`^${name.trim().replace(/[.*+?^${}()|[\]\\]/g,'\\$&')}$`,'i'),
    address:new RegExp(`^${address.trim().replace(/[.*+?^${}()|[\]\\]/g,'\\$&')}$`,'i')
  });
  if(duplicate) throw new AppError('A place with this name and address already exists.',409);
  const slugBase=slugify(name)||'place';
  let slug=slugBase, suffix=2;
  while(await Place.exists({slug})) slug=`${slugBase}-${suffix++}`;
  const body={name,description,type,customType:type==='other'?customType.trim():undefined,address,categories,cuisines,tags,images,contactInformation,submittedBy:req.user.id,slug};
  await validateImages(images);
  if(location && (!Array.isArray(location.coordinates) || location.coordinates.length!==2 ||
    location.coordinates.some(coordinate=>coordinate==='' || coordinate===null || coordinate===undefined)))
    throw new AppError('Provide both latitude and longitude.');
  if(location?.coordinates?.length===2) {
    const [lng,lat]=location.coordinates.map(Number);
    if(!Number.isFinite(lng) || lng < -180 || lng > 180 || !Number.isFinite(lat) || lat < -90 || lat > 90)
      throw new AppError('Provide valid latitude and longitude.');
    body.location={type:'Point',coordinates:[lng,lat]};
  }
  const place=await Place.create(body); res.status(201).json({success:true,data:place});
}));
router.put('/:id', protect, asyncHandler(async(req,res)=>{
  const place=await Place.findById(req.params.id);
  if(!place) throw new AppError('Place not found.',404);
  const previousName=place.name;
  const fields=['name','description','type','customType','address','categories','cuisines','tags','images','contactInformation'];
  for(const field of fields) if(Object.hasOwn(req.body,field)) place.set(field,req.body[field]);
  if(Object.hasOwn(req.body,'images')) await validateImages(req.body.images);
  if(typeof place.name!=='string' || !place.name.trim() || typeof place.address!=='string' || !place.address.trim())
    throw new AppError('Place name and address are required.');
  place.name=place.name.trim();
  place.address=place.address.trim();
  if(!['restaurant','cafe','street-food','bakery','bar','hotel','local','other'].includes(place.type))
    throw new AppError('Choose a valid establishment type.');
  if(place.type==='other') {
    if(typeof place.customType!=='string'||!place.customType.trim())
      throw new AppError('Describe the establishment type when choosing Other.');
    place.customType=place.customType.trim();
  } else place.customType=undefined;
  if(place.name!==previousName) {
    const slugBase=slugify(place.name)||'place';
    let slug=slugBase,suffix=2;
    while(await Place.exists({slug,_id:{$ne:place._id}})) slug=`${slugBase}-${suffix++}`;
    place.slug=slug;
  }
  if(Object.hasOwn(req.body,'location')) {
    if(req.body.location===null) place.location=undefined;
    else {
      const coordinates=req.body.location?.coordinates;
      if(!Array.isArray(coordinates) || coordinates.length!==2 || coordinates.some(value=>value===''||value===null||value===undefined))
        throw new AppError('Provide both latitude and longitude.');
      const [lng,lat]=coordinates.map(Number);
      if(!Number.isFinite(lng)||lng < -180||lng > 180||!Number.isFinite(lat)||lat < -90||lat > 90)
        throw new AppError('Provide valid latitude and longitude.');
      place.location={type:'Point',coordinates:[lng,lat]};
    }
  }
  const duplicate=await Place.exists({
    _id:{$ne:place._id},status:{$ne:'archived'},
    name:new RegExp(`^${place.name.trim().replace(/[.*+?^${}()|[\]\\]/g,'\\$&')}$`,'i'),
    address:new RegExp(`^${place.address.trim().replace(/[.*+?^${}()|[\]\\]/g,'\\$&')}$`,'i')
  });
  if(duplicate) throw new AppError('A place with this name and address already exists.',409);
  await place.save();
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
router.patch('/:id/sponsored', protect, adminOnly, asyncHandler(async(req,res)=>{
  if(typeof req.body.isSponsored!=='boolean') throw new AppError('Sponsored status must be true or false.');
  const sponsored={isSponsored:req.body.isSponsored};
  if(req.body.startsAt) sponsored.startsAt=new Date(req.body.startsAt);
  if(req.body.expiresAt) sponsored.expiresAt=new Date(req.body.expiresAt);
  const place=await Place.findByIdAndUpdate(req.params.id,{$set:{sponsored}},{new:true,runValidators:true});
  if(!place) throw new AppError('Place not found.',404);
  res.json({success:true,data:place});
}));
router.get('/:placeId/creator-reviews', asyncHandler(async(req,res)=>{
  const data=await CreatorReview.find({placeId:req.params.placeId,status:'published'}).populate('creatorId').sort({publishedAt:-1});
  res.json({success:true,data});
}));
export default router;
