import { Router } from 'express';
import Category from './Category.js';
import { protect, adminOnly } from '../../middleware/auth.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
const router=Router();
router.get('/',asyncHandler(async(req,res)=>res.json({success:true,data:await Category.find().sort({kind:1,name:1})})));
router.post('/',protect,adminOnly,asyncHandler(async(req,res)=>res.status(201).json({success:true,data:await Category.create(req.body)})));
export default router;
