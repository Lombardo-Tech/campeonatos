import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';

await mkdir('www/js', { recursive: true });
for (const folder of ['css', 'img']) {
  await cp('../' + folder, 'www/' + folder, { recursive: true });
}
for (const file of ['public', 'registration', 'matchday', 'private-bets', 'bracket', 'common', 'knockout', 'firebase', 'acta', 'crests', 'champion','podium-share']) {
  await cp('../js/' + file + '.js', 'www/js/' + file + '.js');
}
const html = await readFile('../index.html', 'utf8');
const app = html.replace('<body class="public-page">', '<body class="public-page mobile-app">')
  .replace('<script defer src="js/install.js"></script>', '')
  .replace('<link rel="manifest" href="manifest.webmanifest">', '')
  .replace(/<nav>.*?<\/nav>/, '')
  .replace(/<footer>.*?<\/footer>/, '')
  .replace(/<script>if\('serviceWorker'.*?<\/script>/, '<script src="tabs.js"></script>');
await cp('tabs.js', 'www/tabs.js');
await writeFile('www/index.html', app);
