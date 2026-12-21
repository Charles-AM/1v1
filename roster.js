'use strict';
// Loaded by the five-character build before a match is created.
function installRoster(duel){
  const profiles=[
    ['Nari','Plum Blossom Sword Master','Petal Step','Thousand Petals','#ff5368','#ffc5c9',4.8],
    ['Miro','Itto-Kami Successor','Iron Rush','Mountain Breaker','#528aff','#aed9ff',5.2],
    ['Jizo','Ice Cultivator','Flash Freeze','Winter Palace','#44cbeb','#c6fcff',4.2],
    ['Hikuto','Assassin Clan','Shadow Slip','Midnight Fang','#a176ff','#dfcaff',6.0],
    ['Yuzo','Martial Arts Heiress','Rising Heel','Sky Lotus','#ff9e42','#ffe0a2',5.45]
  ];
  const m=duel.move;
  duel.fighters.splice(0,2,...profiles.map(([name,style,skill,ultimate,color,glow,speed])=>
    ({name,style,skill,ultimate,color,glow,speed,training:true,stanceGap:135})));
  // Specials spend one segment of Focus. These properties apply to I only.
  const specials=[
    {height:166,stepOut:50,help:'Slash through the opening, then spring back on hit.'},
    {height:215,rush:true,guardDamage:52,help:'Rush back into range and break a weakened guard.'},
    {height:115,radius:64,help:'Trap a rival in ice. Step out of the frost to escape.'},
    {height:148,slip:true,help:'Dip under light strikes and close the gap.'},
    {height:221,antiAir:true,help:'Catch jumping rivals with a rising kick.'}
  ];
  duel.fighters.forEach((f,i)=>f.special=specials[i]);
  // Preferred center gaps. A clean follow-up can step into the opening
  // left by the last hit, while the initial thrust retains its normal reach.
  duel.fighters[0].sword={light:184,heavy:210,skill:198,ult:218};
  duel.fighters[0].followCut={...duel.moves[0].light,drive:36};
  // Keep the variants separate from the four base buttons and from classic Ren.
  // Center separation for an extended leg, including the foot and the
  // opponent's near surface. Distances are in unzoomed arena pixels.
  duel.fighters[1].kickGaps={front:184,roundhouse:187,sweep:192,flying:184};
  duel.fighters[2].techniques=[
    ['J','light','Rime Palm'],['K','heavy','Ice Tide'],['L','guard','Ice Ward'],
    ['U','dash','Dash'],['↑','jump','Jump'],['↓','duck','Duck']
  ];
  const yuzo=duel.fighters[4];
  // The first two hits leave room to switch legs. Finish with a push
  // for distance or drop the rear heel to stay close.
  yuzo.lotus={
    shin:m(8,4,15,174,42,21,2,34),
    palms:m(10,4,18,148,87,21,21,72),
    axe:m(15,5,16,172,115,26,3,55),
    fade:m(12,5,21,180,81,16,5,0)
  };
  yuzo.kickGaps={shin:174,crescent:173,axe:170,fade:180,skill:167,ult:167};
  yuzo.techniques=[
    ['J','palm','Silk Palm'],['J   J','shin','Shin Tap'],['J   J   J','palms','Twin Palms'],
    ['J   J   K','axe','Axe Heel'],['K','crescent','Crescent'],['← + K','fade','Fade Kick']
  ];
  duel.fighters[1].karate={
    cross:m(7,4,18,151,72,20,4,27),
    uppercut:m(10,4,23,141,116,28,6,36),
    roundhouse:m(13,5,23,179,132,24,23,33),
    sweep:m(14,5,24,165,87,31,5,23),
    flying:m(7,9,16,176,102,20,12,85),
    lunge:m(10,5,22,150,89,17,10,126),
    intercept:m(8,0,20,0,0,0,0,0),
    riposte:m(6,4,20,155,157,28,19,49)
  };
  duel.moves.splice(1,1,
    {light:m(7,4,15,149,55,15,4,19),heavy:m(16,6,21,166,150,25,14,46),
     skill:m(13,7,21,165,127,24,17,264,30),ult:m(22,10,31,190,310,36,18,180,100)},
    {light:m(10,5,17,164,57,16,6,16),heavy:m(22,7,27,216,132,24,10,18),
     skill:m(19,7,26,373,98,30,6,0,30),ult:m(30,9,35,418,274,43,12,12,100)},
    {light:m(6,3,14,140,43,14,3,26),heavy:m(15,5,23,170,112,20,9,62),
     skill:m(11,6,24,156,104,20,8,249,30),ult:m(18,8,33,190,268,33,15,245,100)},
    {light:m(7,4,14,146,46,16,3,31),heavy:m(16,5,19,179,126,23,11,44),
     skill:m(15,8,22,177,117,24,10,141,30),ult:m(23,9,32,176,295,34,16,170,100)});
}
if(typeof module!=='undefined')module.exports=installRoster;
