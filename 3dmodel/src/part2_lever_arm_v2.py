"""
Part 2 v2.1: 215 mm Flat Door-Pushing Lever Arm with CP-T 6 mm Steel Flange Coupling Hub.

Material: PETG (PrintJai, 50% Strong or 80% Very Strong, 0.16 mm, zero supports, flat on Z=0).
Clean v2.1 Hub Architecture (ZERO thin fragile slivers!):
  - 4x M3x12 screws insert UP from the bottom through clean, shallow 2.6 mm round counterbores
    (100% flush above Part 1B!) and tighten into 4x M3 nylon locknuts sitting cleanly ON TOP of
    the 21.8 mm steel flange!
  - Leaves 5.4 mm of SOLID PETG under the steel flange (super strong shear zone!).
  - 3x horizontal 5.2 mm screwdriver tunnels (-X, +Y, -Y) at Z = 4.6 mm sit cleanly ABOVE the
    2.6 mm bottom counterbores (zero clipping!) and accept straight horizontal hex screwdriver bits
    so you can tighten both black steel M3 set screws without an L-shaped Allen key!
"""

import math
from build123d import (
    Align,
    BuildLine,
    BuildPart,
    BuildSketch,
    Circle,
    Cone,
    Cylinder,
    Locations,
    Mode,
    Plane,
    Polyline,
    extrude,
    fillet,
    make_face,
)
import params as P

# Caliper-verified CP-T 6 mm Steel Flange Coupling dimensions
FLANGE_OD = 21.8             # A1
FLANGE_HUB_OD = 9.9          # A2
FLANGE_TOTAL_H = 10.0        # A3 (8.1 mm cylinder + 1.9 mm flange)
FLANGE_THICK = 1.9           # A4
FLANGE_HOLE_PCD = 16.0       # A5 (13.0 closest-to-closest) + A6 (3.0 hole dia) = 16.0 mm
FLANGE_HOLE_R = FLANGE_HOLE_PCD / 2.0  # 8.0 mm

ARM_V2_LENGTH_C2C = 215.0    # 15.0 (hub R) + 215.0 + 10.0 (tip R) = 240.0 mm <= 250 mm bed!
ARM_V2_HUB_R = 15.0          # 30.0 mm OD beefy hub around 21.8 mm steel flange
ARM_V2_TIP_R = 10.0          # 20.0 mm OD M5 boss
ARM_V2_BEAM_H = 10.0         # Z = 35.8 to 45.8 mm assembled (hits red limit switch dead-center!)
ARM_V2_TIP_H = 12.0          # +2 mm taller M5 boss on top for laser-vertical M5x100 drop bolt
ARM_V2_M5_HOLE = 5.25        # Tightened for Bambu PETG precision!


def build_part2_v2():
    arm_h = ARM_V2_BEAM_H
    w_root = 16.5
    w_tip = 13.5

    # Flange sits flush recessed 2.0 mm in top (Z = 8.0 to 10.0 mm).
    # Bottom pan-head counterbores are 2.6 mm deep (Z = 0 to 2.6 mm) -> leaves 5.4 mm SOLID PETG!
    # Bolt stack (M3x12 pointing UP): 5.4 PETG + 1.9 steel flange + 4.0 M3 locknut on top = 11.3 mm!
    flange_pocket_depth = 2.0
    cbore_depth = 2.6

    with BuildPart() as part:
        # 1. Main flat profile: 30 mm OD hub + tapered 215 mm beam + 20 mm OD M5 boss
        with BuildSketch(Plane.XY):
            Circle(ARM_V2_HUB_R)
            with Locations((ARM_V2_LENGTH_C2C, 0)):
                Circle(ARM_V2_TIP_R)
            with BuildLine():
                Polyline(
                    (0, w_root / 2.0),
                    (ARM_V2_LENGTH_C2C, w_tip / 2.0),
                    (ARM_V2_LENGTH_C2C, -w_tip / 2.0),
                    (0, -w_root / 2.0),
                    close=True,
                )
            make_face()
        extrude(amount=arm_h)

        # 2. +2.0 mm taller M5 door-end boss on top (Z = 10.0 to 12.0 mm) for zero bolt tilt
        with Locations((ARM_V2_LENGTH_C2C, 0, arm_h)):
            Cylinder(
                radius=ARM_V2_TIP_R,
                height=ARM_V2_TIP_H - arm_h,
                align=(Align.CENTER, Align.CENTER, Align.MIN),
            )

        # 3. 6 lightweighting truss pockets along the 215 mm tapered beam (keeps 3.4 mm floor + 3.2 mm rails!)
        pocket_depth = 6.6
        p_start = 24.0
        p_end = ARM_V2_LENGTH_C2C - 18.0
        n_pockets = 6
        rib_w = 5.0
        seg_len = (p_end - p_start - (n_pockets - 1) * rib_w) / n_pockets
        wall_side = 3.2
        for i in range(n_pockets):
            x0 = p_start + i * (seg_len + rib_w)
            x1 = x0 + seg_len
            w0 = w_root + (w_tip - w_root) * (x0 / ARM_V2_LENGTH_C2C) - 2 * wall_side
            w1 = w_root + (w_tip - w_root) * (x1 / ARM_V2_LENGTH_C2C) - 2 * wall_side
            with BuildSketch(Plane.XY.offset(arm_h)):
                with BuildLine():
                    Polyline(
                        (x0, w0 / 2.0),
                        (x1, w1 / 2.0),
                        (x1, -w1 / 2.0),
                        (x0, -w0 / 2.0),
                        close=True,
                    )
                f = make_face()
                fillet(f.vertices(), radius=1.8)
            extrude(amount=-pocket_depth, mode=Mode.SUBTRACT)

        # 4. Top circular recess for 21.8 mm steel flange (+0.6 mm clearance -> 22.4 mm OD x 2.0 mm deep)
        with Locations((0, 0, arm_h - flange_pocket_depth)):
            Cylinder(
                radius=(FLANGE_OD + 0.6) / 2.0,
                height=flange_pocket_depth + 1.0,
                align=(Align.CENTER, Align.CENTER, Align.MIN),
                mode=Mode.SUBTRACT,
            )

        # 5. Center through-bore for 9.9 mm steel hub cylinder (+0.4 mm clearance -> 10.3 mm OD, R = 5.15 mm)
        with Locations((0, 0, -0.5)):
            Cylinder(
                radius=(FLANGE_HUB_OD + 0.4) / 2.0,
                height=arm_h + 1.0,
                align=(Align.CENTER, Align.CENTER, Align.MIN),
                mode=Mode.SUBTRACT,
            )

        # 6. 4x M3 bolt holes on 16.0 mm PCD at +-45 deg + ZERO-FRAY 45-deg Conical Bottom Counterbores!
        # Instead of a flat floating ceiling at Z = 2.6 mm (which frays on PrintJai), each counterbore
        # transitions smoothly via a 45-deg self-supporting cone from Ø6.1 mm (Z=2.5) to Ø3.4 mm (Z=3.85)!
        # M3 pan head (Ø5.6 x 2.4 mm) seats firmly around Z=2.75 mm -> 100% flush above Part 1B, ZERO fraying!
        m3_r = (3.0 + 0.4) / 2.0  # 1.7 mm
        cbore_r = 3.05            # 6.1 mm dia -> comfortable clearance for 5.6 mm M3 pan head!
        cone_h = cbore_r - m3_r   # 1.35 mm -> exact 45-deg self-supporting overhang!
        for angle_deg in (45.0, 135.0, 225.0, 315.0):
            rad = math.radians(angle_deg)
            hx = FLANGE_HOLE_R * math.cos(rad)
            hy = FLANGE_HOLE_R * math.sin(rad)
            with Locations((hx, hy, -0.5)):
                Cylinder(
                    radius=m3_r,
                    height=arm_h + 1.0,
                    align=(Align.CENTER, Align.CENTER, Align.MIN),
                    mode=Mode.SUBTRACT,
                )
            with Locations((hx, hy, -0.1)):
                Cylinder(
                    radius=cbore_r,
                    height=cbore_depth + 0.1,
                    align=(Align.CENTER, Align.CENTER, Align.MIN),
                    mode=Mode.SUBTRACT,
                )
            with Locations((hx, hy, cbore_depth)):
                Cone(
                    bottom_radius=cbore_r,
                    top_radius=m3_r,
                    height=cone_h,
                    align=(Align.CENTER, Align.CENTER, Align.MIN),
                    mode=Mode.SUBTRACT,
                )

        # 7. Three clean ROUND horizontal 5.2 mm straight-screwdriver tunnels (-X, +Y, -Y) at Z = 5.0 mm!
        # Vertical circles print cleanly on PrintJai (while bottom counterbores keep 45-deg zero-fray cones!).
        # Fits 4.0 mm dia x 15.5 mm long screwdriver bit with +3.5 mm spare reach into the black set screws!
        access_z = 5.0
        tunnel_r = 2.6  # 5.2 mm diameter
        # -X tunnel (back of hub)
        with Locations((-ARM_V2_HUB_R / 2.0 - 2.0, 0, access_z)):
            Cylinder(
                radius=tunnel_r,
                height=ARM_V2_HUB_R + 4.0,
                rotation=(0, 90, 0),
                mode=Mode.SUBTRACT,
            )
        # +Y and -Y tunnels (left & right sides of hub)
        with Locations((0, 0, access_z)):
            Cylinder(
                radius=tunnel_r,
                height=2.0 * ARM_V2_HUB_R + 4.0,
                rotation=(90, 0, 0),
                mode=Mode.SUBTRACT,
            )

        # 8. Vertical M5x100 drop-axle hole (tightened to 5.25 mm for laser-vertical fit!)
        with Locations((ARM_V2_LENGTH_C2C, 0, -0.5)):
            Cylinder(
                radius=ARM_V2_M5_HOLE / 2.0,
                height=ARM_V2_TIP_H + 1.0,
                align=(Align.CENTER, Align.CENTER, Align.MIN),
                mode=Mode.SUBTRACT,
            )

    return part.part


def build_ghost_flange_coupling():
    """Caliper-verified CP-T 6 mm steel flange coupling positioned in assembled Motor coords."""
    flange_top_z = P.ARM_BOTTOM_Z + ARM_V2_BEAM_H           # 45.8 mm (flush with top of arm!)
    flange_bot_z = flange_top_z - FLANGE_THICK              # 43.9 mm
    cyl_bot_z = flange_top_z - FLANGE_TOTAL_H               # 35.8 mm (0.5 mm clear above Part 1B!)
    with BuildPart() as cp:
        with Locations((0, 0, flange_bot_z)):
            Cylinder(radius=FLANGE_OD / 2.0, height=FLANGE_THICK, align=(Align.CENTER, Align.CENTER, Align.MIN))
        with Locations((0, 0, cyl_bot_z)):
            Cylinder(radius=FLANGE_HUB_OD / 2.0, height=FLANGE_TOTAL_H, align=(Align.CENTER, Align.CENTER, Align.MIN))
        with Locations((0, 0, cyl_bot_z - 0.5)):
            Cylinder(radius=3.0, height=FLANGE_TOTAL_H + 1.0, align=(Align.CENTER, Align.CENTER, Align.MIN), mode=Mode.SUBTRACT)
    return cp.part
