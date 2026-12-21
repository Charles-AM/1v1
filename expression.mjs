// Drive the original VRoid shapes from the simulation clock. Never blink
// during a strike, or add a second blink while the eyes are squeezed shut.
export function expression(id,t,effort,pain,ko){
  const focus=[.24,.34,.16,.31,.20][id];
  const blink=(t+37*id+73)%(184+id*17);
  const lid=ko?1:Math.max(.89*pain,Math.max(0,1-Math.abs(blink-4)/4)*(1-effort));
  return {
    Fcl_BRW_Angry:ko?0:focus+.34*effort+.25*pain,
    Fcl_EYE_Angry:(focus+.32*effort)*(1-lid),
    Fcl_EYE_Close:lid,
    Fcl_MTH_I:.28*effort+.32*pain,
    Fcl_MTH_A:ko?.15:.13*effort+.29*pain
  };
}
