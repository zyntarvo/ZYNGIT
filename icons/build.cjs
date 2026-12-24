const { Resvg }=require("@resvg/resvg-js"),fs=require("node:fs")
const svg=fs.readFileSync(__dirname+"/mark.svg","utf8").replace(/^\uFEFF/,"").trim()
const sizes=[16,20,24,32,40,48,64,128,256]
const chunks=sizes.map(width=>new Resvg(svg,{fitTo:{mode:"width",value:width}}).render().asPng())
const header=Buffer.alloc(6+16*sizes.length)
header.writeUInt16LE(1,2);header.writeUInt16LE(chunks.length,4)
let off=header.length
chunks.forEach((chunk,i)=>{
 let k=6+i*16
 header[k]=header[k+1]=sizes[i]%256
 header.writeUInt16LE(1,k+4);header.writeUInt16LE(32,k+6)
 header.writeUInt32LE(chunk.length,k+8);header.writeUInt32LE(off,k+12);off+=chunk.length
})
fs.writeFileSync(__dirname+"/icon.ico",Buffer.concat([header,...chunks]))
fs.writeFileSync(__dirname+"/icon.png",chunks.at(-1))
const p=__dirname+"/../ui/art.js", art=fs.readFileSync(p,"utf8")
const templ=svg.replace('width="36" height="36"','class="zmark" width="${size}" height="${size}"').replace(/(ice|facet)/g,'$1${size}').replace(/\s*\n\s*/g,"")
const brand='const brand=(size=33,full=true)=>`<div class="brand">'+templ+'${full?\'<span>ZYN<em>GIT</em></span>\':""}</div>`'
fs.writeFileSync(p,art.replace(/^const brand=.*$/m,()=>brand))
