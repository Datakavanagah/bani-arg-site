import { pbkdf2Sync, randomBytes } from "node:crypto";

const password = process.env.PASSWORD_TO_HASH;
if (!password || password.length < 10) {
  console.error("PASSWORD_TO_HASH must contain at least 10 characters.");
  process.exit(1);
}

const salt = randomBytes(16);
const derived = pbkdf2Sync(password, salt, 100_000, 32, "sha256");
console.log(`pbkdf2$100000$${salt.toString("base64url")}$${derived.toString("base64url")}`);
