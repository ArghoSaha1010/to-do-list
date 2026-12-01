import 'dotenv/config';

const required = ['MONGODB_URI', 'SESSION_SECRET'];
for (const name of required) {
  if (!process.env[name]) throw new Error(`Missing required environment variable: ${name}`);
}

function resolveMongoUri(uri, password) {
  if (password === undefined || password === '') return uri;

  let parsed;
  try {
    parsed = new URL(uri);
  } catch {
    throw new Error('MONGODB_URI must be a valid mongodb:// or mongodb+srv:// connection string.');
  }

  if (!['mongodb:', 'mongodb+srv:'].includes(parsed.protocol) || !parsed.username) {
    throw new Error('To use MONGODB_PASSWORD, MONGODB_URI must include a MongoDB username and a valid MongoDB URI.');
  }

  // Assigning through URL.password percent-encodes reserved characters so the
  // password can be stored separately without corrupting the connection URI.
  parsed.password = password;
  return parsed.toString();
}

const mongoUri = resolveMongoUri(process.env.MONGODB_URI, process.env.MONGODB_PASSWORD);

export const env = Object.freeze({
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT || 4000),
  mongoUri,
  frontendOrigins: (process.env.FRONTEND_ORIGIN || 'http://localhost:3000').split(',').map((origin) => origin.trim()).filter(Boolean),
  cookieName: process.env.SESSION_COOKIE_NAME || 'todo_session',
  sessionDays: Math.min(Math.max(Number(process.env.SESSION_DAYS || 14), 1), 30),
  sessionSecret: process.env.SESSION_SECRET,
});
