// Build a single offline HTML file without third-party packages.
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
let page = readFileSync('index.html', 'utf8');
for (const src of ['core.js', 'ui.js']) {
  const code = readFileSync(src, 'utf8');
  if (/<\/script/i.test(code)) throw Error('Unexpected script ending in ' + src);
  page = page.replace('<script src="' + src + '"></script>', () => '<script>\n' + code + '</script>');
}
mkdirSync('dist', { recursive: true });
writeFileSync('dist/SubShift.html', page + '<!--\n' + readFileSync('LICENSE', 'utf8') + '-->\n');
