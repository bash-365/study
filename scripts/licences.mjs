// Collects the licences of everything that ends up in dist/, as they ask for, in assets/licences.txt.
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';

const json = (path) => JSON.parse(readFileSync(path, 'utf8'));
const found = new Map();
const visit = (name) => {
  if (found.has(name)) return;
  const dir = `node_modules/${name}`;
  const { version, license, dependencies = {} } = json(`${dir}/package.json`);
  const file = readdirSync(dir).find((entry) => /^licen[cs]e/i.test(entry));
  if (!file) throw new Error(`${name} has no licence file`);
  found.set(
    name,
    `${name} ${version} (${license})\n\n${readFileSync(`${dir}/${file}`, 'utf8').trim()}`
  );
  for (const next of Object.keys(dependencies)) if (existsSync(`node_modules/${next}`)) visit(next);
};
Object.keys(json('package.json').dependencies).forEach(visit);
const own = `study ${json('package.json').version} (MIT), ${json('package.json').homepage}\n\n${readFileSync('LICENSE', 'utf8').trim()}`;
const rule = `\n\n${'-'.repeat(80)}\n\n`;
writeFileSync('dist/assets/licences.txt', `${[own, ...[...found.values()].sort()].join(rule)}\n`);
const script = readFileSync('dist/assets/study.js', 'utf8');
writeFileSync(
  'dist/assets/study.js',
  `/*! Licences of what is in this file: licences.txt */\n${script}`
);
