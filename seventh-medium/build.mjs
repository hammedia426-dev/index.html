import { mkdirSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'

const source = await fetch('https://index-18-six.vercel.app/', { signal: AbortSignal.timeout(30000) })
assert(source.ok, 'Could not fetch the published Seventh Medium game')
const bytes = Buffer.from(await source.arrayBuffer())
const digest = createHash('sha256').update(bytes).digest('hex')
const original = '8ecf2aff87ccb1632448b38bccb55f2aa0355639f8fca4ed4ea14b2b8f874906'
const patched = '5be13a1e91637161619c74aa6fecf3dd5531330ab86f19f3c0179f95ac4fd489'
assert([original, patched].includes(digest), 'Published game source has changed')
let html = bytes.toString('utf8')
if (digest === patched) {
  mkdirSync('dist', { recursive: true })
  writeFileSync('dist/index.html', bytes)
  process.exit(0)
}
function replaceOnce(before, after) {
  assert.equal(html.split(before).length, 2, 'Expected exactly one match for: ' + before)
  html = html.replace(before, after)
}

replaceOnce(`  init(){
    if(this.ctx)return;
    try{
      this.ctx=new (window.AudioContext||window.webkitAudioContext)();
      this.master=this.ctx.createGain();this.master.gain.value=.35;
      this.master.connect(this.ctx.destination);
    }catch(e){this.enabled=false;}
  },`, `  init(){
    if(this.ctx)return;
    const AudioContext=window.AudioContext||window.webkitAudioContext;
    if(!AudioContext)return;
    try{
      const context=new AudioContext();
      const master=context.createGain();
      master.gain.value=.35;
      master.connect(context.destination);
      this.master=master;
      this.ctx=context;
    }catch{}
  },
  unlock(){
    if(!this.enabled)return;
    this.init();
    if(!this.ctx||this.ctx.state==='running'||this.resuming)return this.resuming;
    this.resuming=this.ctx.resume().catch(()=>{}).finally(()=>{this.resuming=null;});
    return this.resuming;
  },`)
replaceOnce(`    if(!this.enabled)return;
    this.init();
    if(!this.ctx)return;
    if(this.ctx.state==='suspended')this.ctx.resume();
    const t=this.ctx.currentTime;`, `    if(!this.enabled)return;
    if(this.ctx?.state!=='running'){
      if(navigator.userActivation&&!navigator.userActivation.hasBeenActive)return;
      return this.unlock()?.then(()=>{if(this.ctx?.state==='running')this.play(name);});
    }
    const t=this.ctx.currentTime;`)
replaceOnce(`  toggle(){this.enabled=!this.enabled;return this.enabled;},
};`, `  toggle(){
    this.enabled=!this.enabled;
    if(this.enabled)this.unlock();
    return this.enabled;
  },
};

for(const event of ['pointerdown','pointerup','keydown','click']){
  document.addEventListener(event,(input)=>{
    if(input.isTrusted)SFX.unlock();
  },{capture:true,passive:true});
}`)
mkdirSync('dist',{recursive:true})
writeFileSync('dist/index.html', html)
