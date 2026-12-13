import {build} from 'esbuild'
import {readFile,writeFile} from 'node:fs/promises'
const bundle=await build({entryPoints:['main.js'],bundle:true,format:'iife',target:'es2020',minify:true,write:false,legalComments:'inline',define:{__QA__:process.argv.includes('--qa')?'true':'false'}})
const requireCSS=await readFile('theme.css','utf8')+'\n/* Three.js\n'+(await readFile('node_modules/three/LICENSE','utf8'))+' */\n'
const artwork=new Map(await Promise.all(['frostwake','knight','archer','guardian','rogue','rift'].map(async name=>{
  const data=await readFile(name+'.png')
  return [name,'data:image/png;base64,'+data.toString('base64')]
})))
const html=(await readFile('shell.html','utf8'))
  .replace('/* skin */',()=>requireCSS)
  .replace(/src="(\w+)\.png"/g,(src,name)=>artwork.has(name)?'src="'+artwork.get(name)+'"':src)
  .replace('/* source */',()=>bundle.outputFiles[0].text.replaceAll('</script','<\\/script'))
const file=process.argv.includes('--qa')?'qa.html':'../index.html'
await writeFile(file,html)
console.log(file,Math.round(html.length/1024),'KiB')
