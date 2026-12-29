// Reserve the maximum cost before a call. At most 1,000 calls across all revisions per UTC month.
// On any metering fault, fail closed. No client identifiers or prompts in the counter.
const pool = 5,
  ceiling = 1000;
let credits = 0,
  month = '',
  pending: Promise<void> | null = null;
export async function take(allocate: (month: string) => Promise<number>, now = new Date()): Promise<boolean> {
  const key = now.toISOString().slice(0, 7);
  if (month !== key) {
    credits = 0;
    month = key;
  }
  if (!credits) {
    if (!pending)
      pending = allocate(key)
        .then(n => {
          if (month === key) credits = n;
        })
        .finally(() => {
          pending = null;
        });
    await pending;
  }
  if (month !== key || credits < 1) return false;
  credits--;
  return true;
}
let token = '',
  expires = 0;
async function credential() {
  if (Date.now() < expires) return token;
  const r = await fetch(
    'http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token',
    { headers: { 'Metadata-Flavor': 'Google' }, signal: AbortSignal.timeout(1200) }
  );
  if (!r.ok) throw Error('identity');
  const data = await r.json();
  if (!data.access_token) throw Error('identity');
  expires = Date.now() + (Number(data.expires_in) - 120) * 1000;
  token = data.access_token;
  return token;
}
let exhausted = '';
export async function allocate(key: string): Promise<number> {
  if (exhausted === key) return 0;
  const bucket = process.env.COUNTER_BUCKET;
  if (!bucket) throw Error('no meter');
  const auth = { Authorization: 'Bearer ' + (await credential()) };
  const path = '/storage/v1/b/' + bucket + '/o',
    file = 'meter-' + key;
  for (let n = 0; n < 3; n++) {
    const read = await fetch('https://storage.googleapis.com' + path + '/' + file + '?alt=media', {
      headers: auth,
      signal: AbortSignal.timeout(2200),
    });
    if (!read.ok && read.status !== 404) throw Error('read meter ' + read.status);
    const gen = read.ok ? read.headers.get('x-goog-generation') : '0';
    const used = read.ok ? Number((await read.json()).used) : 0;
    if (!gen || !Number.isSafeInteger(used) || used < 0) throw Error('invalid meter');
    if (used + pool > ceiling) {
      exhausted = key;
      return 0;
    }
    const write = await fetch(
      'https://storage.googleapis.com/upload' +
        path +
        '?uploadType=media&name=' +
        file +
        '&ifGenerationMatch=' +
        gen,
      {
        method: 'POST',
        headers: { ...auth, 'content-type': 'application/json' },
        body: JSON.stringify({ used: used + pool }),
        signal: AbortSignal.timeout(2200),
      }
    );
    await write.body?.cancel();
    if (write.ok) return pool;
    if (write.status !== 412 && write.status !== 429) throw Error('write meter ' + write.status);
    await new Promise(resolve => setTimeout(resolve, 300 * (n + 1)));
  }
  return 0;
}
