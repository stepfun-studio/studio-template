const fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..'),read=(file)=>fs.readFileSync(path.join(root,file),'utf8');
let app=read('source/crow-app.js');
const actor=read('scripts/goose.js');
function replaceOnce(pattern,replacement){if(!app.match(pattern))throw Error('Missing expected source block: '+pattern);app=app.replace(pattern,()=>replacement);}
replaceOnce(/\/\/ Upright crow-person:[^\n]*\n[\s\S]*?(?=\/\/ Human is confined)/,actor+"\nconst goose=createPassageGoose(T),crow=goose.root;world.add(crow);crow.position.set(...P.start);dynamicRoots.push(crow);\n");
replaceOnce(/const walking=!!motion,walk=[^\n]*/, "goose.pose(bellTime>=0?'bell':motion?'walk':'idle',bellTime>=0?bellTime:time,routeLength);");
replaceOnce(/arm\.rotation\.z=bellTime<1\.4\?[^;]+;/,'');
app=app.replaceAll('The crow must stand','The goose must stand').replace('Pull the rope to mark a safe return.','Reach for the rope with your bill to mark a safe return.');
fs.writeFileSync(path.join(root,'scripts/app.js'),app);
const template=read('source/index.template.html').replace('Air Rights — A passage through winter','Air Rights — Bar-headed Goose').replace('<h1>Air Rights</h1>','<h1>Air Rights · Bar-headed Goose</h1>');
const font=fs.readFileSync(path.join(root,'runtime/SourceHanSansSC-Regular.otf')).toString('base64');
const html=template.replace('FONT_DATA',()=>font).replace('font/woff2','font/otf').replace("format('woff2')","format('opentype')").replace('/* THREE_BUNDLE */',()=>read('runtime/three.min.js').replace(/<\/script/gi,'<\\/script')).replace('/* APP_BUNDLE */',()=>app.replace(/<\/script/gi,'<\\/script'));
fs.writeFileSync(path.join(root,'index.html'),html);
console.log('Rebuilt index.html and scripts/app.js');
