# MithoMasino

A modular MERN food-discovery platform for Kathmandu Valley.

## Requirements
- Node.js 20+
- MongoDB 7+
- Cloudinary account (optional; local URL support is available for development)

## Run locally
1. Copy `server/.env.example` to `server/.env` and set `MONGO_URI`, `JWT_SECRET`.
2. Copy `client/.env.example` to `client/.env`.
3. In one terminal:
   ```bash
   cd server && npm install && npm run dev
   ```
4. In another:
   ```bash
   cd client && npm install && npm run dev
   ```
5. Open http://localhost:5173. API health: http://localhost:5000/api/v1/health

Create an admin by registering normally, then promote the account directly in MongoDB:
```js
db.users.updateOne({ email: "you@example.com" }, { $set: { role: "admin" } })
```

## Environment
See `server/.env.example` and `client/.env.example`. Never commit real secrets.

## Notes
- This is a complete runnable application foundation with working authentication, place discovery, creator profiles/reviews, favorites, and protected admin CRUD.
- Map tiles use OpenStreetMap. Configure a compliant routing/geocoding provider before production travel-time features.
- Image uploads are represented by URL fields; connect Cloudinary credentials in the image-storage integration before enabling direct uploads.
- Seed development data with `npm run seed`.
