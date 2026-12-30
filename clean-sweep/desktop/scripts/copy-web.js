const fs = require('fs');
const path = require('path');

const src = path.resolve(__dirname, '..', '..', 'web', 'dist');
const dest = path.resolve(__dirname, '..', 'web-dist');

if (!fs.existsSync(src)) {
  console.error('Web build output not found at:', src);
  process.exit(1);
}

fs.rmSync(dest, { recursive: true, force: true });
fs.cpSync(src, dest, { recursive: true });
console.log('Copied CleanSweep web dist to desktop/web-dist');
