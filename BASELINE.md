# Unified Arc Clash baseline

Development branch: `feature/vrm-duels`. Source checkpoint: `e3553a225700d765c85a3fb6861555096f71c633`.

Private playtest artifact: `Arc-Clash-Consolidated.html` (19,660,442 bytes; SHA-256 `569c8155fd9ed5940d56c606498e99a4aa7bb391c6dfb928720ff50b5b6b1133`). Keep this artifact outside the public repository because it embeds private VRoid assets and motion data. It has not been visually verified in a browser.

## Workflow

- Make all future changes on this branch against the existing five-fighter source, not standalone placeholder previews.
- Preserve the roster, character assets, combos, music, arenas, training, CPU and local multiplayer unless a change is explicitly requested.
- Rebuild the private standalone HTML using the README instructions and original local assets; run `npm test` and visually playtest before marking a release verified.
- Commit source changes and record the private build checksum at each verified checkpoint. Never publish private model or motion assets without explicit permission.
- Next task: refine Miro's hand-to-hand motion, including spinning back kick, punches, jump, duck, dash, southpaw guard without a glowing line, and contact reactions. Experimental preview changes are not yet merged.
