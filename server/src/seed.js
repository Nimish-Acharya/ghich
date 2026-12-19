import 'dotenv/config';
import { connectDB } from './config/db.js';
import Place from './modules/places/Place.js';
import Category from './modules/categories/Category.js';
import Creator from './modules/creators/Creator.js';
await connectDB();
const cats=await Category.find();
if(!cats.length) await Category.insertMany([
 {name:'Newari',slug:'newari',kind:'cuisine'},{name:'Local favourites',slug:'local-favourites',kind:'food'},
 {name:'Hidden gem',slug:'hidden-gem',kind:'tag'},{name:'Cafe',slug:'cafe',kind:'establishment'}
]);
const cat=await Category.findOne({slug:'newari'});
if(!await Place.exists({slug:'sample-newari-kitchen'})) await Place.create({
 name:'Sample Newari Kitchen',slug:'sample-newari-kitchen',description:'Development example only. Replace with verified local information.',
 type:'restaurant',address:'Patan, Lalitpur, Nepal',categories:[cat._id],cuisines:['Newari'],tags:['local favourites'],
 images:[{url:'https://images.unsplash.com/photo-1547592180-85f173990554?w=1200',alt:'Food spread'}],
 location:{type:'Point',coordinates:[85.324,27.673]},status:'published'
});
if(!await Creator.exists({name:'Sample Food Creator'})) await Creator.create({name:'Sample Food Creator',platforms:[{name:'YouTube',profileUrl:'https://youtube.com'}],description:'Development sample creator.'});
console.log('Seed complete.'); process.exit(0);
