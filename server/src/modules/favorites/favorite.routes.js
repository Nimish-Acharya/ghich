import { Router } from 'express';
import Favorite from './Favorite.js';
import Place from '../places/Place.js';
import { protect } from '../../middleware/auth.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import AppError from '../../utils/AppError.js';
const router=Router();
router.use(protect);
router.get('/',asyncHandler(async(req,res)=>{
 const rows=await Favorite.find({userId:req.user.id}).populate({path:'placeId',match:{status:'published'},populate:'categories'});
 res.json({success:true,data:rows.map(r=>r.placeId).filter(Boolean)});
}));
router.post('/:placeId',asyncHandler(async(req,res)=>{
 if(!await Place.exists({_id:req.params.placeId,status:'published'})) throw new AppError('Place not found.',404);
 await Favorite.updateOne({userId:req.user.id,placeId:req.params.placeId},{$setOnInsert:{userId:req.user.id,placeId:req.params.placeId}},{upsert:true});
 res.status(201).json({success:true,message:'Saved to favorites.'});
}));
router.delete('/:placeId',asyncHandler(async(req,res)=>{
 await Favorite.deleteOne({userId:req.user.id,placeId:req.params.placeId});
 res.json({success:true,message:'Removed from favorites.'});
}));
export default router;
