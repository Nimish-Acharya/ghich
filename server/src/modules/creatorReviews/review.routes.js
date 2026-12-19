import { Router } from 'express';
import CreatorReview from './CreatorReview.js';
import Place from '../places/Place.js';
import Creator from '../creators/Creator.js';
import { protect,adminOnly } from '../../middleware/auth.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import AppError from '../../utils/AppError.js';
const router=Router();
router.post('/',protect,adminOnly,asyncHandler(async(req,res)=>{
  const [place,creator]=await Promise.all([Place.exists({_id:req.body.placeId}),Creator.exists({_id:req.body.creatorId})]);
  if(!place || !creator) throw new AppError('The selected place or creator does not exist.',404);
  res.status(201).json({success:true,data:await CreatorReview.create(req.body)});
}));
router.put('/:id',protect,adminOnly,asyncHandler(async(req,res)=>{
  const data=await CreatorReview.findByIdAndUpdate(req.params.id,req.body,{new:true,runValidators:true});
  if(!data) throw new AppError('Review not found.',404);
  res.json({success:true,data});
}));
router.patch('/:id/status',protect,adminOnly,asyncHandler(async(req,res)=>{
  const data=await CreatorReview.findByIdAndUpdate(req.params.id,{status:req.body.status},{new:true,runValidators:true});
  if(!data) throw new AppError('Review not found.',404);
  res.json({success:true,data});
}));
export default router;
