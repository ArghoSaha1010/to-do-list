export function notFound(req, res) {
  res.status(404).json({ error: { message: 'Route not found' } });
}

export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  const isInputError = error.name === 'ZodError' || error.name === 'ValidationError' || error.name === 'CastError';
  const status = error.statusCode || (isInputError ? 400 : 500);
  const message = status >= 500 ? 'An unexpected server error occurred' : (error.name === 'ZodError' ? 'Please check the submitted fields' : error.message);
  if (status >= 500) console.error(error);
  res.status(status).json({ error: { message } });
}
