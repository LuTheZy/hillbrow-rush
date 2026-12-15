const fs=require('node:fs')
fs.writeFileSync('x5-data.js','// BMW Car IT, adapted under CC BY 4.0. See X5.md\nconst x5Data="'+fs.readFileSync('assets/refined/X5.glb').toString('base64')+'"\n')
