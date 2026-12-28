// Bits encode agreement with (FF, FT, TF, TT), never today's truth value.
const pMask=12,qMask=10;
const maskNames=['⊥','¬p ∧ ¬q','¬p ∧ q','¬p','p ∧ ¬q','¬q','p ⊕ q','¬(p ∧ q)',
  'p ∧ q','p ↔ q','q','p → q','p','q → p','p ∨ q','⊤'];
// Generate one shortest-depth witness for each truth condition. The loop ends
// exactly when applying N to every available pair adds no new truth condition.
function twoVariableClosure(){
  const seen=new Map([[pMask,[]],[qMask,[]]]),layers=[[pMask,qMask]];
  for(;;){
    const before=[...seen.keys()],next=[];
    for(const [i,a] of before.entries())for(const b of before.slice(i)){
      const mask=(~(a|b))&15;
      if(seen.has(mask))continue;
      seen.set(mask,a===b?[a]:[a,b]);next.push(mask);
    }
    if(!next.length)break;
    layers.push(next);
  }
  return {layers,seen};
}
const closure=twoVariableClosure();

// Preserve indices of the original world, including its eight initially open links.
const layers=[[[0,1],[2,6],[6,7],[7,10],[5,4],[8,11],[12,14],[9,13]],[[1,6],[2,3],[3,5],[7,9],[9,10],[10,13],[11,12],[5,11]],[[7,0],[5,2],[6,8],[8,5],[4,12],[11,13],[14,11],[0,6]],[[1,2],[3,4],[5,12],[7,8],[10,8],[13,14],[6,5],[10,11]]];
const openLinks=[[0,9],[1,5],[3,12],[6,10],[2,8],[8,12],[10,14],[4,14]];
const edges=layers.flatMap((pairs,layer)=>pairs.map(([a,b])=>({a,b,layer}))).concat(openLinks.map(([a,b],i)=>({a,b,layer:i%4})));
const oldEdgeCount=edges.length;
// The coordinates belong to the world. A point has one position even when
// it is an argument of several operations and a member of another picture.
const detailCoords=[
  [-.80,-.47],[-.42,-.74],[0,-.77],[.42,-.74],[.82,-.43], // a–e
  [.41,-.17],[-.76,-.18],[-.93,.12],[.30,-.48],[-.30,-.48], // f–j
  [-.41,-.17],[0,.17],[.91,.14],[-.61,.17],[-.61,.54], // k–o
  [0,-.17],[-.31,.17],[.31,.17],[.61,.17], // α–δ
  [-.37,.61],[-.126,.67],[.126,.67],[.37,.61],[.61,.54], // ε–ι
  [-.28,.85],[.24,.87],[-.79,.40],[.80,.42] // κ–ν
];
const letters=Array.from('abcdefghijklmnoαβγδεζηθικλμν');
// Inject the old four ranks into world vertices. The two paths j-k-l and
// i-f-l meet at l. Neither the paths nor the other operations get copies.
const vertexOf=new Map([
  [12,9],[10,8],
  [3,10],[1,15],[5,5],
  [0,13],[4,16],[8,11],[2,17],[14,18],
  [15,14],[11,19],[9,20],[7,21],[6,22],[13,23]
]);
const maskAt=new Map(Array.from(vertexOf,([mask,v])=>[v,mask]));
// Edge curvature is measured in world radii. Keep routes past intermediate
// ranks clear of their vertices, including when all notation is turned off.
const worldBends={1:.28,3:.17,5:.07,6:-.16,8:-.10,10:-.11,11:.04,14:.33,16:-.07,
  17:-.02,18:-.61,20:-.12,21:-.26,22:.22,26:-.06,27:-.30,28:.035,30:-.35,
  32:.04,33:-.16,34:-.03,35:.18,36:-.08,37:-.15,38:-.03,39:.66};
edges.forEach((e,i)=>e.bend=worldBends[i]||0);
// Intern each directed pair once. Incoming and outgoing lists contain only
// indices into edges, never a second connection or a second existence bit.
function worldLink(a,b,bend=0){
  const existing=edges.findIndex(e=>e.a===a&&e.b===b);
  if(existing!==-1)return existing;
  edges.push({a,b,layer:edges.length%layers.length,bend});
  return edges.length-1;
}
const incoming=new Map(),outgoing=new Map(),wires=[];
const wireRoutes={'12.0':.22,'12.2':-.31,'10.4':.31,'1.14':-.12,'0.13':.08,'1.6':.009,'0.7':.08,'8.6':.18,'10.5':-.04,'3.4':.065,'0.11':.045};
for(const [to,parents] of closure.seen){
  incoming.set(to,[]);outgoing.set(to,[]);
  for(const from of parents){
    const id=worldLink(vertexOf.get(from),vertexOf.get(to));
    const edge=edges[id];
    edge.wire={from,to};edge.bend=wireRoutes[from+'.'+to]||0;
    incoming.get(to).push(id);outgoing.get(from).push(id);wires.push(id);
  }
}
// The sinks also participate in ordinary facts beyond the logical operations.
// Every point has an onward path for the two-step pictures in chapters 2–4.
for(const [a,b,bend] of [
  [7,26],[26,14],[26,13],[14,24],[19,26,.15],[19,24],[20,24],[21,25],[22,25],
  [23,27],[23,25],[24,25,.08],[25,27,.22],[27,12],[12,18,-.08],[18,27],[24,26,-.19]
])worldLink(a,b,bend);

// The first 74 addresses, including everyday links and the original 24
// strokes, stay valid when a saved reading is opened in the larger world.
const embeddedEdgeCount=edges.length;
const depictions=[{vertices:vertexOf,links:wires}];
// Each invocation depicts the immediately preceding subgraph. Its vertices
// and arrows are new facts in the same world, with independent existence bits.
// Correspondence is a reading of the graph. It adds no phantom world link.
function depictNetwork(previous){
  const vertices=new Map(),projection=new Map();
  for(const [mask,original] of previous.vertices){
    const v=letters.length;
    letters.push(letters[vertexOf.get(mask)]+(depictions.length===1?'′':'″'));
    vertices.set(mask,v);projection.set(original,v);
  }
  const links=previous.links.map(ref=>{
    const e=edges[ref],id=worldLink(projection.get(e.a),projection.get(e.b),e.bend);
    edges[id].depicts=ref;
    return id;
  });
  return {vertices,links};
}
for(let level=1;level<=2;level++)depictions.push(depictNetwork(depictions[level-1]));

// Corresponding vertices use the same mask and corresponding arrows the
// same slot. The third subgraph has no direct projection onto the first.
const vertexRole=new Map(),edgeRole=new Map();
for(const [level,net] of depictions.entries()){
  for(const [mask,v] of net.vertices)vertexRole.set(v,{level,mask});
  net.links.forEach((id,slot)=>edgeRole.set(id,{level,slot}));
}
// Register ordinary connections in and out of the two depictions. Each of
// their six terminal vertices can participate in further two-arrow figures.
const firstImage=depictions[1].vertices,secondImage=depictions[2].vertices;
for(const [a,b,bend] of [
  [7,firstImage.get(12),-.09],[6,firstImage.get(3),.06],[13,firstImage.get(10)],
  [20,firstImage.get(5),.05],[11,firstImage.get(10),.10],
  [17,secondImage.get(12)],[23,secondImage.get(10)],[12,secondImage.get(10),.12],
  [18,secondImage.get(5),-.06],[firstImage.get(14),secondImage.get(0),.05],
  [secondImage.get(3),firstImage.get(5),-.12],[secondImage.get(15),firstImage.get(13)],
  [firstImage.get(15),26],[firstImage.get(11),26],[firstImage.get(9),24],
  [firstImage.get(7),24],[firstImage.get(6),25],[firstImage.get(13),24],
  [secondImage.get(15),25],[secondImage.get(11),24],[secondImage.get(9),25],
  [secondImage.get(7),25],[secondImage.get(6),27],[secondImage.get(13),27],
  [26,firstImage.get(0),-.08],[27,secondImage.get(14),.08],[secondImage.get(14),12,.1]
])worldLink(a,b,bend);

// The drawing is specified in units of the world's radius. Each child
// applies this same similarity to every vertex, to κ and to both children.
// Keeping the parent and child origins local avoids growing coordinates.
const childScale=.46;
const offsets={A:[-.451,.251],B:[.451,.251]};
function withinBranch(letter,point){
  const [x,y]=offsets[letter];
  return [x+childScale*point[0],y+childScale*point[1]];
}
// A suffix is read outermost first. These short transforms are only used
// on the screen, never to store a deep position in floating point.
function insidePath(suffix,position){
  for(let i=suffix.length-1;i>=0;i--)position=withinBranch(suffix[i],position);
  return position;
}
const networkScale=.765;
const worldCoords=letters.map((_,v)=>{
  const place=vertexRole.get(v);
  if(!place)return ({
    0:[-.724,-.542],1:[-.328,-.809],2:[0,-.821],3:[.328,-.809],4:[.721,-.536],
    6:[-.79,-.277],7:[-.94,.014],12:[.94,.014],24:[0,.837],25:[.286,.811],
    26:[-.532,.713],27:[.532,.713]
  })[v];
  const [x,y]=detailCoords[vertexOf.get(place.mask)];
  const core=[x*networkScale,-.478+y*.472];
  return place.level?withinBranch(place.level===1?'A':'B',core):core;
});
// Preserve arrow curvature within all three copies. Ordinary links may
// span the whole disc and have their own routes around the copied signs.
const arcOverrides={0:.08,1:.18,2:.08,3:.08,4:-.08,6:-.24,7:.22,8:.06,
  11:-.15,14:.12,16:-.14,20:-.1,25:-.07,26:-.11,27:-.18,32:.04,34:-.06,
  39:.19,57:.22,58:-.38,59:-.4,60:.18,61:.13,62:.15,63:-.04,64:.04,65:-.15,
  66:-.14,67:-.21,68:.066,69:.08,70:.19,72:-.30,73:.07,136:-.26,139:-.10,141:.14};
for(const [i,e] of edges.entries()){
  e.arc=edgeRole.has(i)?e.bend*.55*(edgeRole.get(i).level?childScale:1):arcOverrides[i]??e.bend*.55;
}
const solidCount=layers.flat().length;
const initial=edges.map((_,i)=>i<solidCount||i>=oldEdgeCount);

// Read the two terminal strokes ι′ → κ and ε″ → κ together. Each terminal
// stands for its entire inscription here, not for its local Boolean mask.
// This conjunction uses existing world links and adds no existence bits.
const junction=letters.indexOf('κ');
const junctionLinks=[firstImage.get(13),secondImage.get(11)].map(a=>
  edges.findIndex(e=>e.a===a&&e.b===junction));
