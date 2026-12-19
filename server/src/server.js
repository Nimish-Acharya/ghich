import 'dotenv/config';
import app from './app.js';
import { connectDB } from './config/db.js';
const port=process.env.PORT || 5001;
try { await connectDB(); app.listen(port,()=>console.log(`MithoMasino API running on ${port}`)); }
catch(err) { console.error('Startup failed:',err.message); process.exit(1); }
