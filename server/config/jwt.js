const ALGORITHM = 'HS256';
const ISSUER = 'deploytrack';
const AUDIENCE = 'deploytrack-client';
const MIN_SECRET_BYTES = 32;

const isJwtSecretStrong = (secret) =>
  typeof secret === 'string' &&
  Buffer.byteLength(secret, 'utf8') >= MIN_SECRET_BYTES;

module.exports = {
  ALGORITHM,
  ISSUER,
  AUDIENCE,
  isJwtSecretStrong,
};
