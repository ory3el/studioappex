const fs=require('fs'),QR=require('qrcode'),mesas=require('../public/mesas.js');
const base=(process.env.BASE_URL||'http://studioappex.pages.dev/smartmenu/public').replace(/\/$/,'');
(async()=>{let h='';for(const[c,n]of Object.entries(mesas)){const f=`mesa-${String(n).padStart(2,'0')}.png`,url=`${base}/${c}`;
 await QR.toFile('public/qr/'+f,url,{width:900,margin:4});
 h+=`<div class="item"><a href="/qr/${f}" target="_blank"><img src="/qr/${f}" width="120" alt="QR da mesa ${n}"></a><span>Mesa ${n}<br><small>${url}</small></span><a class="btn" href="/qr/${f}" download>Baixar</a></div>`}
 fs.writeFileSync('public/admin.html',`<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>QR Codes</title><link rel="stylesheet" href="/style.css"><main><h2>QR Codes das mesas (demonstração)</h2>${h}</main>`)})();
