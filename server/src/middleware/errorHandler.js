export function notFound(req, res) {
  res.status(404).json({ success: false, message: `Route not found: ${req.originalUrl}` });
}
export function errorHandler(err, req, res, next) {
  const status = err.statusCode || (err.type === 'entity.too.large' ? 413 : err.name === 'ValidationError' ? 400 : err.code === 11000 ? 409 : 500);
  const message = err.code === 11000 ? 'A record with this value already exists.' :
    err.name === 'ValidationError' ? Object.values(err.errors).map(e => e.message).join(', ') :
    status === 413 ? 'Image must be 5 MB or smaller.' :
    status === 500 ? 'Something went wrong.' : err.message;
  if (process.env.NODE_ENV !== 'production') console.error(err);
  res.status(status).json({ success: false, message });
}
