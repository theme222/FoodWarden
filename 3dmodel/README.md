# FoodWarden 3D Models & Mechanical CAD (`3dmodel/`)

Parametric, zero-support 3D-printable mechanical designs for **FoodWarden**, built in Python Code-CAD using [`build123d`](https://build123d.readthedocs.io/) and verified with automated 3D B-Rep collision & printability unit tests.

* **System Overview:** [SUMMARY.md](../SUMMARY.md)
* **Demo Fridge Sizing Spec:** [demo_fridge_specs.md](../resources/demo_fridge_specs.md)

---

## 1. Final IRL-Colored Assemblies

Presentation-ready assemblies matching the real-life printed filament & hardware colors (both `.glb` for 3D viewers/slides and `.step` for CAD tools preserve full per-part RGB colors):

| Subsystem | IRL Preview Render | Interactive 3D (`.glb`) | CAD Exchange (`.step`) |
| :--- | :--- | :--- | :--- |
| **Node `'D'` — Door Actuator** | [final_node_d_irl.png](renders/final_node_d_irl.png) | [node_d_door_final.glb](output/final/node_d_door_final.glb) | [node_d_door_final.step](output/final/node_d_door_final.step) |
| **Node `'C'` — Camera & Gateway Stand** | [final_node_c_irl.png](renders/final_node_c_irl.png) | [node_c_camera_final.glb](output/final/node_c_camera_final.glb) | [node_c_camera_final.step](output/final/node_c_camera_final.step) |
| **Demo Fridge Full System Layout** | [demo_fridge_overview.png](renders/demo_fridge_overview.png) | [demo_fridge_assembly.glb](output/demo_fridge/demo_fridge_assembly.glb) | [demo_fridge_assembly.step](output/demo_fridge/demo_fridge_assembly.step) |

---

## 2. Mechanical Architecture

### A. Node `'D'` — Motorized Door Actuator (`door_v1/` + `door_v2/`)
* **Part 1A (`Baseplate`) & Part 1B (`Gearbox Top Cap`):** Printed in Pastel Light Blue matte PETG (`25%`, `0.16 mm`) — securely houses the 12V JGY-370 worm-gear motor (`25 kg·cm`) and mechanical micro limit switch with zero adhesive on the fridge hinge.
* **Part 2 (`Lever Arm v2.2`, `215 mm` c2c):** Upgraded from the v1 plastic D-shaft hub to a **`CP-T 6 mm` steel rigid flange coupling** (`Ø21.8 mm`, `16.0 mm` PCD) bolted with `4× M3 × 12 mm` pan-head screws (through zero-fray `45°` conical underside counterbores) into `4× M3` nylon locknuts on top, plus `3×` horizontal `Ø5.2 mm` straight-bit screwdriver tunnels for tightening the steel set screws.
* **Part 3 (`Magnetic IR Sensor Stand`):** Holds the TCRT5000 optical closed-door sensor using an embedded `Ø15 mm` neodymium magnet.

### B. Node `'C'` — Ultra-Light Skeletal Camera & Gateway Stand (`camera_budget/`)
Redesigned from a `266 cm³` monolithic print down to a **`107.2 cm³` flat-pack skeletal truss** (`2.5×` less material, `~476 THB` total on PrintJai) while keeping every mechanical feature and zero supports:

```text
                       [ DFRobot PIR ]    <-- Horizontal top-entry slide-in (32.5 x 3.4 mm cap slot)
                           |     |            23 x 16 mm open tunnel for bottom long-side JST cable
                     +=====+=====+=====+  <-- Piece 5: White PLA Top Sensor Bar (8.0 mm perch + guiding rails)
                     |  [Logitech C270]|  <-- Centered @ X=0, exactly 80.0 mm above 5-inch LCD top glass
                     |                 |
                     |    (80 mm gap)  |  <-- Wide-open 133 mm back for 55 mm HDMI & C270 clip tail
                     |     /           |
                     |   / [5" LCD]    |  <-- Piece 4: Dark Green PETG 45-deg Skeletal Cradle
                     | /   (45 deg)    |      (2 caliper top brass holes, 13 mm HDMI notch, backlight notch,
                     |     \_/ J-hook  |       twin 11.5 mm deep 45-deg anti-lift bottom J-hooks)
                     |   (+15.6 mm)    |  <-- One-handed Pi-top [4] drop-in / lift-out clearance
                +----+-----------------+----+
                |       [ Pi-top [4] ]      | <-- Piece 1: Dark Green PETG Base Frame (+1.0 mm/side fit,
                +---------------------------+     4.5 mm right anti-slide curbs, all right ports 100% open)
```

---

## 3. Print Settings & Fastener BOM (PrintJai / Bambu Lab)

All printable parts are oriented flat on `Z = 0` for **Supports OFF**.

| Print File | Contents | Material & Color | Strength | Layer | Size (mm) |
| :--- | :--- | :--- | :---: | :---: | :---: |
| [part1a_motor_baseplate.3mf](output/door_v1/part1a_motor_baseplate.3mf) | Node `'D'` Motor Baseplate *(deployed)* | PETG (Light Blue) | 25% | `0.16 mm` | `82 × 78 × 32` |
| [part1b_gearbox_top_cap.3mf](output/door_v1/part1b_gearbox_top_cap.3mf) | Node `'D'` Gearbox Top Cap *(deployed)* | PETG (Light Blue) | 25% | `0.16 mm` | `55 × 46 × 10` |
| [part3_ir_sensor_stand.3mf](output/door_v1/part3_ir_sensor_stand.3mf) | Node `'D'` Magnetic IR Stand *(deployed)* | PETG (Light Blue) | 25% | `0.16 mm` | `30 × 26 × 21` |
| [part2_lever_arm_v2.3mf](output/door_v2/part2_lever_arm_v2.3mf) | Node `'D'` `215 mm` Steel-Flange Arm v2.2 | PETG (Gray) | **80%** | `0.16 mm` | `240 × 30 × 12` |
| [nc_PLATE_A_base_and_lcd.3mf](output/camera_budget/nc_PLATE_A_base_and_lcd.3mf) | Node `'C'` Base Frame + 45° LCD Cradle | PETG (Dark Green) | 25% | `0.24 mm` | `140 × 246 × 20` |
| [nc_PLATE_B_legs_and_top.3mf](output/camera_budget/nc_PLATE_B_legs_and_top.3mf) | Node `'C'` Left & Right Legs + Top Bar | PLA (White) | 25% | `0.24 mm` | `224 × 225 × 50` |

*(Individual Node `'C'` `.3mf`/`.stl`/`.step` parts are also exported separately in [output/camera_budget/](output/camera_budget/).)*

### Fasteners Required (Arm v2.2 + Node `'C'`)
* **Arm v2.2:** `4× M3 × 12 mm` pan-head screws + `4× M3` nylon locknuts + `CP-T 6 mm` steel flange coupling + `M5 × 100 mm` drop bolt & wheel.
* **Node `'C'` Skeletal Stand:** `12× M3 × 12 mm` pan-head screws + `12× M3` nylon locknuts (`4×` Base↔Legs, `4×` LCD Cradle↔Legs, `4×` Top Bar↔Legs) + `2×` included top brass LCD standoffs (PIR & Logitech C270 require **0 screws**).

---

## 4. Automated 3D Unit Tests & 1:1 Paper Fit-Check

Every build automatically runs **6 geometric unit tests** and B-Rep boolean intersection checks (`0.000 mm³` tolerance):
1. **Unit Test #1 — 45° LCD Sightline Cone:** Confirms the Logitech C270 and upper frame never obstruct the active 5-inch display viewing beam.
2. **Unit Test #2 — Real 55 mm Stiff HDMI & 40 mm Micro-USB Plugs:** Confirms cables clear the LCD cradle, legs, top bar, and webcam tail.
3. **Unit Test #3 — Print-Orientation Overhang Audit:** Scans every mesh triangle steeper than `47°` above the print bed (`Z > 0.3 mm`) to guarantee zero-support printability.
4. **Unit Test #4 — Pi-top [4] Lift-Out / Drop-In Sweep:** Confirms the Pi-top lifts `+10 mm` above the front/right curbs and slides out cleanly without unbolting the stand.
5. **Unit Test #5 — `12×` M3 Locknut & Wrench Clearance Zones:** Verifies `Ø8.5 × 6.0 mm` nut zones at all 12 joints clear both the frame and every electronic component (`LCD`, `Pi-top`, `C270`, `PIR`).
6. **Unit Test #6 — LCD-to-Camera Vertical Gap:** Verifies exact `80.0 mm` vertical clearance from the top LCD glass edge to the bottom of the Logitech C270 head.

A printable **1:1 millimeter-scale A4 fit-check sheet** (with `100.0 mm` calibration ruler) is included at [output/fit_check_arm_v2_and_node_c_A4_1to1.pdf](output/fit_check_arm_v2_and_node_c_A4_1to1.pdf).

---

## 5. Directory Structure & Rebuilding

```text
3dmodel/
├── pyproject.toml                       # uv / Python 3.12 dependencies (build123d, trimesh, lib3mf, matplotlib)
├── src/
│   ├── params.py                        # Node 'D' caliper-verified hardware dimensions & tolerances
│   ├── node_c_params.py                 # Node 'C' caliper-verified hardware dimensions & tolerances
│   ├── part1a_motor_baseplate.py        # Node 'D' Baseplate (v1, deployed)
│   ├── part1b_gearbox_top_cap.py        # Node 'D' Gearbox Top Cap (v1, deployed)
│   ├── part2_lever_arm_v2.py            # Node 'D' 215 mm Steel-Flange Lever Arm v2.2
│   ├── part3_ir_sensor_stand.py         # Node 'D' Magnetic IR Stand (v1, deployed)
│   ├── node_c_skeletal.py               # Node 'C' final 5-piece flat-pack skeletal stand
│   ├── build_skeletal_node_c.py         # Builds Node 'C' plates, individual parts & runs all 6 unit tests
│   ├── build_v2_and_node_c.py           # Builds Node 'D' Arm v2.2 & runs B-Rep collision checks
│   ├── build_final_irl_assemblies.py    # Exports final IRL-colored .glb + .step assemblies & hero renders
│   ├── build_demo_fridge.py             # Exports full demo fridge 3D layout preview
│   └── generate_paper_template_v2_and_node_c.py  # Generates 1:1 A4 fit-check PDF
├── output/
│   ├── final/                           # Final IRL-colored .glb & .step assemblies (Node 'D' & Node 'C')
│   ├── door_v1/                         # Deployed Node 'D' v1 parts (1A, 1B, 3)
│   ├── door_v2/                         # Upgraded Node 'D' Arm v2.2 (.3mf, .stl, .step, .glb)
│   ├── camera_budget/                   # Final Node 'C' skeletal plates & individual parts (.3mf, .stl, .step)
│   ├── camera/                          # Earlier monolithic 3-piece Node 'C' iteration (archived)
│   └── demo_fridge/                     # Full demo fridge system assembly (.glb, .step)
├── renders/                             # Multi-view verification & IRL presentation PNG renders
├── references/                          # Organized hardware & deployment reference photos (camera/, door/, fridge/)
└── specs/                               # Hardware measurement notes
```

### Rebuilding from Source
```bash
cd 3dmodel
uv sync

# 1. Build & test Node 'D' Arm v2.2
uv run python src/build_v2_and_node_c.py

# 2. Build & test Node 'C' Ultra-Light Skeletal Stand (runs all 6 unit tests)
uv run python src/build_skeletal_node_c.py

# 3. Export final IRL-colored GLB & STEP assemblies
uv run python src/build_final_irl_assemblies.py

# 4. Regenerate 1:1 A4 fit-check PDF
uv run python src/generate_paper_template_v2_and_node_c.py
```
