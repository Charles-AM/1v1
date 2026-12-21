// Original animation timing derived from front-kick reference descriptions:
// compact chamber, short extension, quick retraction and controlled recovery.
const ease=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
export function kickPhase(a){
  const contact=a.m.wind+1;
  const u=Math.max(0,a.t/contact),r=Math.max(0,(a.t-contact)/(a.m.total-contact));
  const air=a.form==='flying';
  const lift=ease(u/.48)*(1-ease((r-.28)/.62));
  const snap=ease((u-.48)/.52)*(1-ease(r/(air?.35:.27)));
  return {lift,snap,land:ease((r-.34)/.55)};
}
