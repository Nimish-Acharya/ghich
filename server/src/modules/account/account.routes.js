import {Router} from 'express';
import UserPreference from './UserPreference.js';
import {protect} from '../../middleware/auth.js';
import {asyncHandler} from '../../utils/asyncHandler.js';
import AppError from '../../utils/AppError.js';

const router=Router();
const emptyPreferences={cuisines:[],placeTypes:[],dietaryPreferences:[],neighborhoods:[],otherPreferences:[]};
const fields=Object.keys(emptyPreferences);
const placeTypes=['restaurant','cafe','bar','bakery','street-food','hotel','local','other'];

function normalizeList(value,field) {
  if(!Array.isArray(value)) throw new AppError(`${field} must be a list.`);
  if(value.length>30) throw new AppError(`${field} can contain at most 30 items.`);
  const cleaned=value.map(item=>{
    if(typeof item!=='string') throw new AppError(`${field} values must be text.`);
    return item.trim();
  }).filter(Boolean);
  return [...new Set(cleaned)];
}

router.use(protect);
router.get('/preferences',asyncHandler(async(req,res)=>{
  const preferences=await UserPreference.findOne({userId:req.user.id}).lean();
  res.json({success:true,data:preferences?Object.fromEntries(fields.map(field=>[field,preferences[field]||[]])):emptyPreferences});
}));
router.put('/preferences',asyncHandler(async(req,res)=>{
  const preferences={};
  for(const field of fields) preferences[field]=normalizeList(req.body[field]??[],field);
  if(preferences.placeTypes.some(type=>!placeTypes.includes(type)))
    throw new AppError('Choose valid establishment types.');
  const saved=await UserPreference.findOneAndUpdate(
    {userId:req.user.id},
    {$set:preferences},
    {new:true,upsert:true,runValidators:true,setDefaultsOnInsert:true}
  ).lean();
  res.json({success:true,data:Object.fromEntries(fields.map(field=>[field,saved[field]||[]]))});
}));

export default router;
