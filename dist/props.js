// Each packed set shares one texture atlas. Each vertex contains
// position, normal, UV and an animation weight, quantized as nine signed shorts.
export async function loadProps(){
 const [furniture,fixtures]=await Promise.all([
  loadSet('./props/ward.bin',['window','curtain','fan','fern','chair','bed','trolley','radiator'],13),
  loadSet('./props/fixtures.bin',['pillar','clock','pendant','lamp'],14)
 ])
 return {...furniture,...fixtures}
}
async function loadSet(path,names,kind){
 const response=await fetch(new URL(path,import.meta.url))
 if(!response.ok)throw Error('Could not load the ward furniture.')
 const buffer=await response.arrayBuffer(), header=new DataView(buffer)
 let offset=0
 const models={}
 for(const name of names){
  const count=header.getUint32(offset,true), indexCount=header.getUint32(offset+4,true)
  offset+=8
  const vertices=new Int16Array(buffer,offset,count*9)
  offset+=vertices.byteLength
  const indices=new Uint16Array(buffer,offset,indexCount)
  offset+=indices.byteLength
  models[name]={vertices,indices,kind}
 }
 return models
}
