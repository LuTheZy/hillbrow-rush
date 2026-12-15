// Package local assets for file:// use, with no runtime fetches.
process.chdir(__dirname+'/..')
const fs=require('fs'),read=f=>fs.readFileSync('assets/'+f),b64=f=>read(f).toString('base64'),json=f=>JSON.parse(read(f))
const layers=fs.readdirSync('assets/city/layers').sort(),data={
 sky:b64('collection/sunset_jhbcentral.hdr'),
 layers:layers.map(f=>b64('city/layers/'+f)),layerNames:layers.map(f=>f.slice(3,-5)),
 photos:Object.fromEntries(['road','roadN','paving','pavingN','pavers','grass','dirt','leaves'].map(k=>[k,b64('city/'+k+'.webp')])),
 map:json('map/city.json'),mapBin:b64('map/city.bin'),
 people:json('people/people.json'),peopleBin:b64('people/people.bin'),
 faces:Object.fromEntries(json('people/people.json').people.map(p=>[p.name,b64('people/'+p.name+'.webp')])),
 fleet:json('fleet/fleet.json'),fleetBin:b64('fleet/fleet.bin')
}
const loader=read('../node_modules/three/examples/jsm/loaders/RGBELoader.js').toString().replace('import {','const {').replace("from 'three'","=THREE").split('export {')[0]
fs.writeFileSync('data/district-data.js','// RGBELoader from Three.js (MIT). Map data (c) OpenStreetMap contributors (ODbL). See lib/THREE-LICENSE.txt and docs/DISTRICT.md\n'+loader+'\nconst districtData='+JSON.stringify(data)+'\n')
console.log(fs.statSync('data/district-data.js').size>>20,'MB')
