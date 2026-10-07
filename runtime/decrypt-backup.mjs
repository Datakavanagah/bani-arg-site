import { createDecipheriv, createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const [, , inputName, outputName] = process.argv;
const secret = process.env.INTEGRATIONS_ENCRYPTION_KEY || "";
if (!inputName || !outputName) throw new Error("Usage: npm run backup:decrypt -- <encrypted-file> <output-json>");
if (secret.length < 32) throw new Error("INTEGRATIONS_ENCRYPTION_KEY must contain at least 32 characters");

const envelope = JSON.parse(await readFile(resolve(inputName), "utf8"));
if (envelope.format !== "bani-arg-encrypted-backup" || envelope.version !== 1 || envelope.algorithm !== "AES-256-GCM") throw new Error("Unsupported backup format");
const packed = Buffer.from(envelope.data, "base64");
if (packed.length < 17) throw new Error("Invalid encrypted backup");
const ciphertext = packed.subarray(0, -16);
const tag = packed.subarray(-16);
const key = createHash("sha256").update(`backup:${secret}`).digest();
const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(envelope.iv, "base64"));
decipher.setAuthTag(tag);
const plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
await writeFile(resolve(outputName), plaintext, { mode: 0o600, flag: "wx" });
console.log("Backup decrypted successfully.");
