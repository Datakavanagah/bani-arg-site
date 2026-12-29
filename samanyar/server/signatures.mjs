import { generateKeyPairSync, sign, verify, scryptSync, timingSafeEqual, createHash } from 'node:crypto';

export function signatures(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS signing_keys(
 org TEXT NOT NULL,member TEXT NOT NULL, generation TEXT NOT NULL, public TEXT NOT NULL, secret TEXT,
 PRIMARY KEY(org,member,generation)) STRICT;`);
  const limits = new Map();
  function unlockBytes(u, password) {
    if (typeof password !== 'string' || !password || password.length > 256) return 400;
    const now = Date.now();
    let limit = limits.get(u.id);
    if (!limit || limit.until <= now) limits.set(u.id, (limit = { until: now + 60000, count: 0 }));
    if (++limit.count > 6) return 429;
    const row = db.prepare('SELECT * FROM credentials WHERE member=?').get(u.id);
    if (!row || !timingSafeEqual(row.digest, scryptSync(password, row.salt, 64))) return 406;
    limits.delete(u.id);
    const generation = row.salt;
    const passphrase = scryptSync(password, 'samanyar-signature-v1/' + generation, 32);
    let keys = db
      .prepare('SELECT * FROM signing_keys WHERE org=? AND member=? AND generation=?')
      .get(u.org, u.id, generation);
    if (!keys) {
      const pair = generateKeyPairSync('ed25519', {
        publicKeyEncoding: { format: 'pem', type: 'spki' },
        privateKeyEncoding: { format: 'pem', type: 'pkcs8', cipher: 'aes-256-cbc', passphrase },
      });
      db.prepare('INSERT INTO signing_keys VALUES(?,?,?,?,?)').run(
        u.org,
        u.id,
        generation,
        pair.publicKey,
        pair.privateKey,
      );
      keys = { secret: pair.privateKey };
    }
    return bytes => ({
      generation,
      value: sign(null, bytes, { key: keys.secret, passphrase }).toString('base64'),
    });
  }
  function unlock(u,password){
    const signer=unlockBytes(u,password);
    return typeof signer==='function'?(f,h)=>signer(message(u.org,f,h,f.body)):signer;
  }
  function message(org, f, h, body) {
    return Buffer.from(
      JSON.stringify([
        'samanyar-v1',
        org,
        f.id,
        f.number,
        f.author,
        f.organization,
        f.unit,
        f.form,
        f.formVersion,
        f.category,
        f.name,
        f.priority,
        f.title,
        body,
        f.party,
        f.value,
        f.fields,
        f.answers,
        f.doc,
        h.actor,
        h.action,
        h.at,
        h.note,
        h.from,
        h.index,
        h.version,
        h.stage,
        h.outcome,...(f.registry?[f.registry]:[]),
      ]),
    );
  }
  function history(org, f) {
    let body = f.body;
    return f.log
      .map((h) => ({ ...h }))
      .reverse()
      .map((h) => {
        if (h.previous != null) body = h.previous;
        if (!h.signature) return h;
        const { generation, value } = h.signature;
        const key = db
          .prepare('SELECT public FROM signing_keys WHERE org=? AND member=? AND generation=?')
          .get(org, h.actor, generation);
        let valid = false;
        try {
          valid = !!key && verify(null, message(org, f, h, body), key.public, Buffer.from(value, 'base64'));
        } catch {}
        return {
          ...h,
          signature: { valid, fingerprint: key ? createHash('sha256').update(key.public).digest('hex') : '' },
        };
      })
      .reverse();
  }
  return { unlock, unlockBytes, history };
}
