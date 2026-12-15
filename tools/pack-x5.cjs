process.chdir(__dirname+'/..')
const fs=require('node:fs')
fs.writeFileSync('data/x5-data.js','// BMW Car IT, adapted under CC BY 4.0. See docs/X5.md\nconst x5Data="'+fs.readFileSync('assets/refined/X5.glb').toString('base64')+'"\n')
