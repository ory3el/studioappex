const http=require('http'),fs=require('fs'),path=require('path');
const root=path.join(__dirname,'public'),T={'.js':'text/javascript','.css':'text/css','.png':'image/png','.html':'text/html; charset=utf-8'};
http.createServer((q,r)=>{let f=path.join(root,path.normalize(q.url.split('?')[0]));
 if(!f.startsWith(root)||!fs.existsSync(f)||fs.statSync(f).isDirectory())f=path.join(root,'index.html');
 r.writeHead(200,{'Content-Type':T[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)}).listen(8080,()=>console.log('http://localhost:8080/hz4w02m'));
