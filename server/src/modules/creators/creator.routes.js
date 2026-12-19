import { Router } from 'express';
import Creator from './Creator.js';
import { protect,adminOnly } from '../../middleware/auth.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
const router=Router();
router.get('/',asyncHandler(async(req,res)=>res.json({success:true,data:await Creator.find({status:'active'}).sort({name:1})})));
router.post('/',protect,adminOnly,asyncHandler(async(req,res)=>res.status(201).json({success:true,data:await Creator.create(req.body)})));
router.put('/:id',protect,adminOnly,asyncHandler(async(req,res)=>res.json({success:true,data:await Creator.findByIdAndUpdate(req.params.id,req.body,{new:true,runValidators:true})})));
export default router;
