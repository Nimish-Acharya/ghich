import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../users/User.js';
import { protect } from '../../middleware/auth.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import AppError from '../../utils/AppError.js';
const router = Router();
const tokenFor = id => jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '7d' });
router.post('/register', asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;
  if (!name?.trim() || !email || !/\S+@\S+\.\S+/.test(email) || !password || password.length < 8)
    throw new AppError('Provide a name, valid email and password of at least 8 characters.');
  if (await User.exists({ email: email.toLowerCase() })) throw new AppError('Email is already registered.', 409);
  const user = await User.create({ name, email, password: await bcrypt.hash(password, 12) });
  res.status(201).json({ success: true, token: tokenFor(user.id), user: { id: user.id, name: user.name, email: user.email, role: user.role } });
}));
router.post('/login', asyncHandler(async (req, res) => {
  const user = await User.findOne({ email: req.body.email?.toLowerCase() }).select('+password');
  if (!user || !(await bcrypt.compare(req.body.password || '', user.password))) throw new AppError('Invalid email or password.', 401);
  if (user.status !== 'active') throw new AppError('Account disabled.', 403);
  res.json({ success: true, token: tokenFor(user.id), user: { id: user.id, name: user.name, email: user.email, role: user.role } });
}));
router.patch('/password', protect, asyncHandler(async(req,res)=>{
  const {currentPassword,newPassword}=req.body;
  if(typeof currentPassword!=='string' || typeof newPassword!=='string')
    throw new AppError('Enter your current password and a new password.');
  if(newPassword.length<8 || newPassword.length>128)
    throw new AppError('Your new password must be between 8 and 128 characters.');
  if(currentPassword===newPassword)
    throw new AppError('Your new password must be different from your current password.');
  const user=await User.findById(req.user.id).select('+password');
  if(!user || !(await bcrypt.compare(currentPassword,user.password)))
    throw new AppError('Current password is incorrect.',401);
  user.password=await bcrypt.hash(newPassword,12);
  await user.save();
  res.json({success:true,message:'Password changed successfully.'});
}));
router.get('/me', protect, (req, res) => res.json({ success: true, user: req.user }));
export default router;
