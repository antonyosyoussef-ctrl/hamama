const fs = require('fs');
const path = require('path');

const dirs = [
  'd:\\mobil app حمامة\\hamama-monorepo\\scripts\\load-tests\\scenarios',
  'd:\\mobil app حمامة\\hamama-monorepo\\scripts\\load-tests\\summaries',
  'd:\\mobil app حمامة\\hamama-monorepo\\apps\\admin\\app\\launch-readiness'
];

console.log('Creating directories...');
dirs.forEach(dir => {
  try {
    fs.mkdirSync(dir, { recursive: true });
    console.log('✓ Created: ' + dir);
  } catch (err) {
    console.error('✗ Failed to create ' + dir + ': ' + err.message);
  }
});
console.log('Done!');
