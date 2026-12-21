# Arc Clash

A browser fighting game set on Mount Hua’s Sunset Terrace. Pick Nari for sword reach and a rushing strike, or Ren for close-range punches and a long-range spirit seal. First to two rounds wins.

![Nari and Ren](art/rivals.webp)

## Play

Open `index.html` in a browser with the art folder and scripts beside it. Or run `node pack.cjs` and open the resulting `dist/Arc-Clash.html`. That single file includes the entire game. No sign-in, install, remote assets or server needed to play.

Click a fighter portrait, choose a mode, and start. The CPU difficulty button cycles between Easy, Normal and Hard. Local 2P requires a shared keyboard. In Training, the dummy recovers after a combo and you have unlimited focus. Touch devices have an on-screen pad for Player 1. Landscape is recommended.

Choose an arena on fighter select in either edition. Sunset Terrace has drifting petals, Frostfang Ridge has blowing snow, and Wardrum Gate has rising embers and a smoke-covered fortress at dusk. The 3D edition also changes the lighting on the fighters. Every stage uses the same combat rules. Rematches keep the current arena. The browser remembers the last selection when local storage is available.

| Action | Player 1 | Player 2 |
| --- | --- | --- |
| Move | ← / → | A / D |
| Jump | ↑ | W |
| Duck (hold) | ↓ | S |
| Light / heavy | J / K | 1 / 2 |
| Guard / dash | L / U | 3 / 4 |
| Skill / ultimate | I / O | 5 / 6 |
| Pause | Esc | Esc |

- In Training and VS CPU, Player 1 also supports WASD and numeric keypad 4 / 6 / 8 / 2 for left, right, jump and duck. In Local 2P, WASD and the number keys belong to Player 2.
- Hold Down to duck under light attacks. Heavy attacks, skills and ultimates still connect. Release to stand or press Up to jump.
- Time a guard within five simulation ticks of impact to parry. Holding it blocks damage but costs guard. Heavy and special attacks deal chip damage.
- When a light attack connects, chain a second light or spend focus on a skill. Repeating the same light attack reduces damage after three. Attack recovery leaves you vulnerable after a miss.
- Skills cost 30 focus. Petal Step closes gaps. Echo Seal reaches across the stage. At 100 focus use Thousand Petals or Void Breaker.
- Jump over an attack to switch sides or time a dash to slip through the hit. A tied round awards neither player a point.

## Development

Run `node --test combat.test.js` from the repository root with Node 20 or newer. No external packages required.

| File | Responsibility |
| --- | --- |
| combat.js | Fixed 60 Hz simulation, buffered inputs, CPU strategy, guard, contact windows and match state |
| mesh.js | Software 3D renderer with perspective projection, depth buffer and flat shading |
| fighters.js | Joint positions, two-segment limb poses, clothing, hair and weapon geometry |
| flow.mjs | Five-fighter stance transitions, walking rhythm and landing recovery |
| contact.mjs | Foot placement and strike contact for the 3D rig |
| view.js | Camera, arena, effects, HUD, move guide and menus |
| music.js | Offline Web Audio score for selection, three arenas and match results. The note toggles music, the speaker toggles all audio. |
| game.js | Input, frame clock, synthesized sounds, pause and touch controls |

The fighters are procedural low-poly meshes. Combat uses a single lane with vertical jumping. Collision is tuned by attack range and height rather than per-triangle mesh contact. The [2D arena backdrops](art/README.md) and versus portraits use original AI-generated art. The game has no online matchmaking.

### Next 3D pass

1. Playtest range, input response and telegraphs on a laptop and phone. Record any move that appears to hit yet misses. Measure actual frame times during close-ups.
2. Build one detailed character in Blender with a deforming skeleton, separate hair and cloth controls, and a sword attachment. Export a GLB with idle, walk, jump, dash, guard, strike, recoil and knockout animations.
3. Introduce a GPU renderer behind the existing simulation. Map each clip’s contact frame to the move’s active window. Compare planted feet, silhouette, animation timing and performance with the prototype before replacing the second fighter.
4. Test with two human players before expanding the roster. Tune recovery, impact pauses and camera effects before adding an online mode.

## Five-fighter 3D playtest (feature/vrm-duels)

This branch also builds a separate, private offline edition using your five local VRoid characters. The standalone file contains the models. Keep that copy private unless you clear distribution for every asset. The two-fighter version remains available through index.html.

1. Restore the five VRM 1.0 exports in one directory. The filenames and avatar names should be Nari, Miro, Jizo, Hikuto and Yuzo, with the .vrm suffix on each file. Keep a separate backup of these exports and the editable .vroid projects. They are excluded from Git.
2. In the repository, run `npm ci` with Node 20.9+ and then `npm run build -- ..` if the exports are in the parent folder. Replace `..` with the folder containing the five files when necessary.
3. Open `dist/Arc-Clash-3D.html` in a WebGL 2 browser. No network is needed after building. Click either large fighter to select a side, then a portrait. Selecting the opposing fighter swaps the picks. Start with Training for unlimited focus.
4. Run `npm test` to check timing, damage, round resets and roster pairings.

The local build strips unused morph targets, repacks textures and keeps the skeleton and source credits. It uses Three.js and authored procedural poses. The animation previews in VRoid Studio are separate from the game. The original controls, round rules and game modes still apply.

| Fighter | Skill | Ultimate |
| --- | --- | --- |
| Nari | Petal Step | Thousand Petals |
| Miro | Iron Rush | Mountain Breaker |
| Jizo | Frost Volley | Winter Palace |
| Hikuto | Shadow Slip | Midnight Fang |
| Yuzo | Rising Heel | Sky Lotus |

### Recovery

Check out a previous checkpoint in a separate directory with `git worktree add ../arc-restore <commit>`. The original two-character build at `6d6b885` runs directly from index.html. For a checkpoint with the five-fighter renderer, follow the local build instructions above.

### Back roll

In the five-fighter build, tap away from the opponent twice within 16 frames (about a quarter second). Use ← ← when facing right and → → when facing left. Local Player 2 uses A or D. A single tap or a held direction still walks.

Each double tap triggers one back roll lasting 0.6 seconds. The middle of the roll avoids ordinary light and heavy strikes. A sweep, skill or ultimate still connects if it reaches you. The roll shortens near the arena edge and shows **NO ROOM** at the wall. Training displays the recovery timer.

### Training and specials

Each 3D fighter starts Training within striking range, with unlimited Focus. On desktop, click the named moves above the guide or use **I** for the 30 Focus skill and **O** for the 100 Focus ultimate. Local Player 2 uses **5** and **6**. On touch screens, use Skill or Ult. Press R to reset positions and T to toggle dummy attacks in Training.

| Special | How to use it |
| --- | --- |
| Nari · Petal Step | Land a slash to automatically spring back. A block leaves Nari close. |
| Miro · Iron Rush | Roll back once and press I as Miro stands. The rush removes 52 guard points on block. |
| Jizo · Frost Volley | Launch three ice bolts in sequence. A perfect parry cancels the rest. |
| Hikuto · Shadow Slip | Time the low approach to slip under a light strike. |
| Yuzo · Rising Heel | Catch a jumping fighter and launch them with a rising kick. |

Unarmed strikes use a two-joint adjustment for close contact. The hand or foot stops at the near side of the opponent or their guard. The simulation uses attack windows, distance and height for damage. Weapons and ranged effects use their own reach.

### Hand-to-hand playtest

The 3D edition opens on Miro versus Yuzo. Only this pairing uses the new guard rules, in either order. The rest of the roster stays selectable.

- High attacks such as the jab, palm and crescent pass above a crouch. Guard while standing against a front kick or other mid strike. Hold Down with Guard against a sweep. Allow three ticks to get low.
- A timed guard in the correct stance deflects the attack and restores up to 16 guard points. A regular block absorbs pressure. If the guard breaks, the defender staggers for 44 ticks.
- Training starts with an idle partner. Press T once for periodic attacks, twice for Reply and again for idle. Reply holds a standing guard and tries a light strike as soon as the block ends. R resets positions and keeps the drill.
- Start as Miro, tap J, then hold L. Look for −2F on block. Yuzo moves two frames earlier, but Miro has time to defend. Reset and repeat with K. The front kick leaves him at −13F on early contact and her palm reaches him during recovery. Later contact or wider spacing changes the outcome.
- A hit during recovery from a block or a miss earns three extra ticks of hit stun and a PUNISH notice. A strike during startup still earns COUNTER.
- Tap I during hit pause after Miro’s front kick or Yuzo’s crescent kick. With 30 Focus and a clean opening hit, the fighter can interrupt recovery with Iron Rush or Rising Heel. A blocked or missed kick has no such shortcut.
- For a directional skill, roll Down through Down-forward to Forward and press Light. Mirror the direction when facing left. The command lasts 15 simulation ticks with up to three ticks of button leniency at the end. The I shortcut still works.
- Press H in Training to see the active strike in red and vulnerable regions in blue. When a kick misses, the leg remains exposed briefly. The overlay uses simulation coordinates, so use it to check animation alignment at different zoom levels.

The simulation runs at 60 ticks per second. The displayed difference excludes the shared impact pause. The training readout measures timing, while each strike still has to reach the target.

Design references include [Neon Fist](https://github.com/developerrutu/neon-fist) for frame-based hit detection, motion commands and special cancels, and [Fray](https://github.com/Pyxus/fray) for managing inputs and combat states. The implementation uses Arc Clash’s own moves, timing and code.

### Jizo in Training

| Input | Technique | Effect |
| --- | --- | --- |
| J | Ice Dart | Fire a fast high shard. Duck to let it pass overhead. |
| K | Ice Lance | Throw a heavier, slower lance at torso height. Jump over it or guard. |
| L | Guard | Hold to block or time the press for a parry. |
| I | Frost Volley | Spend 30 Focus to launch three bolts, alternating high and low arcs before a straight shot. |
| O | Winter Palace | Spend 100 Focus to send four arcing darts across the moonlit arena, then fire a larger spear. |

Jizo starts Training at a distance. Press R to restore the starting positions. Each projectile follows a fixed path and shatters on contact or at maximum range. Interrupting Jizo stops upcoming launches. Shots already in flight continue unless the defender parries the volley. Training reports cumulative damage for each cast.

### Yuzo in Training

Yuzo uses open palms and changes legs between low and high kicks. The first two hits must land cleanly to unlock either finisher. Tap R between trials.

| Input | Technique | Use |
| --- | --- | --- |
| J | Silk Palm | Step in with the lead palm. |
| J J | Shin Tap | Kick low with the lead leg. Jump to avoid it. |
| J J J | Twin Palms | Send the opponent out of reach and reset. |
| J J K | Axe Heel | Drop the rear heel and stay close for another exchange. |
| K | Crescent | Arc the rear leg high. Duck to avoid it. |
| Hold away + K | Fade Kick | Spring away on hit or block. A miss leaves her exposed. |
| I | Rising Heel | Lift the front leg to catch a jump. |
| O | Sky Lotus | Leap into a spinning heel kick that launches the opponent. |

Local Player 2 uses 1, 2, 5 and 6 for J, K, I and O. On touch, use Light, Heavy, Skill and Ult. All ultimates retain their charge sound and visual impact. Contact is silent.

### Miro motion playtest

Pick Miro as Player 1 in Training. He starts within jab range. Tap the keys in sequence. The first two punches must land to unlock a finisher. The guide highlights the selected technique and shows damage from the last hit.

| Input | Technique |
| --- | --- |
| J, J, J | Jab, cross, rising uppercut. Launches the opponent. |
| J, J, K | Jab, cross, roundhouse. Creates distance. |
| K | Front kick |
| Down + K | Low sweep. A jumping rival avoids it. |
| Up then K | Flying kick |
| Double-tap toward the opponent, then J | Lunging punch |
| Hold L and tap J just before a close strike | Intercept and counter |
| I or J, J, I | Iron Rush. Drive forward with a straight punch. |
| O or J, J, O | Mountain Breaker. Launch a rival with a rising blow. |

The five-fighter build optionally reads `Miro.motion.json` beside the VRM files. Miro uses captured motion for idle, jab, cross, uppercut and roundhouse. His counter and Iron Rush reuse the cross. Mountain Breaker uses the rising uppercut. The other techniques use procedural poses. The simulation controls movement, contact and recovery. A build without the motion file uses procedural poses throughout.

### Rebuilding the local motion file

Download Mixamo clips on X Bot as binary FBX without skin at 60 fps, with no keyframe reduction. Keep these files, the VRMs and baked motion outside the public repository.

| Motion | Local filename |
| --- | --- |
| Fighting Idle | `Fighting Idle.fbx` |
| Boxing Leading Hand Jab | `Boxing.fbx` |
| Short Jab Cross | `Jab Cross.fbx` |
| Standing Left Uppercut Punch | `Uppercut.fbx` |
| Roundhouse Kick With The Rear Foot | `Kicking.fbx` |

From the project directory on macOS, replace the animation folder below with your private folder. This example assumes the five VRMs live one level above the project.

```sh
/Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup --python-exit-code 1 --python bake_miro.py -- ../Miro.vrm /path/to/animations ../Miro.motion.json
npm run build -- ..
npm test
```

### Close combat and costumes

The five-fighter build keeps five facial shapes from the original VRoid files for blinking, focused eyes and brows, exertion and pain. The outfits use joint-mounted details fitted to these exports. Editing a fighter’s proportions in VRoid may require adjusting the measurements in `costume.mjs`. Rebuild with `node pack.cjs ..` after changing a model. The original VRM files are read-only inputs.

In Training, press K to check the close camera on a heavy hit. Press R and try J for a lighter response. The camera eases out as the fighters separate or jump. Reduced motion disables the extra camera movement. Hits, guards and damage still use the same simulation clock.

### Nari sword motion playtest

The local 3D build reads an optional `Nari.motion.json` alongside the character models. In Training, use J for a straight thrust, J again after it lands for a rising cut, then J for a lunging pierce or K for a spinning backhand slash. K also works on its own. Nari pivots, looks over her shoulder and brings the sword around into a high guard. Nari steps back when crowded, with a shorter retreat on J. A wall limits the step. The extra forward travel on a confirmed light combo lets her follow knockback.

The current playtest adapts a rising section of Sword_Combo_A and the horizontal Sword_Sweep from [Quaternius Universal Animation Library 2](https://quaternius.com/packs/universalanimationlibrary2.html), [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Use the [animation-only DEF skeleton conversion](https://github.com/marginsystems/the-lost-storm/blob/5f407c6f696de16d46b4bbe8dce62dd85b43cf63/public/models/animations/combat.glb) as input. The importer samples the original 30 Hz timeline and transfers eight torso and sword-arm joints into Nari’s rest pose. Only the two trimmed sequences go into the local build. Straight thrusts use the authored arm and blade trajectory. Earlier files with downward strikes skip those tracks.

```sh
node bake_sword.mjs ../Nari.vrm /path/to/combat.glb ../Nari.motion.json
npm run build -- ..
npm test
```

### Optional Mixamo replacement

This alternative produces the same motion file. Keep a separate copy if you want to compare both versions. Use the same X Bot export settings as Miro. Mixamo labels several different clips “Sword And Shield Slash”. Check the description on each result and rename the files in a private folder before baking.

| Description | Local filename | Input |
| --- | --- | --- |
| Sword And Shield Cross Slash | `Cross Slash.fbx` | J, J |
| Sword And Shield Slash Combo (trim to a side cut) | `Slash Combo.fbx` | K |

One clip is enough. The browser uses the authored sword animation for missing moves. The captured torso and right arm blend with Nari’s existing footwork and free hand. The game controls blade clearance, hit timing, combo windows and recovery.

```sh
/Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup --python-exit-code 1 --python bake_nari.py -- ../Nari.vrm /path/to/sword-clips ../Nari.motion.json
npm run build -- ..
npm test
```

By default Blender centers a short section on maximum forward wrist extension. To adjust a clip, place a JSON array of three integers in a file beside it with the same stem, for example `Cross Slash.json`. The numbers specify the first, contact and last frames at 60 fps, counting from zero. Repeat the bake and build after changing the trim.
