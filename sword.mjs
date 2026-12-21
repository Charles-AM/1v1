// Nari's one-handed jian. Coil, drive, arm pitch, elbow bend, blade elevation,
// edge roll, projected reach, hip turn and shoulder turn (radians).
// Reach retracts the point during preparation and recovery.
export const restingReach=.61;
const thrust=[
  [.56, 0, .24, 1.57, .01, .32,.48, -0.14, -0.22],
  [0, .81, 1.21, .51, 0, .24,1, 0.22, 0.51],
  [0, .59, 1.05, .85,-.02, .23,.87, 0.15, 0.38],
  [0, .14, .38, 1.35, .09, .15,.69, 0.03, 0.09]
];
const rising=[
  [.63, 0, .32, 1.52,-.31, .58,.46, -0.18, -0.29],
  [0, .82, 1.23, .68, .03, .17,1, 0.37, 0.87],
  [0, .67, 1.46, .94, .41,-.32,.64, 0.38, 1.26],
  [0, .19, .61, 1.33, .28,-.16,.57, 0.17, 0.82]
];
const pierce=[
  [.76, 0, .31, 1.89, .12, .38,.48, -0.19, -0.35],
  [0, 1, 1.48, .21, .04, .31,1, 0.29, 0.64],
  [0, .83, 1.38, .37, .04, .31,.91, 0.23, 0.55],
  [0, .18, .36, 1.4, .11, .16,.6, 0.04, 0.12]
];
const sweep=[
  [.97, 0, .56, 1.29,-.32, .94,.24, -0.28, -0.41],
  [0, .96, 1.35, .54,-.04, .67,1, 0.56, 0.91],
  [0, .78, 1.46, .86, .32, .28,.73, 0.59, 1.45],
  [0, .24, .57, 1.37, .36, .15,.61, 0.31, 0.83]
];
const petal=[
  [.88, 0, .42, 1.72,-.37, .58,.43, -0.22, -0.32],
  [0, .95, 1.45, .57, .03, .15,1, 0.42, 0.85],
  [0, .78, 1.67, .8, .58,-.26,.67, 0.46, 1.22],
  [0, .24, .77, 1.31, .38,-.15,.56, 0.17, 0.64]
];
const ultimate=[
  [1, 0, .55, 1.83,-.24, 1.12,.18, -0.3, -0.46],
  [0, 1, 1.53, .38, .02, .75,1, 0.52, 0.99],
  [0, .86, 1.56, .78, .42, .13,.45, 0.61, 1.51],
  [0, .22, .47, 1.36, .33,-.05,.53, 0.31, 0.82]
];

// Monotone cubic interpolation keeps velocity continuous through contact
// without overshooting at the reversal of a cut.
function tangent(a,b){
  return a*b>0?2*a*b/(a+b):0;
}
export function swordSample(a,guard){
  const {key,follow,m,t}=a;
  const cut=key==='ult'?ultimate:key==='skill'?petal:key==='heavy'?sweep:
    follow===2?pierce:follow===1?rising:thrust;
  const idle=[0,0,.22,1.10,guard,.08,restingReach,0,0];
  const impact=a.cutImpact??m.wind+1,tail=m.total-impact;
  const turn=key==='light'?(follow===2?5:4):Math.round(impact*.48);
  const times=[0,turn,impact,impact+Math.round(tail*.25),impact+Math.round(tail*.57),m.total];
  // A cancel starts at the actual outgoing pose, even on late input.
  const start=a.previousCut&&t<=impact?swordSample(a.previousCut,guard):idle;
  const frames=[start,...cut,idle];
  let i=0;
  while(i<4&&t>times[i+1])i++;
  const span=times[i+1]-times[i],phase=(t-times[i])/span;
  return frames[i].map((x,k)=>{
    // The hips start unwinding before the shoulders, then settle beneath
    // them. Warp only the drive phase and leave both endpoint speeds intact.
    const u=k===7&&i===1?phase+2.4*phase**2*(1-phase)**2:phase;
    const slope=j=>(frames[j+1][k]-frames[j][k])/(times[j+1]-times[j]);
    const v=slope(i);
    const entry=i?tangent(slope(i-1),v):0;
    const exit=i<4?tangent(v,slope(i+1)):0;
    return x+span*u*(v*u*(3-2*u)+(1-u)*(entry*(1-u)-exit*u));
  });
}
