const { spawn } = require('child_process');
const path = require('path');

const electronPath = require('electron');
const scriptPath = path.resolve(__dirname, 'generate-clean-invoice-pdf.cjs');

const env = { ...process.env };
delete env.ELECTRON_RUN_AS_NODE;

const child = spawn(electronPath, [scriptPath], {
  env,
  stdio: 'inherit'
});

child.on('close', (code) => {
  console.log('Electron exited with code:', code);
  process.exit(code);
});

