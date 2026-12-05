"""
Node C Compact Vertical Smart-Appliance Stand — 4 Flat-Pack Zero-Support PETG Pieces!

All 4 pieces print 100% FLAT on Z=0 with ZERO supports and fit on ONE PrintJai 250x250 mm plate:
  1. node_c_base_tray       : Flat Pi-top [4] dock (Front, Left, Back walls + tiny 4.5 mm front-right
                              teal-rim anti-slide nib; ENTIRE right side open for USB-C/HDMI/USB-A/BT!).
  2. node_c_side_strut (x2) : Twin 6 mm thick A-frame rear uprights bolting behind the Pi-top
                              (leaving 100% of right-side ports & rear 40-pin GPIO wide open!).
                              Hold both the 45-deg LCD backplate and the high top webcam/PIR bar.
  3. node_c_lcd_backplate   : Flat 3.2 mm plate with center weight/GPIO-header window and 4 counterbored
                              M2 holes (1.4 mm floor for the LCD's 3.1 mm brass standoff M2 studs + nuts!),
                              asymmetric X offsets (-36.9, +56.2 mm) so the 5" screen centers dead-on!
  4. node_c_top_cam_pir_bar : High top bridge (Z=152 mm, ~41 mm above LCD top for HDMI/USB cable bend)
                              with an 8.0 mm thick x 52 mm wide perch for the Logitech C270 clip on the
                              right/center + a front-facing DFRobot PIR bezel (23.8 mm dome window +
                              27.7 mm c2c M2 holes + wire exit notch) on the left!

Fasteners (100% from your owned + ordered hardware):
  - 12x M3x12 screws + 12x M3 nylon locknuts (4 base-to-struts, 4 struts-to-LCD-plate, 4 struts-to-top-bar)
  - 4x LCD included brass standoffs + 4x included M2 nuts
  - 2x spare M2x16 screws + 2x spare M2 locknuts (for DFRobot PIR)
  - Logitech C270 clips natively onto the 8 mm top bar!
"""

import math
from build123d import (
    Align,
    Box,
    BuildLine,
    BuildPart,
    BuildSketch,
    Cylinder,
    Location,
    Locations,
    Mode,
    Plane,
    Polyline,
    Rectangle,
    RectangleRounded,
    RegularPolygon,
    extrude,
    fillet,
    make_face,
)
import node_c_params as C

# Derived geometry shared between side struts, LCD backplate, and top bar
SQRT2 = math.sqrt(2.0)
COS45 = 1.0 / SQRT2
SIN45 = 1.0 / SQRT2

# Backplate front face (where the 15.9 mm brass standoffs touch) in world YZ:
# LCD PCB bottom-front is at (LCD_PCB_BOT_Y, LCD_PCB_BOT_Z) = (66.0, 56.0).
# Moving 15.9 mm perpendicular behind the 45-deg plane adds (+11.243 in Y, -11.243 in Z).
BP_FRONT_BOT_Y = C.LCD_PCB_BOT_Y + C.LCD_STANDOFF_LEN * SIN45   # 77.24 mm
BP_FRONT_BOT_Z = C.LCD_PCB_BOT_Z - C.LCD_STANDOFF_LEN * COS45   # 44.76 mm
BP_LEN = C.LCD_H + 6.0                                           # 84.1 mm along 45-deg slope (+3 mm top/bot margin)
BP_FRONT_TOP_Y = BP_FRONT_BOT_Y + C.LCD_H * COS45               # 132.47 mm
BP_FRONT_TOP_Z = BP_FRONT_BOT_Z + C.LCD_H * SIN45               # 100.00 mm

# Center of the 45-deg LCD Backplate FRONT face (for transforming local plate <-> world assembly)
BP_CENTER_Y = (BP_FRONT_BOT_Y + BP_FRONT_TOP_Y) / 2.0           # 104.86 mm
BP_CENTER_Z = (BP_FRONT_BOT_Z + BP_FRONT_TOP_Z) / 2.0           # 72.38 mm

# Bolt locations along the 45-deg backplate local Y (u = -34, +34 mm from plate center)
BP_MOUNT_U = (-32.0, +32.0)

# Base tray <-> strut bolt Y positions (behind Pi-top in rear spine Y = 132.8..150.8)
BASE_BOLT_YS = (C.SPINE_Y0 + 5.0, C.SPINE_Y1 - 4.5)  # 137.8, 144.3 mm (Wait: 6.5 mm apart -> widen spine slightly!)
SPINE_Y1_ACTUAL = C.POCKET_D + 22.0                   # 154.8 mm -> gives 12 mm spacing between base bolts!
BASE_BOLT_Y1 = C.POCKET_D + 5.5                       # 138.3 mm
BASE_BOLT_Y2 = SPINE_Y1_ACTUAL - 5.5                  # 149.3 mm (11.0 mm spacing, rock-solid!)

# Top bar <-> strut bolt Y positions
TOP_BOLT_Y1 = C.TOP_BAR_Y_FRONT + 8.0                 # 114.0 mm
TOP_BOLT_Y2 = SPINE_Y1_ACTUAL - 8.0                   # 146.8 mm


def build_base_tray():
    """Piece 1: Flat Pi-top [4] Base Tray (prints flat on Z=0, zero supports!)."""
    # Outer footprint:
    #   X: [-STRUT_X_CENTER - STRUT_T/2 - 2, +STRUT_X_CENTER + STRUT_T/2 + 2] = [-58.55, +58.55] -> 117.1 mm W
    #   Y: [-BASE_WALL_T, SPINE_Y1_ACTUAL] = [-3.5, +154.8] -> 158.3 mm D
    x_half = C.STRUT_X_CENTER + C.STRUT_T / 2.0 + 2.0  # 58.55 mm
    y_min = -C.BASE_WALL_T                             # -3.5 mm
    y_max = SPINE_Y1_ACTUAL                            # 154.8 mm
    tray_w = 2.0 * x_half                              # 117.1 mm
    tray_d = y_max - y_min                             # 158.3 mm
    tray_cy = (y_min + y_max) / 2.0

    wall_h_front = 10.0                                # Low front lip (below Pi-top buttons/logo!)
    wall_h_side = 14.0                                 # Left & back hug walls
    nib_h = C.PITOP_TEAL_RIM_H + 0.5                   # 4.5 mm front-right corner stop (below USB-C!)

    # Rear strut mounting lugs (flanking each strut slot so struts bolt straight down onto base!)
    # Even simpler & stronger: bolt struts HORIZONTALLY (along X) against two sturdy vertical rear mounting
    # blocks rising from the rear spine (Y = 132.8..154.8, Z = 3.5..24.0 mm)!
    # Wait: horizontal M3x12 bolts along X through a 6 mm strut + 6 mm rear lug?
    # Check bolt stack: 6.0 mm strut + 3.5 mm lug? No, 6 + 3.5 + 4 nut = 13.5 > 12 mm!
    # Check VERTICAL mounting flange on the base OR 5.0 mm rear lug + 3.0 mm counterbore in strut:
    #   Strut is 6.0 mm thick; counterbore 2.5 mm deep for M3 pan head -> 3.5 mm strut floor + 4.5 mm lug
    #   + 4.0 mm M3 locknut = 12.0 mm EXACTLY! Zero overhangs (counterbore prints flat on strut top)!
    lug_h = 22.0
    lug_t = 4.5  # X thickness of rear mounting lugs (inner side of each strut!)
    bolt_z = C.BASE_FLOOR_T + 10.0  # Z = 13.5 mm

    with BuildPart() as part:
        # 1. Flat bottom floor (Z = 0 to 3.5 mm)
        with BuildSketch(Plane.XY):
            with Locations((0, tray_cy)):
                RectangleRounded(tray_w, tray_d, 4.0)
        extrude(amount=C.BASE_FLOOR_T)

        # 2. Front wall (Y = -3.5 to 0.0, X = -54 to +53.5)
        with Locations((0, -C.BASE_WALL_T / 2.0, C.BASE_FLOOR_T)):
            Box(C.POCKET_W + 2 * C.BASE_WALL_T, C.BASE_WALL_T, wall_h_front, align=(Align.CENTER, Align.CENTER, Align.MIN))

        # 3. Left wall (X = -53.55 to -50.05, Y = -3.5 to 132.8)
        left_wall_x = -C.POCKET_W / 2.0 - C.BASE_WALL_T / 2.0
        with Locations((left_wall_x, (y_min + C.POCKET_D) / 2.0, C.BASE_FLOOR_T)):
            Box(C.BASE_WALL_T, C.POCKET_D - y_min, wall_h_side, align=(Align.CENTER, Align.CENTER, Align.MIN))

        # 4. Back wall directly behind Pi-top (Y = 132.8 to 135.8, spans cleanly BETWEEN the twin struts!)
        with Locations((0, C.POCKET_D + C.BASE_WALL_T / 2.0, C.BASE_FLOOR_T)):
            Box(C.POCKET_W, C.BASE_WALL_T, wall_h_side, align=(Align.CENTER, Align.CENTER, Align.MIN))

        # 5. Tiny 4.5 mm tall front-right corner anti-slide nib (Y = 0 to 16 mm, hugs bottom teal rim ONLY!)
        # Stays 100% below USB-C, Micro-HDMI, USB-A, BT dongle!
        right_nib_x = C.POCKET_W / 2.0 + C.BASE_WALL_T / 2.0
        with Locations((right_nib_x, 8.0, C.BASE_FLOOR_T)):
            Box(C.BASE_WALL_T, 16.0, nib_h, align=(Align.CENTER, Align.CENTER, Align.MIN))

        # 6. Twin Rear Vertical Mounting Lugs (for bolting Left & Right A-frame struts via 2x M3x12 each!)
        # Struts sit OUTSIDE the lugs at X = +-(STRUT_X_CENTER), inner face = +-(50.55 mm).
        # So lugs occupy X = [50.55 - 4.5, 50.55] = [46.05, 50.55] on +X and [-50.55, -46.05] on -X!
        strut_inner_x = C.STRUT_X_CENTER - C.STRUT_T / 2.0  # 50.55 mm
        for sx in (-1, 1):
            lug_cx = sx * (strut_inner_x - lug_t / 2.0)
            with Locations((lug_cx, (C.POCKET_D + SPINE_Y1_ACTUAL) / 2.0, C.BASE_FLOOR_T)):
                Box(lug_t, SPINE_Y1_ACTUAL - C.POCKET_D, lug_h, align=(Align.CENTER, Align.CENTER, Align.MIN))
            # Two horizontal M3 holes along X through each lug
            for by in (BASE_BOLT_Y1, BASE_BOLT_Y2):
                with Locations((lug_cx, by, bolt_z)):
                    Cylinder(radius=C.HOLE_M3 / 2.0, height=lug_t + 4.0, rotation=(0, 90, 0), mode=Mode.SUBTRACT)

        # 7. Large center floor cutout (saves ~15 g PETG while keeping full perimeter & rubber-feet support!)
        with BuildSketch(Plane.XY):
            with Locations((0, C.POCKET_D / 2.0)):
                RectangleRounded(70.0, 96.0, 8.0)
        extrude(amount=C.BASE_FLOOR_T + 1.0, mode=Mode.SUBTRACT)

    return part.part


def build_side_strut(is_right: bool = False):
    """
    Piece 2 (print 2 copies: Left & Right mirror): 6.0 mm thick A-frame side upright!
    Built in local XY print frame (X_local = World Y, Y_local = World Z, Z_local = thickness 0..6 mm)
    so it prints 100% FLAT on Z=0 with ZERO supports and maximum layer strength!
    When assembled:
      - Left strut sits at X = -STRUT_X_CENTER (outer face -56.55, inner face -50.55)
      - Right strut sits at X = +STRUT_X_CENTER (inner face +50.55, outer face +56.55)
    """
    # Compute 2D silhouette in (Y_world, Z_world) coordinates!
    # Rear vertical column: Y = 132.8 to 154.8, Z = 3.5 (sits on base tray floor!) up to TOP_BAR_Z + 8.0 (160 mm)
    # Forward 45-deg LCD arm: extends forward to support the 45-deg backplate (from BP_FRONT_BOT to BP_FRONT_TOP)
    #   Backplate BACK face sits 3.2 mm behind BP_FRONT: offset (+3.2*sin45, -3.2*cos45) = (+2.26, -2.26)!
    bp_back_bot_y = BP_FRONT_BOT_Y + C.BACKPLATE_T * SIN45 - 3.0 * COS45  # 77.38
    bp_back_bot_z = BP_FRONT_BOT_Z - C.BACKPLATE_T * COS45 - 3.0 * SIN45  # 40.37 (still > 38.3 Pi-top top!)
    bp_back_top_y = BP_FRONT_TOP_Y + C.BACKPLATE_T * SIN45 + 3.0 * COS45  # 136.85
    bp_back_top_z = BP_FRONT_TOP_Z - C.BACKPLATE_T * COS45 + 3.0 * SIN45  # 99.86

    # Top horizontal visor arm reaching forward to support the high webcam/PIR bar (Y = 106..154.8, Z = 142..152)
    top_arm_bot_z = C.TOP_BAR_Z - 11.0  # 141.0 mm
    top_arm_top_z = C.TOP_BAR_Z         # 152.0 mm (top bar sits flush on top at Z = 152..160!)

    # Outer polygon in (Y_world, Z_world) — clean, sleek, industrial C-frame profile!
    outline_pts = [
        (C.POCKET_D, C.BASE_FLOOR_T),               # Bottom-front of rear foot (sits right behind Pi-top!)
        (SPINE_Y1_ACTUAL, C.BASE_FLOOR_T),          # Bottom-back corner
        (SPINE_Y1_ACTUAL, top_arm_top_z),           # Top-back corner
        (C.TOP_BAR_Y_FRONT, top_arm_top_z),         # Top-front tip (supports webcam/PIR bar)
        (C.TOP_BAR_Y_FRONT, top_arm_bot_z),         # Underside of top visor tip
        (C.POCKET_D + 5.0, top_arm_bot_z - 12.0),   # Smooth diagonal gusset into rear column
        (C.POCKET_D + 5.0, bp_back_top_z + 2.0),    # Top of 45-deg LCD backrest
        (bp_back_top_y, bp_back_top_z),             # Backplate top-back edge
        (bp_back_bot_y, bp_back_bot_z),             # Backplate bottom-back edge (exact 45-deg face!)
        (bp_back_bot_y + 11.0, bp_back_bot_z - 1.0),# Lower diagonal truss underside
        (C.POCKET_D, bp_back_bot_z + 18.0),         # Joins rear column cleanly ABOVE Pi-top (Z ~ 58 mm)!
    ]

    bolt_z_base = C.BASE_FLOOR_T + 10.0  # 12.6 mm (matches base tray lugs!)
    cbore_depth = 1.5                    # 5.0 - 1.5 = 3.5 mm floor + 4.5 mm lug + 4.0 mm M3 locknut = 12.0 mm!

    with BuildPart() as part:
        # 1. Main 6.0 mm flat strut body
        with BuildSketch(Plane.XY):
            with BuildLine():
                Polyline(*outline_pts, close=True)
            f = make_face()
            fillet(f.vertices(), radius=1.8)
        extrude(amount=C.STRUT_T)

        # 2. Weight-saving triangular cutout in the 45-deg LCD truss & rear column (keeps >= 8 mm perimeter!)
        with BuildSketch(Plane.XY):
            with BuildLine():
                Polyline(
                    (bp_back_bot_y + 18.0, bp_back_bot_z + 9.0),
                    (C.POCKET_D + 6.0, bp_back_top_z - 12.0),
                    (C.POCKET_D + 6.0, bp_back_bot_z + 28.0),
                    close=True,
                )
            f2 = make_face()
            fillet(f2.vertices(), radius=2.5)
        extrude(amount=C.STRUT_T + 1.0, mode=Mode.SUBTRACT)

        # 3. 2x Base-mounting M3 holes (with 1.5 mm counterbore on outer face)
        # Note: after mapping (X_loc, Y_loc, Z_loc) -> (x0 + Z_loc, X_loc, Y_loc):
        #   - Left strut outer face is at -X (Z_loc = 0)!
        #   - Right strut outer face is at +X (Z_loc = STRUT_T)!
        for by in (BASE_BOLT_Y1, BASE_BOLT_Y2):
            with Locations((by, bolt_z_base, -0.5)):
                Cylinder(radius=C.HOLE_M3 / 2.0, height=C.STRUT_T + 1.0, align=(Align.CENTER, Align.CENTER, Align.MIN), mode=Mode.SUBTRACT)
            cb_z0 = (C.STRUT_T - cbore_depth) if is_right else 0.0
            with Locations((by, bolt_z_base, cb_z0)):
                Cylinder(radius=3.3, height=cbore_depth + 0.2, align=(Align.CENTER, Align.CENTER, Align.MIN), mode=Mode.SUBTRACT)

        # 4. 2x 45-deg LCD Backplate mounting holes (drilled perpendicular to 45-deg face, in-plane!)
        # Wait: bolts go perpendicular into the 45-deg edge of the strut -> put two vertical-in-plane M3
        # clearance holes through a small integral flange? NO — a flange perpendicular to the strut would
        # create an overhang!
        # INSTEAD (ZERO-SUPPORT PRO TRICK!): Use two **captive M3 locknut slots** right inside the 45-deg
        # face of the strut (parallel to the strut face -> prints 100% FLAT with ZERO supports!!), so the
        # M3x12 screws pass straight through the 45-deg LCD backplate into the strut's 45-deg edge and bite
        # into captive M3 locknuts sitting cleanly inside the strut!!
        for u in BP_MOUNT_U:
            # Point on the 45-deg backplate BACK face (where strut touches backplate)
            sy = BP_CENTER_Y + u * COS45 + C.BACKPLATE_T * SIN45
            sz = BP_CENTER_Z + u * SIN45 - C.BACKPLATE_T * COS45
            # Bolt axis goes inward into strut along (+sin45, -cos45)
            # Drill 12 mm deep M3 hole along (+sin45, -cos45) centered on strut thickness Z = STRUT_T/2
            with Locations((sy + 5.5 * SIN45, sz - 5.5 * COS45, C.STRUT_T / 2.0)):
                Cylinder(
                    radius=C.HOLE_M3 / 2.0,
                    height=13.0,
                    rotation=(0, 90, -45),
                    mode=Mode.SUBTRACT,
                )
            # Through-slot captive M3 locknut pocket (6.0 x 4.6 mm) 5.0 mm inside the 45-deg face!
            # Stack: 3.2 mm backplate + 4.0 mm PETG lip + 4.0 mm locknut = 11.2 mm -> M3x12 fits PERFECTLY!
            nut_y = sy + 6.0 * SIN45
            nut_z = sz - 6.0 * COS45
            with BuildSketch(Plane.XY):
                with Locations((nut_y, nut_z)):
                    Rectangle(4.6, 6.0, rotation=-45)
            extrude(amount=C.STRUT_T + 1.0, mode=Mode.SUBTRACT)

        # 5. 2x Top Webcam/PIR Bar mounting holes (vertical M3 holes into top edge + captive M3 nut pockets!)
        # Stack: 8.0 mm top bar? Wait: top bar is 8.0 mm thick; counterbore top bar 4.5 mm -> 3.5 mm floor
        # + 3.5 mm strut lip + 4.0 mm M3 locknut = 11.0 mm -> M3x12 fits PERFECTLY!
        for ty in (TOP_BOLT_Y1, TOP_BOLT_Y2):
            with Locations((ty, top_arm_top_z - 5.5, C.STRUT_T / 2.0)):
                Cylinder(
                    radius=C.HOLE_M3 / 2.0,
                    height=13.0,
                    rotation=(90, 0, 0),
                    mode=Mode.SUBTRACT,
                )
            with BuildSketch(Plane.XY):
                with Locations((ty, top_arm_top_z - 6.0)):
                    Rectangle(6.0, 4.6)
            extrude(amount=C.STRUT_T + 1.0, mode=Mode.SUBTRACT)

    return part.part


def build_lcd_backplate():
    """
    Piece 3: 45-degree 5-inch LCD Mounting Backplate (prints 100% flat on Z=0!).
    Local frame:
      X : Left-to-right (-61 to +61 mm), matches World X!
      Y : Bottom-to-top along the 45-deg LCD slope (-42 to +42 mm)!
      Z : 0 (back face touching struts) to 3.2 mm (front face touching 15.9 mm brass standoffs)!
    """
    plate_w = C.LCD_W + 2.0  # 123.4 mm (cleanly frames the 121.4 mm LCD & spans the 113.1 mm struts!)
    plate_h = BP_LEN         # 84.1 mm

    with BuildPart() as part:
        # 1. Flat 3.2 mm rigid backplate
        with BuildSketch(Plane.XY):
            RectangleRounded(plate_w, plate_h, 3.0)
        extrude(amount=C.BACKPLATE_T)

        # 2. Big center weight-saving & rear-header/backlight-switch clearance window!
        # Stays well inside the 4 LCD M2 studs (X = [-36.9, +56.2], Y = [-34.75, +34.75])
        with BuildSketch(Plane.XY):
            with Locations((6.0, 0.0)):
                RectangleRounded(66.0, 46.0, 6.0)
        extrude(amount=C.BACKPLATE_T + 1.0, mode=Mode.SUBTRACT)

        # 3. 4x Counterbored M2 holes for the LCD's 4 INCLUDED brass standoffs!
        # Asymmetric X offsets (-36.9, +56.2 mm) center the 5-inch LCD dead-on over the Pi-top [4]!
        # Rear counterbore (Z = 0 to 1.8 mm, dia 6.0 mm) leaves 1.4 mm solid PETG so the 3.1 mm M2
        # male tip sticks 1.7 mm into the counterbore for full engagement with the 1.6 mm included M2 nut!
        # Wait: counterbore on Z = 0 (bottom face) would bridge; instead PRINT THIS PLATE FRONT-FACE-DOWN
        # (flip 180 deg for print!) so the counterbores face UP with ZERO overhangs!
        for hx in (C.LCD_LEFT_STUD_X, C.LCD_RIGHT_STUD_X):
            for hy in (-C.LCD_HOLE_C2C_Y / 2.0, +C.LCD_HOLE_C2C_Y / 2.0):
                with Locations((hx, hy, -0.5)):
                    Cylinder(radius=C.HOLE_M2 / 2.0, height=C.BACKPLATE_T + 1.0, align=(Align.CENTER, Align.CENTER, Align.MIN), mode=Mode.SUBTRACT)
                # Counterbore on back face (Z = 0 to 1.8 mm)
                with Locations((hx, hy, -0.1)):
                    Cylinder(radius=3.5, height=C.BACKPLATE_T - C.BACKPLATE_M2_FLOOR + 0.1, align=(Align.CENTER, Align.CENTER, Align.MIN), mode=Mode.SUBTRACT)

        # 4. 4x M3 mounting holes aligning with the twin side struts at X = +-STRUT_X_CENTER, Y = +-32.0 mm!
        for sx in (-1, 1):
            for u in BP_MOUNT_U:
                with Locations((sx * C.STRUT_X_CENTER, u, -0.5)):
                    Cylinder(radius=C.HOLE_M3 / 2.0, height=C.BACKPLATE_T + 1.0, align=(Align.CENTER, Align.CENTER, Align.MIN), mode=Mode.SUBTRACT)

    return part.part


def build_top_cam_pir_bar():
    """
    Piece 4: High Top Bridge Bar holding BOTH Logitech C270 webcam clip + DFRobot PIR sensor!
    Prints 100% FLAT on Z=0 with ZERO supports!
    Layout (X = -61.5 to +61.5 mm, Y = TOP_BAR_Y_FRONT (106) to SPINE_Y1_ACTUAL (154.8)):
      - Right/Center (X = +10 mm): 8.0 mm thick x 52 mm wide front perch bar with 2 mm side alignment
        nibs so the Logitech C270 (36.3 mm clip, 8.0-9.4 mm jaw) clips on rock-solid and tilts UP & DOWN!
      - Left (X = -32 mm): Front-facing vertical PIR mounting face (Wait: vertical face on a flat bar
        prints straight UP from the bar with ZERO supports!!):
          * Holds DFRobot SEN0018 PIR (24.2 x 31.9 mm PCB, 27.7 mm c2c M2 holes) facing straight forward (-Y)!
          * 23.8 x 23.8 mm center cutout for the white Fresnel dome + 2x M2 holes for your 2 spare M2x16
            screws + 2 spare M2 locknuts + clean wire drop-down slot behind the bar straight to GPIO!
      - Big open rear cable pass-through notch behind the webcam perch so HDMI & Micro-USB cables
        from the 5-inch LCD bend cleanly without pinching!
    """
    bar_w = 2.0 * (C.STRUT_X_CENTER + C.STRUT_T / 2.0 + 3.0)  # 119.1 mm
    bar_y0 = C.TOP_BAR_Y_FRONT                                 # 106.0 mm
    bar_y1 = SPINE_Y1_ACTUAL                                   # 154.8 mm
    bar_d = bar_y1 - bar_y0                                    # 48.8 mm
    bar_cy = (bar_y0 + bar_y1) / 2.0
    bar_t = C.CAM_PERCH_T                                      # 8.0 mm (exact C270 clip thickness!)

    # Vertical front PIR wall rising UP from the front-left of the top bar (Z = 8.0 to 40.0 mm)
    # Center at X = -28.0 mm (leaves X = -6 to +52 mm completely clear for the 52 mm C270 webcam perch!)
    pir_cx = -32.0
    pir_wall_w = 32.0
    pir_wall_t = 3.2
    pir_wall_h = 34.0  # Total Z = 8.0 to 42.0 mm (fits 31.9 mm tall PIR PCB cleanly!)
    pir_cz = bar_t + pir_wall_h / 2.0  # 25.0 mm

    with BuildPart() as part:
        # 1. Main 8.0 mm thick top bridge deck
        with BuildSketch(Plane.XY):
            with Locations((0, bar_cy)):
                RectangleRounded(bar_w, bar_d, 3.0)
        extrude(amount=bar_t)

        # 2. Big rear/center cable-routing & weight-saving cutout (keeps 18 mm front webcam lip + 12 mm side rails!)
        # Front edge of bar is at Y = 106.0; webcam lip needs Y = 106.0 to 124.0 (18 mm deep)
        # Keep side rails over the struts (X = +-53.55, width 14 mm -> inner rail at X = +-46.5)
        with BuildSketch(Plane.XY):
            with Locations((0, (125.0 + bar_y1 - 8.0) / 2.0)):
                RectangleRounded(84.0, (bar_y1 - 8.0) - 125.0, 5.0)
        extrude(amount=bar_t + 1.0, mode=Mode.SUBTRACT)

        # 3. Two small 2.0 mm raised guide ribs flanking the Logitech C270 clip (centered at X = +18 mm, span 40 mm)
        cam_cx = 18.0
        for sx in (-1, 1):
            with Locations((cam_cx + sx * 21.0, bar_y0 + 9.0, bar_t)):
                Box(2.5, 16.0, 2.0, align=(Align.CENTER, Align.CENTER, Align.MIN))

        # 4. Front-facing vertical DFRobot PIR Mount on Left (X = -32.0, Y = 106..109.2, Z = 8..42 mm)
        with Locations((pir_cx, bar_y0 + pir_wall_t / 2.0, bar_t)):
            Box(pir_wall_w, pir_wall_t, pir_wall_h, align=(Align.CENTER, Align.CENTER, Align.MIN))
        # Small triangular side gusset on left outer edge of PIR wall for rock-solid stiffness
        with BuildSketch(Plane.YZ.offset(pir_cx - pir_wall_w / 2.0)):
            with BuildLine():
                Polyline(
                    (bar_y0 + pir_wall_t, bar_t),
                    (bar_y0 + 18.0, bar_t),
                    (bar_y0 + pir_wall_t, bar_t + 22.0),
                    close=True,
                )
            make_face()
        extrude(amount=2.8)
        # 23.8 x 23.8 mm center square opening for the 23.2 mm white PIR Fresnel dome (pokes cleanly out front!)
        # Wait: PIR PCB bolts from behind (+Y) with dome poking forward (-Y) -> ZERO rear component interference!
        with Locations((pir_cx, bar_y0 + pir_wall_t / 2.0, pir_cz)):
            Box(C.PIR_DOME_BASE + 0.8, pir_wall_t + 4.0, C.PIR_DOME_BASE + 0.8, mode=Mode.SUBTRACT)
        # 2x M2 through-holes at 27.7 mm vertical c2c (fits your 2 spare M2x16 screws + 2 spare M2 locknuts!)
        for sz in (-1, 1):
            with Locations((pir_cx, bar_y0 + pir_wall_t / 2.0, pir_cz + sz * (C.PIR_HOLE_C2C / 2.0))):
                Cylinder(radius=C.HOLE_M2 / 2.0, height=pir_wall_t + 4.0, rotation=(90, 0, 0), mode=Mode.SUBTRACT)

        # 5. 4x Counterbored M3 holes matching twin side struts (X = +-STRUT_X_CENTER, Y = TOP_BOLT_Y1, TOP_BOLT_Y2)
        # 4.5 mm counterbore from top -> leaves 3.5 mm floor (+ 3.5 strut lip + 4.0 locknut = 11.0 mm on M3x12!)
        for sx in (-1, 1):
            for ty in (TOP_BOLT_Y1, TOP_BOLT_Y2):
                with Locations((sx * C.STRUT_X_CENTER, ty, -0.5)):
                    Cylinder(radius=C.HOLE_M3 / 2.0, height=bar_t + 1.0, align=(Align.CENTER, Align.CENTER, Align.MIN), mode=Mode.SUBTRACT)
                with Locations((sx * C.STRUT_X_CENTER, ty, 3.5)):
                    Cylinder(radius=3.3, height=bar_t - 3.5 + 1.0, align=(Align.CENTER, Align.CENTER, Align.MIN), mode=Mode.SUBTRACT)

    return part.part


# =============================================================================
# Ghost Hardware Models for Node C Assembly & Exact Collision Checks
# =============================================================================
def build_ghost_pitop():
    with BuildPart() as p:
        with Locations((0, C.POCKET_D / 2.0, C.BASE_FLOOR_T)):
            Box(C.PITOP_W, C.PITOP_D, C.PITOP_TOTAL_H, align=(Align.CENTER, Align.CENTER, Align.MIN))
    return p.part


def build_ghost_lcd_in_world():
    """5-inch LCD PCB + 4x 15.9 mm brass standoffs + 14 mm rear black header in world 45-deg pose."""
    with BuildPart() as lcd:
        # Build in local LCD frame (front of PCB at Z = +15.9..+17.5, standoffs at Z = 0..15.9)
        with Locations((0, 0, C.LCD_STANDOFF_LEN)):
            Box(C.LCD_W, C.LCD_H, 6.0, align=(Align.CENTER, Align.CENTER, Align.MIN))
        # 4 brass standoffs
        for hx in (C.LCD_LEFT_STUD_X, C.LCD_RIGHT_STUD_X):
            for hy in (-C.LCD_HOLE_C2C_Y / 2.0, +C.LCD_HOLE_C2C_Y / 2.0):
                with Locations((hx, hy, 0)):
                    Cylinder(radius=C.LCD_STANDOFF_DIA / 2.0, height=C.LCD_STANDOFF_LEN, align=(Align.CENTER, Align.CENTER, Align.MIN))
        # 14 mm tall rear 26-pin black header
        with Locations((8.0, -8.0, C.LCD_STANDOFF_LEN - C.LCD_REAR_HEADER_H)):
            Box(34.0, 6.0, C.LCD_REAR_HEADER_H, align=(Align.CENTER, Align.CENTER, Align.MIN))
    # Transform local Z (+normal of 45-deg plate = (0, -sin45, +cos45)) into world coords!
    # Local X = World X, Local Y = (+cos45 Y, +sin45 Z), Local Z = (-sin45 Y, +cos45 Z) -> RotX(+45 deg)!
    return lcd.part.moved(Location((0, BP_CENTER_Y, BP_CENTER_Z), (45, 0, 0)))


def build_ghost_pir_in_world():
    pir_cx = -32.0
    pir_cz = C.TOP_BAR_Z + C.CAM_PERCH_T + 17.0
    with BuildPart() as pir:
        # Black PCB behind the 3.2 mm front wall
        with Locations((pir_cx, C.TOP_BAR_Y_FRONT + 3.2 + 0.8, pir_cz)):
            Box(C.PIR_PCB_W, 1.6, C.PIR_PCB_H)
        # White translucent dome poking forward (-Y) through the cutout
        with Locations((pir_cx, C.TOP_BAR_Y_FRONT - 6.0, pir_cz)):
            Box(C.PIR_DOME_BASE, C.PIR_DOME_H, C.PIR_DOME_BASE)
    return pir.part


def build_ghost_webcam_in_world():
    cam_cx = 18.0
    with BuildPart() as cam:
        # Camera head sitting slightly in front of top perch bar
        with Locations((cam_cx, C.TOP_BAR_Y_FRONT - 14.0, C.TOP_BAR_Z + 6.0)):
            Box(72.0, 22.0, 30.0)
        # Folding clip resting on top of the 8.0 mm perch bar
        with Locations((cam_cx, C.TOP_BAR_Y_FRONT + 12.0, C.TOP_BAR_Z + C.CAM_PERCH_T + 4.0)):
            Box(C.CAM_CLIP_W, 30.0, 8.0)
    return cam.part


def assemble_node_c_parts():
    """Returns (base, left_strut_w, right_strut_w, lcd_bp_w, top_bar_w) in world coordinates."""
    base = build_base_tray()
    left_s = build_side_strut(is_right=False)
    right_s = build_side_strut(is_right=True)
    bp = build_lcd_backplate()
    top_b = build_top_cam_pir_bar()

    # Map local strut (X_loc=Y_w, Y_loc=Z_w, Z_loc=thick) -> World (x0 + Z_loc, X_loc, Y_loc):
    # Step 1: RotX(+90) sends (x, y, z) -> (x, -z, y)
    # Step 2: RotZ(+90) sends (x, -z, y) -> (z, x, y)
    # Composed transform: Translate(x0, 0, 0) * RotZ(90) * RotX(90) -> exact (x0 + z, x, y)!
    strut_rot = Location((0, 0, 0), (0, 0, 90)) * Location((0, 0, 0), (90, 0, 0))
    left_w = left_s.moved(Location((-C.STRUT_X_CENTER - C.STRUT_T / 2.0, 0, 0)) * strut_rot)
    right_w = right_s.moved(Location((C.STRUT_X_CENTER - C.STRUT_T / 2.0, 0, 0)) * strut_rot)

    # Note: flip Left strut upside-down ONLY for print so its counterbore faces UP (zero bridges)!
    # Map local LCD backplate (Z_loc = 0 back..3.2 front) -> World (back face behind BP_CENTER by 3.2 mm):
    bp_w = bp.moved(Location((0, BP_CENTER_Y + C.BACKPLATE_T * SIN45, BP_CENTER_Z - C.BACKPLATE_T * COS45), (45, 0, 0)))

    # Top bar sits on top of struts at Z = TOP_BAR_Z
    top_w = top_b.moved(Location((0, 0, C.TOP_BAR_Z)))
    return base, left_w, right_w, bp_w, top_w
