import { readFile, writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';

const project = new URL('../',import.meta.url);
const sources = ['config','data','log','analysis','world','ui','debug','main'];
const read = path => readFile(new URL(path,project),'utf8');

const [html,css,...modules] = await Promise.all([
  read('index.html'),
  read('src/style.css'),
  ...sources.map(name=>read(`src/${name}.js`)),
]);
const bundle = modules.map((source,index) => {
  const body = source.replace(/^import .* from '.+?';\r?\n/gm,'').replace(/^export (?=(const|function)\b)/gm,'');
  if (/^(import|export)\b/m.test(body)) throw new Error(`Unsupported module declaration in ${sources[index]}.js`);
  return `// ${sources[index]}.js\n${body}`;
}).join('\n');
const syntax = spawnSync(process.execPath,['--input-type=module','--check'],{ input:bundle,encoding:'utf8' });
if (syntax.status !== 0) throw new Error(syntax.stderr || 'Could not syntax-check the game bundle.');
const output = html
  .replace('<link rel="stylesheet" href="./src/style.css">',()=>`<style>\n${css}</style>`)
  .replace('<script type="module" src="./src/main.js"></script>',()=>`<script type="module">\n${bundle.replace(/<\/script/gi,'<\\/script')}</script>`);
await writeFile(new URL('STIGMA-prototype-01.html',project),output,'utf8');
console.log('Built STIGMA-prototype-01.html');
