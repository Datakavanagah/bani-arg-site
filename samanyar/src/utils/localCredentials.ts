export type Credential = { salt: string; digest: string; version: 1 };
export type Credentials = Record<string, Credential | string>;

async function derive(password: string, salt: string) {
  const encode = (s: string) => new TextEncoder().encode(s);
  const key = await crypto.subtle.importKey('raw', encode(password), 'PBKDF2', false, ['deriveBits']);
  const bytes = await crypto.subtle.deriveBits({
    name: 'PBKDF2', hash: 'SHA-256', iterations: 600000, salt: encode(salt),
  }, key, 256);
  return btoa(String.fromCharCode(...new Uint8Array(bytes)));
}

export async function makeCredential(password: string): Promise<Credential> {
  const salt = crypto.randomUUID();
  return { version: 1, salt, digest: await derive(password, salt) };
}

export async function matchesCredential(value: Credentials[string] | undefined, password: string) {
  if (!password || !value) return false;
  if (typeof value === 'string') return value === password;
  return value.version === 1 && typeof value.salt === 'string' &&
    value.digest === await derive(password, value.salt);
}
