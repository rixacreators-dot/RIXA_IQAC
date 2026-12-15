/* Save the project to GitHub: commit every change and push.
   Run: npm run save   (or double-click "Save to GitHub.bat")
   Optional message: npm run save -- "Added new SOP format" */
const { execSync } = require('child_process');
const run = (cmd, quiet) => execSync(cmd, { cwd: __dirname + '/..', stdio: quiet ? 'pipe' : 'inherit', encoding: 'utf8' });

try { run('git rev-parse --is-inside-work-tree', true); }
catch { console.error('This folder is not a git repository yet.'); process.exit(1); }

let remote = '';
try { remote = run('git remote get-url origin', true).trim(); } catch { /* no remote */ }
if (!remote) {
  console.error('No GitHub repository linked yet. Run:  gh auth login   and then ask to create the repository.');
  process.exit(1);
}

run('git add -A');
const changed = run('git status --porcelain', true).trim();
if (changed) {
  const msg = process.argv.slice(2).join(' ').trim() || 'Update portal ' + new Date().toLocaleString('en-IN');
  run(`git commit -q -m ${JSON.stringify(msg)}`);
  console.log('Committed: ' + msg);
} else {
  console.log('No new changes to commit.');
}
run('git push -u origin HEAD');
console.log('Saved to GitHub: ' + remote.replace(/\.git$/, ''));
