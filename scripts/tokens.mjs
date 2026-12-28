// Copies zer0's design tokens into src/styles/tokens.css, and records in design.json where they are from.
//   node scripts/tokens.mjs <checkout of bamr87/zer0-mistakes> [commit]
// The hub's constitution (§ 38) makes that repository the home of every colour, size and shadow here.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';

const [checkout, ref = 'origin/main'] = process.argv.slice(2);
if (!checkout) {
  console.error('node scripts/tokens.mjs <checkout of bamr87/zer0-mistakes> [commit]');
  process.exit(2);
}
const git = (...args) => execFileSync('git', ['-C', checkout, ...args], { encoding: 'utf8' });
const commit = git('rev-parse', ref).trim();
const names = ['colors', 'skins', 'typography', 'spacing', 'radius', 'shadows', 'motion', 'layers'];
const css = names
  .map((name) => git('show', `${commit}:_design-system/tokens/${name}.css`).trim())
  .join('\n\n');
const text = `/* Copied by scripts/tokens.mjs from bamr87/zer0-mistakes ${commit.slice(0, 12)}. Do not edit. */\n\n${css}\n`;
writeFileSync('src/styles/tokens.css', text);
writeFileSync(
  'design.json',
  `${JSON.stringify({ system: 'bamr87/zer0-mistakes', commit, tokens: names, sha256: createHash('sha256').update(text).digest('hex') }, null, 2)}\n`
);
console.log(`${names.length} token files of ${commit.slice(0, 12)}`);
