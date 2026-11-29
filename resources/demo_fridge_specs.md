# Demo Fridge — Mechanical & Dimensional Specifications

Quick reference for building or sourcing the presentation-day demo "fridge" (e.g., a small cabinet or custom enclosure) so that **Node `D0` (Door Actuator & IR Sensor)** mounts and operates reliably without modification.

All measurements are in **centimeters (cm)**. Anything not listed as a strict requirement is intentionally left flexible to discuss and decide as a team.

---

## 1. Dimension Diagrams

### Front View & Side Profile

```text
           <------------- W (30 - 55 cm) ------------->
                                  [Node D Box] [Motor]
                                  +----------+ +-----+   ^
            +----------------------------------------+   | L: Door Higher
            |   [Magnetic Catch]          (Hinge) [H]|   |    Than Roof
   =========+========================================+   v (2.0 - 3.0 cm)
   ^        |                                     [H]|
   |        |                                        |
   |        |                                        |
   H        |            Front Door Face             |
(35 - 75    |          (Smooth near top)             |
   cm)      |                                        |
   |        |                                        |
   |        |                                     [H]|
   v        +----------------------------------------+


                      Side Profile (Looking from Left)

               <------------ D (22 - 45 cm) ------------>
            ^  +--+
      L     |  |  |  <- Door rises ABOVE roof (IR sensor detects this lip)
 (2.0-3.0cm)v  |  |  [IR]       [Node D Box + Motor on Strong Flat Roof]
               |  +=========================================+  ^
               |  |                                         |  |
        Door ->|  |             Cabinet Interior            |  H
               |  |           (Node F + Groceries)          | (35 - 75 cm)
               |  |                                         |  |
               +--+=========================================+  v
```

### Top-Down View (Standing in Front, Looking Down)

```text
                              BACK OF FRIDGE
            +----------------------------------------+
            |                                        |
            |              Strong Flat               |    ^
            |              Cabinet Roof              |    |
            |                                        |    D
            |      [Node D Box]       +------------+ | (22 - 45 cm)
            |                         | Motor Base | |    |
            |  [IR]                   | (>=10x9cm) | |    |
            |   |                     +------------+ |    v
            +---v---------------------------------(H)+============>  Parked Arm
            =========================================/   \          (Right Side)
              ^ Door (Closed)                    Hinge    \
              |                                  (Right)   \  CCW: Open
              |  CW: Motor Closes Door                      \
              +---------------------------------------------->
            <------------- W (30 - 55 cm) ------------><--- C --->
                                                        (>= 20 cm
                                                        empty space)
                              FRONT (USER)
```

---

## 2. Target Dimensions (cm)

| Symbol | Dimension | Min | Max | Notes |
| :---: | :--- | :---: | :---: | :--- |
| **`W`** | **Width** (left to right) | `30 cm` | `55 cm` | Wide enough for the motor mount, control box, IR sensor, and `18 cm` arm sweep; small enough to keep the door light and portable. |
| **`D`** | **Depth** (front to back) | `22 cm` | `45 cm` | Deep enough for the top-mounted electronics and to prevent tipping forward when opening/closing the door. |
| **`H`** | **Body Height** (bottom to flat roof) | `35 cm` | `75 cm` | Tall enough to house the internal sensor (Node `F`) and demo groceries, plus clear the drop-down roller wheel below the roof. |
| **`L`** | **Door Lip Above Roof** (`Door Height - Body Height`) | **`2.0 cm`** | **`3.0 cm`** | **Strict (`~2.5 cm` ideal).** High enough (`≥ 2.0 cm`) for the roof-mounted IR sensor to see the closed door; low enough (`≤ 3.0 cm`) so the sweeping lever arm clears the top of the door without colliding. |
| **`C`** | **Right-Side Clearance** (table space to right of fridge) | **`20 cm`** | — | **Strict.** Empty space needed to the right of the hinge side so the `18 cm` lever arm + roller wheel can park cleanly. |
| — | **Front-Right Roof Zone** (motor mounting area) | **`10 × 9 cm`** | — | **Strict.** Must be flat and unobstructed right behind the hinge for mounting the motor baseplate. |

---

## 3. Strict Functional Requirements

1. **Right-Hand Hinged Door:**
   - Facing the front of the demo fridge, the hinge **must be on the right side** (door swings open counter-clockwise to the right, and closes clockwise).
   - Use free-swinging hinges with low friction (no heavy spring-loaded hinges).
2. **Door Taller Than the Roof (`L = 2.0 – 3.0 cm`):**
   - The top edge of the door must sit **`2.0 – 3.0 cm` higher** than the flat roof surface so the close-range IR sensor (`~1.4 cm` optical height) has a clean vertical surface to detect when closed, without interfering with the lever arm sweeping above (`~3.6 cm` clearance).
3. **Magnetic Closure / Seal Mimic:**
   - Include magnets (e.g., cabinet magnetic catch or magnetic strips on the left/handle side) to mimic a real fridge door seal.
   - Keeps the door from bouncing back open from momentum once pushed shut, while still being light enough for the motor to close reliably.
4. **Strong, Rigid Flat Roof:**
   - The top surface must be **flat, smooth** (for mounting tape/strips), and **structurally strong** enough to hold significant weight without sagging or flexing — it carries **Node `D`'s control box, the motorized actuator housing, and wiring** (plus optional magnetic/metal pad for the IR stand if the roof is non-metallic).
5. **Stable Base & Smooth Front Door Surface:**
   - The cabinet should be heavy enough (or weighted down inside during the demo) so the motor closes the door instead of sliding or tipping the whole box across the table.
   - The upper front face of the door (top `~10 cm`) should be reasonably smooth so the `2.4 cm` roller wheel glides cleanly without catching.

---

## 4. Related Specs
- Actuator & 3D-printed hardware details: [D0_CAD_SPEC.md](../3dmodel/specs/D0_CAD_SPEC.md)
