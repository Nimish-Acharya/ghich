import mongoose from 'mongoose';

const preferenceSchema=new mongoose.Schema({
  userId:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true,unique:true},
  cuisines:[{type:String,trim:true,maxlength:80}],
  placeTypes:[{type:String,enum:['restaurant','cafe','bar','bakery','street-food','hotel','local','other']}],
  dietaryPreferences:[{type:String,trim:true,maxlength:80}],
  neighborhoods:[{type:String,trim:true,maxlength:80}],
  otherPreferences:[{type:String,trim:true,maxlength:120}]
},{timestamps:true});

export default mongoose.model('UserPreference',preferenceSchema);
