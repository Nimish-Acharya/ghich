import { Router } from 'express';
import express from 'express';
import mongoose from 'mongoose';
import ImageAsset from './ImageAsset.js';
import { protect } from '../../middleware/auth.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import AppError from '../../utils/AppError.js';

const router = Router();
const imageTypes = new Set(['image/jpeg', 'image/png', 'image/gif', 'image/webp']);
const imageParser = express.raw({
  type: req => imageTypes.has(req.get('content-type')?.split(';')[0].toLowerCase()),
  limit: '5mb'
});

function matchesImageType(content, contentType) {
  if (contentType === 'image/jpeg') return content.length >= 3 && content[0] === 0xff && content[1] === 0xd8 && content[2] === 0xff;
  if (contentType === 'image/png') return content.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  if (contentType === 'image/gif') return ['GIF87a', 'GIF89a'].includes(content.subarray(0, 6).toString('ascii'));
  if (contentType === 'image/webp') return content.length >= 12 &&
    content.subarray(0, 4).toString('ascii') === 'RIFF' &&
    content.subarray(8, 12).toString('ascii') === 'WEBP';
  return false;
}

router.post('/', protect, (req, res, next) => {
  const contentType = req.get('content-type')?.split(';')[0].toLowerCase();
  if (!imageTypes.has(contentType)) return next(new AppError('Upload a JPEG, PNG, GIF or WebP image.'));
  next();
}, imageParser, asyncHandler(async (req, res) => {
  if (!Buffer.isBuffer(req.body) || !req.body.length) throw new AppError('Choose an image to upload.');
  const contentType = req.get('content-type').split(';')[0].toLowerCase();
  if (!matchesImageType(req.body, contentType)) throw new AppError('The uploaded file is not a valid image.');
  const image = await ImageAsset.create({ content: req.body, contentType });
  res.status(201).json({ success: true, data: { imageId: image._id } });
}));

router.get('/:id', asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new AppError('Image not found.', 404);
  const image = await ImageAsset.findById(req.params.id);
  if (!image) throw new AppError('Image not found.', 404);
  res.set('Content-Type', image.contentType);
  res.set('Cache-Control', 'public, max-age=31536000, immutable');
  res.send(Buffer.from(image.content));
}));

export default router;
