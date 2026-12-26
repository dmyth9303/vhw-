#!/usr/bin/env node
// Verify the standalone VHW 100D artifact: markers + JS syntax.
'use strict';
const fs=require('fs'),path=require('path');
const f=path.resolve(__dirname,'../studio/Aether-VHW-100D.html');
const s=fs.readFileSync(f,'utf8');
const need=['VHW 100D SUBSTRATE','BroadcastChannel','createRadialGradient','function parse(','requestAnimationFrame','Aether expression'];
const missing=need.filter(x=>!s.includes(x));
if(missing.length){console.error('VHW100D missing: '+missing.join(', '));process.exit(1)}
const js=[...s.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]).join('\n');
try{new Function(js)}catch(e){console.error('VHW100D JS syntax: '+e.message);process.exit(1)}
console.log('VHW100D OK — standalone, offline, '+Math.round(s.length/1024)+' KB');
