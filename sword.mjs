// Nari's cuts, in fighter space. Each row describes the chamber, contact,
// follow-through or return. The shoulder leads and the blade trails the turn.
//                         coil, drive, arm pitch, elbow bend, blade angle, wrist roll
const down=[
  [.59, 0, .53, 1.38, 1.59,-.22],
  [0, .88, 1.47, .49,-.31, .14],
  [0, .74, 1.06, .73,-.88, .41],
  [0, .17, .37, 1.29,-.32, .66]
];
const rising=[
  [.59, 0, .08, 1.28,-1.14, .48],
  [0, .84, 1.26, .58,-.03, .09],
  [0, .67, 1.78, .76, 1.02,-.28],
  [0, .19, .86, 1.17, 1.51,-.23]
];
const thrust=[
  [.71, 0, .36, 1.85, .29, .68],
  [0, 1, 1.46, .17,-.07, .45],
  [0, .87, 1.33, .41,-.21, .27],
  [0, .12, .21, 1.47, .18, .18]
];
const heavy=[
  [1, 0, 2.16, 1.27, 2.17,-.25],
  [0, .95, 1.54, .45,-.34, .19],
  [0, .84, .81, .76,-1.12, .54],
  [0, .21, .27, 1.21,-.45, .75]
];
const petal=[
  [1, 0, .23, 1.78,-1.06, .51],
  [0, .95, 1.45, .57, .04, .12],
  [0, .78, 1.92, .78, 1.16,-.29],
  [0, .24, .98, 1.35, 1.64,-.17]
];
const ultimate=[
  [1, 0, 2.39, .97, 2.43,-.34],
  [0, 1, 1.57, .29,-.24, .19],
  [0, .91, .87, .63,-1.21, .52],
  [0, .19, .15, 1.34,-.57, .81]
];

// Monotone cubic interpolation keeps velocity continuous through contact
// without overshooting at the reversal of a cut.
function tangent(a,b){
  return a*b>0?2*a*b/(a+b):0;
}
export function swordSample(a,guard){
  const {key,follow,m,t}=a;
  const cut=key==='ult'?ultimate:key==='skill'?petal:key==='heavy'?heavy:
    follow===2?thrust:follow===1?rising:down;
  const idle=[0,0,.22,1.10,guard,.08];
  const impact=a.cutImpact??m.wind+1,tail=m.total-impact;
  const turn=key==='light'?(follow===2?5:4):Math.round(impact*.48);
  const times=[0,turn,impact,impact+Math.round(tail*.25),impact+Math.round(tail*.57),m.total];
  // A cancel starts at the actual outgoing pose, even on late input.
  const start=a.previousCut&&t<=impact?swordSample(a.previousCut,guard):idle;
  const frames=[start,...cut,idle];
  // A delayed second tap can arrive after the sword has returned to high guard.
  // Use a shorter preparation so the return cut never whips down in four ticks.
  if(cut===rising&&start[4]>0){
    frames[1]=[...cut[0]];
    frames[1][4]+=.48*start[4];
  }
  let i=0;
  while(i<4&&t>times[i+1])i++;
  const span=times[i+1]-times[i],u=(t-times[i])/span;
  return frames[i].map((x,k)=>{
    const slope=j=>(frames[j+1][k]-frames[j][k])/(times[j+1]-times[j]);
    const v=slope(i);
    const entry=i?tangent(slope(i-1),v):0;
    const exit=i<4?tangent(v,slope(i+1)):0;
    return x+span*u*(v*u*(3-2*u)+(1-u)*(entry*(1-u)-exit*u));
  });
}
