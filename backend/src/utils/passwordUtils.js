import bcrypt from "bcryptjs";

const BCRYPT_ROUNDS = 12;
// Pre-computed dummy bcrypt hash (cost 12) for timing-safe comparison on unknown users
const DUMMY_PASSWORD_HASH = "$2b$12$C6UzMDM.H6dfI/f/IKxGhu6cY1Q7p4l3e1G7f3oK1j8L9m0n1o2p3";

export async function hashPassword(plainPassword) {
  return bcrypt.hash(String(plainPassword), BCRYPT_ROUNDS);
}

export async function verifyPassword(plainPassword, passwordHash) {
  const target = passwordHash || DUMMY_PASSWORD_HASH;
  const matched = await bcrypt.compare(String(plainPassword), target);
  return Boolean(passwordHash) && matched;
}
