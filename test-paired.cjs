// Run with node test-paired.cjs. Exercise the same layout and data model
// as the SVG, without a browser dependency or any saved reading.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const source=['graph','addresses','paired'].map(name=>
  fs.readFileSync(path.join(__dirname,'src',name+'.js'),'utf8')).join('\n');
const env={
  clamp:(n,a,b)=>Math.min(b,Math.max(a,n)),
  xy:(r,t,x,y)=>[x+r*Math.cos(t),y+r*Math.sin(t)],
  mDist:([a,b],[c,d])=>Math.hypot(a-c,b-d),
  avg:(u,v)=>u.map((x,i)=>(x+v[i])/2),
  delta:(a,b)=>Math.atan2(b[1]-a[1],b[0]-a[0]),
  branchName:level=>level===1?'A':'B',pi:Math.PI
};
const {pairLayout,pairCurve,pairVertex,treeStrokes,outerCorrespondences,flipOccurrence,setEverywhere,
  languageScope,depictions,vertexOf}=vm.runInNewContext(source+
  '\n;({pairLayout,pairCurve,pairVertex,treeStrokes,outerCorrespondences,flipOccurrence,setEverywhere,languageScope,depictions,vertexOf})',env);

// A path is embedded in the parent for its own side, sharing vertices
// with every parent alias. An omitted run must be explicit and exact.
function checkBranch(chain,address){
  assert.equal(chain.at(-1).path,address);
  for(const [i,node] of chain.entries()){
    assert.ok(address.startsWith(node.path));
    if(i){
      const parent=chain[i-1],next=address[parent.path.length];
      assert.equal(node.skip,node.path.length-parent.path.length-1);
      assert.equal(parent[next],node);
      assert.ok(parent.left<node.left&&node.right<parent.right);
      assert.ok(parent.top<node.top&&node.bottom<parent.bottom);
      assert.equal(parent.side.path,parent.path+(next==='A'?'B':'A'));
      assert.ok(next==='A'?node.x<parent.x:node.x>parent.x);
    }
    for(const level of [1,2]){
      const child=node[env.branchName(level)];
      for(const [mask,index] of depictions[level].vertices){
        if(child.skip)continue;
        assert.deepEqual(pairVertex(node,index),pairVertex(child,vertexOf.get(mask)));
      }
    }
  }
}

// Nested layout stays finite for an arbitrarily deep suffix. Every wire,
// including each κ input, has an equally scaled curve on either side.
for(const width of [282,400,574,782,940]){
  for(const suffix of ['','A','BAAAA','AAAABAB','B'.repeat(8),'AB'.repeat(1024)]){
    const {cx,left,right}=pairLayout(width,suffix);
    checkBranch(left,'A'+suffix);
    checkBranch(right,'B'+suffix);
    assert.ok(left[0].right<cx&&cx<right[0].left);
    const a=left.at(-1),b=right.at(-1);
    for(const id of treeStrokes){
      const l=pairCurve(a,id),r=pairCurve(b,id);
      for(const key of ['start','ctrl','end','center']){
        const [x,y]=l[key],[u,v]=r[key];
        assert.ok(a.left<x&&x<a.right&&a.top<y&&y<a.bottom);
        assert.ok(b.left<u&&u<b.right&&b.top<v&&v<b.bottom);
        assert.ok(Math.abs(y-v)<1e-9&&Math.abs((u-x)-(b.x-a.x))<1e-9);
      }
      assert.ok(Math.abs(l.length-r.length)<1e-9);
      if(id===31)assert.ok(l.length>25);
    }
  }
}

// Verify the two edit targets use their own bits, never an alias or
// the local truth value. Returning from the pair preserves both edits.
for(const id of treeStrokes){
  const original=['AAAAA','BAAAA','ABAAAA'].reduce((a,key)=>flipOccurrence(a,key,id),setEverywhere({},'',id,false));
  const first=outerCorrespondences(original,'ABAAAA',id).pairs.find(p=>p.letter==='B');
  assert.equal(first.from.path,'BBAAAA');
  assert.equal(first.to.path,'ABAAAA');
  assert.equal(first.match,false);
  const counts=a=>Array.from(languageScope(a).pictures.slice(1),p=>p.differenceCount);
  for(const side of ['from','to']){
    const change=flipOccurrence(original,first[side].path,id);
    const second=outerCorrespondences(change,first[side].path,id).pairs.find(p=>p.letter==='B');
    assert.equal(second.match,true);
    assert.deepEqual(counts(change),side==='from'?[4,0]:[3,0]);
    assert.deepEqual(flipOccurrence(change,first[side].path,id),original);
  }
  assert.deepEqual(counts(original),[3,1]);
}
console.log('Verified paired ancestry, siblings, 26 aligned curves, deep folds, and independent edits at both ends.');
