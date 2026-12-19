import jwt from 'jsonwebtoken';
import User from '../modules/users/User.js';
import AppError from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const protect = asyncHandler(async (req, res, next) => {
  const token = req.headers.authorization?.startsWith('Bearer ')
    ? req.headers.authorization.split(' ')[1] : null;
  if (!token) throw new AppError('Authentication required.', 401);
  let payload;
  try { payload = jwt.verify(token, process.env.JWT_SECRET); }
  catch { throw new AppError('Invalid or expired session.', 401); }
  const user = await User.findById(payload.id).select('-password');
  if (!user || user.status !== 'active') throw new AppError('Account unavailable.', 401);
  req.user = user;
  next();
});
export const adminOnly = (req, res, next) => {
  if (req.user?.role !== 'admin') return next(new AppError('Administrator access required.', 403));
  next();
};
