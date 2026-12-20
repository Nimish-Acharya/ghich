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
- Map tiles use OpenStreetMap. In-app directions use OSRM for driving, Valhalla for walking, Transitous for public transport, and Nominatim for place-name lookup by default. Configure compliant providers with `VITE_ROUTING_URL`, `VITE_WALKING_ROUTING_URL`, `VITE_TRANSIT_ROUTING_URL`, and `VITE_GEOCODING_URL` before production use. Provider coverage varies (particularly for transit), so unavailable routes are reported rather than inferred. Selected origins and destinations are sent to the configured routing/geocoding provider; while navigating, the browser watches the user's location and sends an updated origin only if an off-route recalculation is needed.
- Image uploads are represented by URL fields; connect Cloudinary credentials in the image-storage integration before enabling direct uploads.
- Seed development data with `npm run seed`.
