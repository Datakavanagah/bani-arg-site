import { pbkdf2Sync, randomBytes } from "node:crypto";

const password = process.env.PASSWORD_TO_HASH;
if (!password || password.length < 10) {
  console.error("PASSWORD_TO_HASH must contain at least 10 characters.");
  process.exit(1);
}

const salt = randomBytes(16);
const iterations = 310_000;
const derived = pbkdf2Sync(password, salt, iterations, 32, "sha256");
console.log(`pbkdf2$${iterations}$${salt.toString("base64url")}$${derived.toString("base64url")}`);
