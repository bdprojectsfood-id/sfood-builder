const fs = require('fs'), vm = require('vm');
require('./mock.js');
const src = ['rahasia_core.gs', 'Kode.gs'].map((f) => fs.readFileSync(f, 'utf8')).join('\n');
vm.runInThisContext(src, { filename: 'gas-bundle.js' });
const tests = fs.readFileSync('tests.js', 'utf8');
vm.runInThisContext(tests, { filename: 'tests.js' });
