# Kiln Stroboscope — 2D HTML5 Canvas Game

A zero-dependency ES module 2D HTML5 Canvas puzzle-action game set across five interconnected kiln chambers.

## Running Locally
Because the project uses native ES modules, serve the directory over HTTP:
```bash
npx serve .
```
Then open `index.html` in your browser (or use VS Code Live Server).

## Controls
| Action | Input |
| :--- | :--- |
| Move | `WASD` / `Arrow Keys` / Left-Click |
| Sprint | `Shift` |
| Interact / Enter Door | `E` / `Space` / Click station |
| Launch Shutter Disc | `F` / Right-Click |
| Pause / Resume | `P` / `Esc` |
| Restart | `R` |
| Mute / Unmute Audio | `N` |
| Main Menu | `M` |

## Levels
1. **Kiln Entry Chamber (Tutorial)** — 2 instant-charge stroboscope nodes, 1 slow gear, 1 bridge, live waypoint guidance, no hazards.
2. **Main Firing Chamber** — 3 stroboscope nodes, 3 gears, 2 bridges, navigation baffles, thermal cracks, and `3.5s` delayed shadow hazard.
3. **Annealing & Cooling Chamber** — 4 stroboscope nodes, 3 gears, 3 bridges, elevated thermal cracks, and `2.7s` shadow delay.
4. **The Grand Kiln Vault** — 5 chained stroboscope nodes, 4 high-speed gears, 2 bridges, dense cracks, and `2.3s` shadow pressure.
5. **The Crucible Core (Final Chamber)** — 5 stroboscope assemblies in a pentagonal ring, 4 synchronized gears, extreme thermal cracks, `2.0s` shadow delay, and the Grand Crucible Altar.

## Architecture
- `src/core/` — `Engine`, `GameLoop`, `CanvasManager`, `Camera`, `EventBus`, `config`
- `src/managers/` — `AssetLoader`, `AudioManager` (procedural Web Audio), `GameStateManager`, `InputManager`, `SceneManager`
- `src/entities/` — `Player`
- `src/world/` — `KilnChamber`, `KilnRenderer`, `collision`
- `src/systems/` — `StroboscopeSystem`, `ShutterDisc`, `SpinningGearSystem`, `BoardingPlatformSystem`, `ThermalCrackSystem`, `ShadowHazardSystem`, `EffectsSystem`
- `src/scenes/` — `BaseScene`, `BootScene`, `MenuScene`, `PlayScene`
- `src/ui/` — `HUD`
