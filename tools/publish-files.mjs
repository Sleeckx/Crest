import {copyFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const output=['.nojekyll','index.html','update.html','manifest.webmanifest','icon-192.png','icon-512.png','icon-maskable-512.png','sw.js'];
for(const name of output)await copyFile('build/pages/'+name,name);
console.log('Updated Pages files. Review and commit the files together to publish.');
