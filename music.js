'use strict';
// Zero-dependency Web Audio soundtrack for Arc Clash.
// Five looping themes (menu, three arena battle beats, match-over cadence)
// with dynamic climax overdrive, pause filtering, and ultimate ducking.
const Music = (() => {
  const midi = n => 440 * Math.pow(2, (n - 69) / 12);

  // 16-step (1-bar) rhythm cells: 0 = rest, 1 = normal hit, 2 = accented hit
  const KICK_MENU   = [2,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,1,0];
  const KICK_CLASH  = [2,0,0,1, 0,0,2,0, 0,1,2,0, 0,0,1,0];
  const KICK_FILL   = [2,0,1,0, 2,0,1,0, 2,1,2,1, 2,2,2,1];
  const KICK_FROST  = [2,0,0,0, 1,0,2,0, 0,0,2,0, 1,0,0,1];
  const KICK_WAR    = [2,0,2,0, 0,0,1,2, 2,0,2,0, 0,1,2,1];
  const KICK_WAR_F  = [2,0,2,0, 2,1,2,1, 2,2,1,2, 2,2,2,2];

  const RIM_MENU    = [0,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0];
  const RIM_CLASH   = [0,0,0,0, 2,0,0,1, 0,0,0,0, 2,0,1,0];
  const RIM_FROST   = [0,0,1,0, 2,0,0,0, 0,1,0,0, 2,0,0,1];
  const RIM_WAR     = [0,0,0,0, 2,0,0,0, 0,0,0,1, 2,0,2,0];

  const HAT_DRIVE   = [1,0,2,0, 1,0,2,0, 1,0,2,0, 1,1,2,0];
  const HAT_FROST   = [2,1,1,2, 1,1,2,1, 2,1,1,2, 1,2,1,1];
  const HAT_WAR     = [1,0,0,1, 2,0,0,1, 1,0,0,1, 2,0,1,0];

  const themes = {
    // 1. Fighter Select / How to Play — atmospheric Mount Hua standoff (D Hirajoshi)
    menu: {
      bpm: 114, gain: .18, cutoff: 2600, length: 64,
      taiko: [...KICK_MENU, ...KICK_MENU, ...KICK_MENU, 2,0,0,0, 0,0,1,0, 0,0,0,0, 1,0,2,0],
      rim:   [...RIM_MENU,  ...RIM_MENU,  ...RIM_MENU,  0,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,1,0],
      bass: [
        38,0,0,0, 0,0,0,0, 38,0,0,0, 0,0,45,0,
        34,0,0,0, 0,0,0,0, 34,0,0,0, 0,0,36,0,
        38,0,0,0, 0,0,0,0, 38,0,0,0, 0,0,41,0,
        36,0,0,0, 0,0,0,0, 33,0,0,0, 0,0,0,0
      ],
      pluck: [
        62,0,69,0, 70,0,74,0, 77,0,74,0, 70,0,69,0,
        58,0,65,0, 69,0,70,0, 74,0,70,0, 69,0,65,0,
        62,0,69,0, 70,0,74,0, 81,0,77,0, 74,0,70,0,
        60,0,67,0, 72,0,70,0, 69,0,65,0, 64,0,0,0
      ]
    },

    // 2. Sunset Terrace — fast sword-clash action beat (D minor / Hirajoshi)
    terrace: {
      bpm: 152, gain: .27, cutoff: 14000, length: 64, leadType: 'sawtooth',
      taiko: [...KICK_CLASH, ...KICK_CLASH, ...KICK_CLASH, ...KICK_FILL],
      rim:   [...RIM_CLASH,  ...RIM_CLASH,  ...RIM_CLASH,  0,0,0,0, 2,0,1,0, 2,0,1,0, 2,1,2,1],
      hat:   [...HAT_DRIVE,  ...HAT_DRIVE,  ...HAT_DRIVE,  ...HAT_DRIVE],
      bass: [
        38,38,50,38, 38,45,38,50, 38,38,50,38, 41,0,45,0,
        34,34,46,34, 34,41,34,46, 36,36,48,36, 33,33,45,33,
        38,38,50,38, 38,45,38,50, 41,41,53,41, 41,48,41,53,
        43,43,55,43, 46,46,58,46, 45,45,57,45, 45,0,48,45
      ],
      pluck: [
        62,0,69,62, 70,0,69,62, 74,0,70,69, 62,0,69,70,
        58,0,65,58, 70,0,65,58, 60,0,67,60, 69,0,64,61,
        62,0,69,62, 74,0,70,69, 65,0,72,65, 77,0,74,72,
        67,0,74,67, 70,0,77,70, 69,0,76,69, 81,0,76,73
      ],
      lead: [
        74,0,0,77, 81,0,77,0, 82,0,81,77, 74,0,0,0,
        70,0,0,74, 77,0,74,0, 72,0,70,69, 69,0,0,0,
        74,0,77,0, 81,0,86,0, 84,0,81,77, 81,0,0,0,
        79,0,82,0, 86,0,84,82, 81,0,0,79, 81,0,76,0
      ]
    },

    // 3. Frostfang Ridge — brisk icy rush with crystalline chimes (E Phrygian / minor)
    summit: {
      bpm: 158, gain: .26, cutoff: 14500, length: 64, leadType: 'square',
      taiko: [...KICK_FROST, ...KICK_FROST, ...KICK_FROST, ...KICK_FILL],
      rim:   [...RIM_FROST,  ...RIM_FROST,  ...RIM_FROST,  0,0,1,0, 2,0,1,0, 2,1,0,1, 2,2,1,0],
      hat:   [...HAT_FROST,  ...HAT_FROST,  ...HAT_FROST,  ...HAT_FROST],
      bass: [
        40,40,52,40, 40,47,40,52, 41,41,53,41, 41,48,41,53,
        43,43,55,43, 43,50,43,55, 38,38,50,38, 35,35,47,35,
        40,40,52,40, 40,47,40,52, 45,45,57,45, 43,43,55,43,
        41,41,53,41, 38,38,50,38, 35,35,47,35, 35,0,38,40
      ],
      bell: [
        76,0,83,0, 84,0,83,0, 77,0,84,0, 88,0,84,0,
        79,0,86,0, 88,0,86,0, 74,0,81,0, 83,0,79,0,
        76,0,83,0, 88,0,83,0, 81,0,88,0, 86,0,83,0,
        77,0,84,0, 81,0,77,0, 71,0,78,0, 83,0,0,0
      ],
      lead: [
        76,0,77,0, 83,0,81,0, 79,0,77,76, 77,0,0,0,
        79,0,83,0, 86,0,83,0, 81,0,79,76, 74,0,0,0,
        76,0,79,0, 83,0,88,0, 86,0,84,83, 81,0,0,0,
        84,0,83,0, 81,0,79,77, 76,0,74,71, 76,0,0,0
      ]
    },

    // 4. Wardrum Gate — heavy thunderous eclipse battle (C minor)
    siege: {
      bpm: 144, gain: .28, cutoff: 12000, length: 64, leadType: 'sawtooth',
      taiko: [...KICK_WAR, ...KICK_WAR, ...KICK_WAR, ...KICK_WAR_F],
      rim:   [...RIM_WAR,  ...RIM_WAR,  ...RIM_WAR,  0,0,2,0, 2,0,2,0, 2,1,2,1, 2,2,2,2],
      hat:   [...HAT_WAR,  ...HAT_WAR,  ...HAT_WAR,  ...HAT_DRIVE],
      bass: [
        36,0,36,48, 36,0,43,36, 36,0,36,48, 39,0,43,0,
        32,0,32,44, 32,0,39,32, 34,0,34,46, 31,0,38,43,
        36,0,36,48, 36,0,43,36, 41,0,41,53, 39,0,39,51,
        32,0,32,44, 34,0,34,46, 31,0,31,43, 31,34,36,38
      ],
      pluck: [
        60,0,67,0, 63,0,67,60, 60,0,67,0, 70,0,67,63,
        56,0,63,0, 60,0,63,56, 58,0,65,0, 62,0,67,62,
        60,0,67,0, 72,0,67,63, 65,0,72,0, 70,0,67,63,
        56,0,63,0, 58,0,65,0, 55,0,62,0, 67,0,62,59
      ],
      lead: [
        72,0,0,0, 75,0,79,0, 77,0,75,0, 72,0,0,0,
        68,0,0,0, 72,0,75,0, 74,0,70,0, 67,0,0,0,
        72,0,75,0, 79,0,84,0, 82,0,79,77, 75,0,0,0,
        80,0,79,0, 77,0,75,74, 72,0,0,70, 74,0,71,0
      ]
    },

    // 5. Match Over — resolving pentatonic koto cadence (D minor)
    over: {
      bpm: 108, gain: .16, cutoff: 2400, length: 32,
      taiko: [2,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0],
      bass:  [38,0,0,0, 0,0,0,0, 34,0,0,0, 0,0,0,0, 36,0,0,0, 0,0,0,0, 38,0,0,0, 0,0,0,0],
      pluck: [
        74,0,0,69, 0,0,65,0, 70,0,0,69, 0,0,65,0,
        72,0,0,67, 0,0,64,0, 69,0,0,65, 62,0,0,0
      ]
    }
  };

  function resolveTheme(screen, stageId){
    if(screen==='fight'||screen==='pause')return themes[stageId]||themes.terrace;
    if(screen==='over')return themes.over;
    return themes.menu;
  }

  function create(){
    let ctx, bus, filter, duckGain, master, noiseBuf, timer;
    let state={screen:'menu',stage:'terrace',intense:false,muted:false,hidden:false};
    let step=0, nextTime=0;

    function buildNoise(audio){
      const buf=audio.createBuffer(1,Math.floor(audio.sampleRate*.25),audio.sampleRate);
      const data=buf.getChannelData(0);
      for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
      return buf;
    }

    function applyMix(){
      if(!ctx)return;
      const now=ctx.currentTime;
      const theme=resolveTheme(state.screen,state.stage);
      const silent=state.muted||state.hidden;
      const paused=state.screen==='pause';
      const targetGain=silent?0:paused?theme.gain*.32:theme.gain;
      const targetCutoff=paused?680:theme.cutoff;
      master.gain.setTargetAtTime(targetGain,now,.04);
      filter.frequency.setTargetAtTime(targetCutoff,now,.06);
    }

    function taiko(t,accent){
      const osc=ctx.createOscillator(), g=ctx.createGain();
      osc.type='triangle';
      osc.frequency.setValueAtTime(accent?126:98,t);
      osc.frequency.exponentialRampToValueAtTime(41,t+.16);
      g.gain.setValueAtTime(.0001,t);
      g.gain.exponentialRampToValueAtTime(accent?.58:.38,t+.004);
      g.gain.exponentialRampToValueAtTime(.0001,t+.21);
      osc.connect(g);g.connect(bus);osc.start(t);osc.stop(t+.22);
      const src=ctx.createBufferSource(), f=ctx.createBiquadFilter(), ng=ctx.createGain();
      src.buffer=noiseBuf;f.type='bandpass';f.frequency.setValueAtTime(640,t);f.Q.value=2.2;
      ng.gain.setValueAtTime(accent?.18:.1,t);ng.gain.exponentialRampToValueAtTime(.0001,t+.035);
      src.connect(f);f.connect(ng);ng.connect(bus);src.start(t);src.stop(t+.04);
    }

    function rim(t,accent){
      const src=ctx.createBufferSource(), f=ctx.createBiquadFilter(), g=ctx.createGain();
      src.buffer=noiseBuf;f.type='highpass';f.frequency.setValueAtTime(1600,t);
      g.gain.setValueAtTime(accent?.22:.11,t);g.gain.exponentialRampToValueAtTime(.0001,t+.07);
      src.connect(f);f.connect(g);g.connect(bus);src.start(t);src.stop(t+.075);
      const osc=ctx.createOscillator(), og=ctx.createGain();
      osc.type='triangle';osc.frequency.setValueAtTime(accent?880:690,t);
      osc.frequency.exponentialRampToValueAtTime(340,t+.045);
      og.gain.setValueAtTime(accent?.16:.08,t);og.gain.exponentialRampToValueAtTime(.0001,t+.05);
      osc.connect(og);og.connect(bus);osc.start(t);osc.stop(t+.055);
    }

    function hat(t,accent){
      const src=ctx.createBufferSource(), f=ctx.createBiquadFilter(), g=ctx.createGain();
      src.buffer=noiseBuf;f.type='highpass';f.frequency.setValueAtTime(7400,t);
      g.gain.setValueAtTime(accent?.075:.038,t);g.gain.exponentialRampToValueAtTime(.0001,t+.032);
      src.connect(f);f.connect(g);g.connect(bus);src.start(t);src.stop(t+.036);
    }

    function bassNote(t,note,dur){
      const osc=ctx.createOscillator(), f=ctx.createBiquadFilter(), g=ctx.createGain();
      osc.type='sawtooth';osc.frequency.setValueAtTime(midi(note),t);
      f.type='lowpass';f.Q.value=3.2;
      f.frequency.setValueAtTime(620,t);
      f.frequency.exponentialRampToValueAtTime(150,t+dur);
      g.gain.setValueAtTime(.0001,t);
      g.gain.exponentialRampToValueAtTime(.25,t+.006);
      g.gain.exponentialRampToValueAtTime(.0001,t+dur);
      osc.connect(f);f.connect(g);g.connect(bus);osc.start(t);osc.stop(t+dur+.01);
    }

    function pluckNote(t,note,dur){
      const osc=ctx.createOscillator(), f=ctx.createBiquadFilter(), g=ctx.createGain();
      osc.type='triangle';osc.frequency.setValueAtTime(midi(note),t);
      f.type='bandpass';f.frequency.setValueAtTime(midi(note)*2.4,t);f.Q.value=1.4;
      g.gain.setValueAtTime(.0001,t);
      g.gain.exponentialRampToValueAtTime(.2,t+.004);
      g.gain.exponentialRampToValueAtTime(.0001,t+dur);
      osc.connect(f);f.connect(g);g.connect(bus);osc.start(t);osc.stop(t+dur+.01);
    }

    function bellNote(t,note,dur){
      for(const [ratio,vol] of [[1,.13],[2.756,.045]]){
        const osc=ctx.createOscillator(), g=ctx.createGain();
        osc.type='sine';osc.frequency.setValueAtTime(midi(note)*ratio,t);
        g.gain.setValueAtTime(.0001,t);
        g.gain.exponentialRampToValueAtTime(vol,t+.004);
        g.gain.exponentialRampToValueAtTime(.0001,t+dur*(ratio>1?.55:1.2));
        osc.connect(g);g.connect(bus);osc.start(t);osc.stop(t+dur*1.25);
      }
    }

    function leadNote(t,note,dur,type,octave){
      const freqs=octave?[midi(note),midi(note+12)]:[midi(note)];
      freqs.forEach((hz,i)=>{
        const osc=ctx.createOscillator(), f=ctx.createBiquadFilter(), g=ctx.createGain();
        osc.type=i?'triangle':(type||'sawtooth');
        osc.frequency.setValueAtTime(hz*.985,t);
        osc.frequency.exponentialRampToValueAtTime(hz,t+.022);
        f.type='lowpass';f.frequency.setValueAtTime(i?3200:2400,t);
        g.gain.setValueAtTime(.0001,t);
        g.gain.exponentialRampToValueAtTime(i?.055:.13,t+.012);
        g.gain.exponentialRampToValueAtTime(.0001,t+dur);
        osc.connect(f);f.connect(g);g.connect(bus);osc.start(t);osc.stop(t+dur+.01);
      });
    }

    function scheduleStep(s,t,stepDur,theme){
      const idx=s%theme.length;
      const climax=state.intense&&state.screen==='fight';
      const kick=theme.taiko?.[idx]||(climax&&idx%8===6?1:0);
      if(kick)taiko(t,kick===2);
      const snare=theme.rim?.[idx];
      if(snare)rim(t,snare===2);
      const hi=theme.hat?.[idx]||(climax&&theme.hat?1:0);
      if(hi)hat(t,hi===2);
      const b=theme.bass?.[idx];
      if(b)bassNote(t,b,stepDur*1.7);
      const p=theme.pluck?.[idx];
      if(p)pluckNote(t,p,stepDur*2.1);
      const bl=theme.bell?.[idx];
      if(bl)bellNote(t,bl,stepDur*2.8);
      const l=theme.lead?.[idx];
      if(l)leadNote(t,l,stepDur*2.4,theme.leadType,climax);
    }

    function tick(){
      if(!ctx||ctx.state!=='running'||state.muted||state.hidden)return;
      const theme=resolveTheme(state.screen,state.stage);
      const bpm=theme.bpm+(state.intense&&state.screen==='fight'?10:0);
      const stepDur=60/bpm/4;
      if(nextTime<ctx.currentTime)nextTime=ctx.currentTime+.02;
      while(nextTime<ctx.currentTime+.12){
        scheduleStep(step,nextTime,stepDur,theme);
        nextTime+=stepDur;
        step=(step+1)%theme.length;
      }
    }

    return {
      attach(audio){
        if(ctx===audio)return;
        ctx=audio;
        noiseBuf=buildNoise(ctx);
        bus=ctx.createGain();
        filter=ctx.createBiquadFilter();
        filter.type='lowpass';
        duckGain=ctx.createGain();
        master=ctx.createGain();
        master.gain.value=.0001;
        const comp=ctx.createDynamicsCompressor();
        comp.threshold.value=-14;comp.ratio.value=4;
        bus.connect(filter);filter.connect(duckGain);duckGain.connect(master);
        master.connect(comp);comp.connect(ctx.destination);
        applyMix();
        if(!timer)timer=setInterval(tick,25);
      },
      setState(patch){
        const prev=state;
        state={...state,...patch};
        // Pause keeps the same score and beat when the fight resumes.
        if(resolveTheme(prev.screen,prev.stage)!==resolveTheme(state.screen,state.stage)){
          step=0;
          if(ctx)nextTime=ctx.currentTime+.03;
        }
        applyMix();
      },
      duck(seconds=.65){
        if(!ctx||state.muted)return;
        const now=ctx.currentTime;
        duckGain.gain.cancelScheduledValues(now);
        duckGain.gain.setTargetAtTime(.25,now,.02);
        duckGain.gain.setTargetAtTime(1,now+seconds,.18);
      },
      stop(){
        clearInterval(timer);timer=null;
      }
    };
  }

  return {create,themes,midi,resolveTheme};
})();
if(typeof module!=='undefined')module.exports=Music;
