import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

// Run after signing the release and placing it in downloads/.
const root = new URL('../', import.meta.url);
const gradle = await readFile(new URL('mobile/android/app/build.gradle', root), 'utf8');
const code = Number(gradle.match(/versionCode\s+(\d+)/)[1]);
const version = gradle.match(/versionName\s+"(\d+(?:\.\d+){1,2})"/)[1];
const name = 'Campeonatos-V' + version + '.apk';
const apk = await readFile(new URL('downloads/' + name, root));
const sha256 = createHash('sha256').update(apk).digest('hex');
for (const path of ['app.html', 'js/install.js']) {
  const target = new URL(path, root);
  const source = await readFile(target, 'utf8');
  const updated = source.replace(/Campeonatos-V[\d.]+\.apk/g, name);
  if (!updated.includes(name)) throw new Error('Missing APK link in ' + path);
  await writeFile(target, updated);
}
await writeFile(new URL('android-version.json', root), JSON.stringify({code, version, sha256}, null, 2) + '\n');
