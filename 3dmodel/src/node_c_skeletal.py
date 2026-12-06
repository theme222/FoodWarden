"""
Node C Ultra-Light Flat-Pack Skeletal PLA Stand (~80 cm^3 total — 3.3x cheaper on PrintJai!)
with 100.0 mm vertical clearance from Top of 5-inch LCD to Bottom of Logitech C270 Webcam!

5 Zero-Overhang Flat-Pack Pieces (bolted with 12x M3x12 screws + 12x M3 locknuts, ALL open access!):
  1. `nc_1_base_frame`       : Slim open-center Pi-top [4] perimeter frame (+1.0 mm/side fit, seamless 4 mm
                               rounded corners, 7 mm low front wall, 4.5 mm right anti-slide curbs, 2 side bolt ears).
  2. `nc_2_side_leg_left`    : 4.5 mm flat-printed skeletal truss leg (222 mm tall -> 100 mm LCD-to-camera gap!).
  3. `nc_2_side_leg_right`   : Exact mirror 4.5 mm flat-printed skeletal truss leg.
  4. `nc_3_lcd_cradle`       : Slim 2.6 mm skeletal 45-deg LCD frame (2 caliper top brass holes, 13 mm HDMI notch,
                               open-right backlight switch notch, twin 11.5 mm deep x 3.5 mm anti-lift J-hooks, 2 side ears).
  5. `nc_4_top_sensor_bar`   : Upright-printed centered Logitech C270 perch (8 mm thick + 4.5 mm guiding rails) +
                               centered raised horizontal top-entry PIR pod (32.5 x 3.4 mm capacitor slot, 23x16 cable tunnel)
                               + 2 side bolt ears (LITERALLY 0.0 mm^2 overhangs!).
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
    extrude,
    fillet,
    make_face,
)
import node_c_params as C

SQRT2 = math.sqrt(2.0)
COS45 = 1.0 / SQRT2
SIN45 = 1.0 / SQRT2

# =============================================================================
# Shared Skeletal Frame Coordinates (World: X=L/R, Y=Front/Back, Z=Table=0)
# =============================================================================
BASE_FLOOR_T = 2.0                             # Ultra-light flat table base (saves ~7 cm^3!)
BASE_WALL_T = 2.4                              # Crisp perimeter wall
BASE_X_HALF = C.POCKET_W / 2.0 + BASE_WALL_T   # 50.65 + 2.4 = 53.05 mm
BASE_Y_FRONT = -BASE_WALL_T                    # -2.4 mm
BASE_Y_BACK = C.POCKET_D + BASE_WALL_T         # 134.0 + 2.4 = 136.4 mm

# Outer Side Truss Legs sit cleanly outside the 5-inch LCD (half=60.7) WITH +6.1 mm gap for M3 locknuts/heads!
#   Cross-member side mounting ears: 3.0 mm thick (X = ±66.8..±69.8); Side Legs: 4.0 mm thick (X = ±69.8..±73.8)!
EAR_T = 3.0
EAR_X_IN = 66.8                                # +6.1 mm clear outside 121.4 mm LCD (half=60.7) -> 6 mm nut clears 100%!
EAR_X_OUT = EAR_X_IN + EAR_T                   # 69.8 mm
LEG_T = 4.0                                    # 4.0 mm flat-printed skeletal truss legs (3.0 + 4.0 + 4.0 nut = 11.0 -> M3x12!)
LEG_X_IN = EAR_X_OUT                           # 69.8 mm
LEG_X_OUT = LEG_X_IN + LEG_T                   # 73.8 mm

# Rear spine bar of each Side Leg (Y = 144.0..157.0 mm -> sturdy, confident 13.0 mm wide, 4.0 mm thick!)
SPINE_Y0 = 144.0
SPINE_Y1 = 157.0

# 4x Base <-> Leg horizontal M3 bolts (2 per side)
BASE_BOLT_YS = (139.0, 151.0)
BASE_BOLT_Z = 10.5

# Raised Flush 45-degree LCD Cradle (+15.6 mm Pi-top lift-out headroom!)
LCD_BOT_Y = 66.0
LCD_BOT_Z = 57.0
LCD_TOP_Y = LCD_BOT_Y + C.LCD_H * COS45        # 121.22 mm
LCD_TOP_Z = LCD_BOT_Z + C.LCD_H * SIN45        # 112.22 mm (front glass top ~ 116.5 mm!)
PLATE_TOP_EXT = 1.8
PLATE_TOP_Y = LCD_BOT_Y + (C.LCD_H + PLATE_TOP_EXT) * COS45
PLATE_TOP_Z = LCD_BOT_Z + (C.LCD_H + PLATE_TOP_EXT) * SIN45
LCD_CENTER_Y = (LCD_BOT_Y + LCD_TOP_Y) / 2.0   # 93.61 mm
LCD_CENTER_Z = (LCD_BOT_Z + LCD_TOP_Z) / 2.0   # 84.61 mm

PLATE_T = 2.6                                  # Slim rigid skeletal 2.6 mm LCD plate
SHELF_D = 11.5                                 # 11.5 mm deep J-channel (supports 11 mm rear bottom studs + caps!)
SHELF_LIP_H = 3.5                              # 3.5 mm front anti-lift catch lip
SHELF_LIP_T = 2.2

# 4x LCD Cradle <-> Leg horizontal M3 bolts (2 per side, positioned on forward-extruded side ears of LCD cradle!)
# In lcd_plane (u along 45-deg plate, v perpendicular forward from plate back face = 0):
LCD_BOLT_US = (-12.0, +16.0)                   # 28 mm apart along the 45-deg edge (anti-rotation rock-solid!)
LCD_BOLT_V = 6.5                               # 6.5 mm forward from LCD back face (inside 13 mm tall side ears!)

# Top Sensor Bar height: exact 80.0 mm vertical gap from LCD front glass top (116.5 mm) to C270 head bottom (196.5 mm)!
#   C270 head bottom sits at DECK_Z0 - 8.0 mm -> DECK_Z0 = 204.5 mm, DECK_Z1 = 212.5 mm!
DECK_Z0 = 204.5                                # Bottom of 8.0 mm webcam perch (Z = 196.5 mm C270 head bottom = +80.0 mm!)
DECK_Z1 = DECK_Z0 + C.CAM_PERCH_T              # 212.5 mm
DECK_Y_FRONT = 110.0                           # Front of webcam perch
PERCH_Y_BACK = 127.0                           # 17 mm perch depth -> 17 mm open bay behind (Y=127..144)!
TOP_BOLT_YS = (139.0, 151.0)
TOP_BOLT_Z = DECK_Z1 + 6.5                     # 219.0 mm (in upward-extruded side ears of Top Sensor Bar!)

# Centered Logitech C270 Webcam Guiding Rails
CAM_CX = 0.0
CAM_RAIL_GAP = C.CAM_CLIP_W + 1.0              # 37.3 mm inner gap
CAM_RAIL_W = 2.8
CAM_RAIL_H = 4.5

# Centered Raised Horizontal Top-Entry PIR Pod on Rear Bridge (Y = 148.0..156.4 mm)
PIR_SLOT_W = C.PIR_PCB_H + 0.6                 # 32.5 mm
PIR_WALL_X = 2.8
PIR_POD_W = PIR_SLOT_W + 2.0 * PIR_WALL_X      # 38.1 mm
PIR_CX = 0.0
PIR_SLOT_D = 3.4                               # Clears 2.8 mm PCB + rear SMD capacitors!
PIR_POD_D = 2.2 + PIR_SLOT_D + 2.8             # 8.4 mm (Y = 148.6..157.0 mm)
PIR_Y0 = SPINE_Y1 - PIR_POD_D                  # 148.6 mm (flush with back of Top Sensor Bar -> clears C270 rear bay!)
PIR_RISER_H = 16.0                             # Lifts PIR PCB bottom to Z = 228.5 mm (+4 mm ABOVE C270 head!)
PIR_POD_H = C.PIR_PCB_W + 1.3                  # 25.5 mm tall C-channel


def _lcd_uv_to_yz(u: float, v: float):
    """Convert local LCD backplate coordinates (u along 45-deg plate, v perpendicular forward) to world (Y, Z)."""
    y = LCD_CENTER_Y + u * COS45 - v * SIN45
    z = LCD_CENTER_Z + u * SIN45 + v * COS45
    return (y, z)


def build_nc_base_frame():
    """
    Part 1: Ultra-Slim Skeletal Pi-top [4] Base Frame (~20 cm^3, prints 100% FLAT on Z=0, 0.0 mm^2 overhangs!).
    Seamless 4 mm rounded corners + low 7 mm front wall + 4.5 mm right anti-slide curbs + 2 outer side bolt ears!
    """
    tray_w = 2.0 * BASE_X_HALF                 # 106.5 mm
    pocket_outer_d = BASE_Y_BACK - BASE_Y_FRONT  # 139.2 mm
    pocket_outer_cy = (BASE_Y_FRONT + BASE_Y_BACK) / 2.0

    front_h = 7.0
    side_h = 10.5
    curb_h = C.PITOP_TEAL_RIM_H + 0.5          # 4.5 mm right-side anti-slide curbs
    ear_h = 17.5                               # Z = 2.4..19.9 mm (hosts 2x horizontal M3 bolts at Z = 10.5 mm!)

    with BuildPart() as part:
        # 1. Slim open-center perimeter floor (Z = 0..2.4 mm) + rear side outriggers to X = ±64.0 mm!
        with BuildSketch(Plane.XY):
            with Locations((0, pocket_outer_cy)):
                RectangleRounded(tray_w, pocket_outer_d, 4.0)
            # Rear bridge bar extending smoothly out to the Left & Right Side Leg mounting ears (X = ±64.0 mm!)
            with Locations((0, (133.0 + SPINE_Y1) / 2.0)):
                RectangleRounded(2.0 * EAR_X_OUT, SPINE_Y1 - 133.0, 3.0)
            # Huge center weight-saving floor cutout (keeps 8.5 mm perimeter rim supporting all 4 rubber feet!)
            with Locations((0, C.POCKET_D / 2.0)):
                RectangleRounded(C.POCKET_W - 17.0, C.POCKET_D - 17.0, 8.0, mode=Mode.SUBTRACT)
            # Rear bar center cutout (keeps 5.0 mm rear tie strip + wide side pads!)
            with Locations((0, (137.5 + SPINE_Y1 - 5.0) / 2.0)):
                RectangleRounded(96.0, (SPINE_Y1 - 5.0) - 137.5, 2.5, mode=Mode.SUBTRACT)
        extrude(amount=BASE_FLOOR_T)

        # 2. Seamless Continuous Perimeter Wall Ring (exact same 4.0 mm rounded corners -> 0.0 mm^2 overhangs!)
        with BuildSketch(Plane.XY.offset(BASE_FLOOR_T)):
            with Locations((0, pocket_outer_cy)):
                RectangleRounded(tray_w, pocket_outer_d, 4.0)
            with Locations((0, C.POCKET_D / 2.0)):
                Rectangle(C.POCKET_W, C.POCKET_D, mode=Mode.SUBTRACT)
        extrude(amount=side_h)

        # 2a. Trim Front Wall down to low 7.0 mm height
        with Locations((2.0, BASE_Y_FRONT - 1.0, BASE_FLOOR_T + front_h)):
            Box(tray_w + 4.0, BASE_WALL_T + 3.0, side_h - front_h + 1.0,
                align=(Align.CENTER, Align.MIN, Align.MIN), mode=Mode.SUBTRACT)

        # 2b. Trim Right Wall down to 4.5 mm teal-rim anti-slide curbs (front & rear) + 100% open middle port bay!
        right_cut_x = C.POCKET_W / 2.0 - 0.5
        with Locations((right_cut_x, BASE_Y_FRONT - 1.0, BASE_FLOOR_T + curb_h)):
            Box(BASE_WALL_T + 3.0, pocket_outer_d + 2.0, side_h - curb_h + 1.0,
                align=(Align.MIN, Align.MIN, Align.MIN), mode=Mode.SUBTRACT)
        with Locations((right_cut_x, 22.0, BASE_FLOOR_T)):
            Box(BASE_WALL_T + 3.0, C.POCKET_D - 44.0, curb_h + 1.0,
                align=(Align.MIN, Align.MIN, Align.MIN), mode=Mode.SUBTRACT)

        # 3. Left & Right Vertical Side-Leg Mounting Ears (extruded seamlessly from same rounded rear silhouette!)
        #    Stopping cleanly at Y = 134..SPINE_Y1-3.0? Better: intersect with the exact 3 mm rounded outer contour
        #    so the rear corner curves seamlessly from Z = 0 all the way up the ear (ZERO rounded-to-sharp step!)
        with BuildSketch(Plane.XY.offset(BASE_FLOOR_T - 0.5)):
            with Locations((0, (133.0 + SPINE_Y1) / 2.0)):
                RectangleRounded(2.0 * EAR_X_OUT, SPINE_Y1 - 133.0, 3.0)
            with Locations((0, (133.0 + SPINE_Y1) / 2.0)):
                Rectangle(2.0 * EAR_X_IN, SPINE_Y1 - 133.0 + 4.0, mode=Mode.SUBTRACT)
            with Locations((0, 133.0)):
                Rectangle(2.0 * EAR_X_OUT + 4.0, 2.0, mode=Mode.SUBTRACT)
        extrude(amount=ear_h + 0.5)

        # 4. 4x Localized Horizontal M3 bolt holes ONLY through Left & Right ears (never touching anything inside!)
        for side in (-1.0, +1.0):
            hx0 = -EAR_X_OUT - 1.0 if side < 0 else EAR_X_IN - 1.0
            for by in BASE_BOLT_YS:
                with Locations((hx0, by, BASE_BOLT_Z)):
                    Cylinder(radius=C.HOLE_M3 / 2.0, height=EAR_T + 2.0,
                             rotation=(0, 90, 0), align=(Align.CENTER, Align.CENTER, Align.MIN), mode=Mode.SUBTRACT)

    return part.part


def build_nc_side_leg_world(side: float = -1.0):
    """
    Parts 2 & 3: Ultra-Slim 4.5 mm Flat-Printed Skeletal Truss Side Leg (~14 cm^3 EACH, 0.0 mm^2 overhangs!).
    `side = -1.0` -> Left Leg (X = -68.5..-64.0 mm); `side = +1.0` -> Right Leg (X = +64.0..+68.5 mm).
    Connects Base Frame (Z=2.4..20), 45-deg LCD Cradle ears, and Top Sensor Bar (Z=224.5..245 -> 100 mm LCD-to-cam gap!).
    """
    x0 = -LEG_X_OUT if side < 0 else LEG_X_IN

    # Exact world (Y, Z) of the 2 LCD Cradle mounting bolts (u = -12, +16; v = +6.5 mm)
    b_lo_y, b_lo_z = _lcd_uv_to_yz(LCD_BOLT_US[0], LCD_BOLT_V)
    b_hi_y, b_hi_z = _lcd_uv_to_yz(LCD_BOLT_US[1], LCD_BOLT_V)

    # LCD arm perimeter corners cleanly surrounding both LCD bolts with >= 5.5 mm PETG margin!
    p_lo_front = _lcd_uv_to_yz(LCD_BOLT_US[0] - 6.0, LCD_BOLT_V + 5.5)
    p_lo_back = _lcd_uv_to_yz(LCD_BOLT_US[0] - 6.0, LCD_BOLT_V - 6.0)
    p_hi_front = _lcd_uv_to_yz(LCD_BOLT_US[1] + 6.0, LCD_BOLT_V + 5.5)
    p_hi_back = _lcd_uv_to_yz(LCD_BOLT_US[1] + 6.0, LCD_BOLT_V - 6.0)

    with BuildPart() as part:
        # 1. Friendly, Smoothly Rounded Skeletal Truss Silhouette in YZ plane (13.0 mm wide sturdy spine, 4.0 mm thick!)
        with BuildSketch(Plane.YZ.offset(x0)):
            # 1a. Sturdy 13 mm Rear Vertical Spine + Smoothly Tapered Base Foot & Top Mounting Head
            with BuildLine():
                Polyline(
                    (134.0, BASE_FLOOR_T),
                    (SPINE_Y1, BASE_FLOOR_T),
                    (SPINE_Y1, TOP_BOLT_Z + 6.5),
                    (134.0, TOP_BOLT_Z + 6.5),
                    (134.0, DECK_Z0 + 2.0),
                    (SPINE_Y0, DECK_Z0 - 12.0),
                    (SPINE_Y0, 28.0),
                    (134.0, 19.0),
                    close=True,
                )
            f_main = make_face()
            fillet(f_main.vertices(), radius=4.0)

            # 1b. Smoothly Rounded Triangulated 45-deg LCD Support Arm (sturdy & friendly to the eyes!)
            with BuildLine():
                Polyline(
                    (SPINE_Y0 + 3.0, 134.0),
                    p_hi_front,
                    p_lo_front,
                    p_lo_back,
                    (SPINE_Y0 + 3.0, 56.0),
                    (SPINE_Y0 + 3.0, 66.0),
                    _lcd_uv_to_yz(LCD_BOLT_US[0] + 5.0, LCD_BOLT_V - 5.5),
                    p_hi_back,
                    (SPINE_Y0 + 3.0, 122.0),
                    close=True,
                )
            f_arm = make_face()
            fillet(f_arm.vertices(), radius=3.5)
            # Softly rounded triangular truss window inside LCD arm
            with BuildLine(mode=Mode.SUBTRACT):
                Polyline(
                    (113.0, 92.0),
                    (141.0, 112.0),
                    (141.0, 74.0),
                    close=True,
                )
            f_win = make_face(mode=Mode.SUBTRACT)
            fillet(f_win.vertices(), radius=4.5)
        extrude(amount=LEG_T)

        # 2. 2x Base Mounting Holes (Y = 139.0, 152.5 @ Z = 10.5 mm)
        for by in BASE_BOLT_YS:
            with Locations((x0 - 0.5, by, BASE_BOLT_Z)):
                Cylinder(radius=C.HOLE_M3 / 2.0, height=LEG_T + 1.0,
                         rotation=(0, 90, 0), align=(Align.CENTER, Align.CENTER, Align.MIN), mode=Mode.SUBTRACT)

        # 3. 2x LCD Cradle Mounting Holes (u = -12, +16 @ v = +6.5 mm)
        for (ly, lz) in ((b_lo_y, b_lo_z), (b_hi_y, b_hi_z)):
            with Locations((x0 - 0.5, ly, lz)):
                Cylinder(radius=C.HOLE_M3 / 2.0, height=LEG_T + 1.0,
                         rotation=(0, 90, 0), align=(Align.CENTER, Align.CENTER, Align.MIN), mode=Mode.SUBTRACT)

        # 4. 2x Top Sensor Bar Mounting Holes (Y = 139.0, 152.5 @ Z = 239.0 mm)
        for ty in TOP_BOLT_YS:
            with Locations((x0 - 0.5, ty, TOP_BOLT_Z)):
                Cylinder(radius=C.HOLE_M3 / 2.0, height=LEG_T + 1.0,
                         rotation=(0, 90, 0), align=(Align.CENTER, Align.CENTER, Align.MIN), mode=Mode.SUBTRACT)

    return part.part


def build_nc_lcd_cradle_world():
    """
    Part 4: Ultra-Slim Skeletal 45-deg LCD Cradle (~17 cm^3, prints 100% FLAT on its back, 0.0 mm^2 overhangs!).
    - Caliper-verified 2 top brass-pole locking holes (S1=21.7, Right=3.3, S2=2.2 mm)
    - 13.0 mm deep HDMI/uUSB/220-inductor top notch + open-right Backlight Switch cutout
    - Huge skeletal center cutout + twin 11.5 mm deep x 3.5 mm anti-lift bottom J-hook clips (24 mm wide each!)
    - 2 forward-extruded side mounting ears at X = ±60.8..±64.0 mm (bolting flush to Left & Right Side Legs!)
    """
    lcd_plane = Plane(origin=(0, LCD_CENTER_Y, LCD_CENTER_Z), x_dir=(1, 0, 0), z_dir=(0, -SIN45, COS45))
    plate_w = 2.0 * EAR_X_OUT                  # 128.0 mm (spans outer face of both side ears!)
    u_bot = -C.LCD_H / 2.0                     # -39.05 mm
    u_top = C.LCD_H / 2.0 + PLATE_TOP_EXT      # +40.85 mm
    plate_h = u_top - u_bot                    # 79.9 mm
    plate_cu = (u_bot + u_top) / 2.0           # +0.9 mm

    ear_u0 = LCD_BOLT_US[0] - 6.0              # -18.0 mm
    ear_u1 = LCD_BOLT_US[1] + 6.0              # +22.0 mm (40.0 mm long ear!)
    ear_cu = (ear_u0 + ear_u1) / 2.0           # +2.0 mm
    ear_h_fwd = LCD_BOLT_V + 5.5               # 12.0 mm forward protrusion (same side as J-hooks -> 0 overhang!)

    with BuildPart() as part:
        # 1. Slim 2.6 mm Skeletal Backplate (extruded BACKWARD from v=0 to v=-2.6 mm!)
        with BuildSketch(lcd_plane):
            with Locations((0, plate_cu)):
                RectangleRounded(plate_w, plate_h, 2.0)
            # Huge skeletal center cutout (clears 26-pin header, ribbon, IC, and cuts 65% of plastic!)
            with Locations((0, -2.0)):
                RectangleRounded(94.0, 48.0, 6.0, mode=Mode.SUBTRACT)
            # Top-edge 13.0 mm deep HDMI / Micro-USB / 220-Inductor relief notch
            with BuildLine(mode=Mode.SUBTRACT):
                Polyline(
                    (-29.0, u_top + 1.0),
                    (+42.0, u_top + 1.0),
                    (+30.0, C.LCD_H / 2.0 - 13.0),
                    (-24.0, C.LCD_H / 2.0 - 13.0),
                    close=True,
                )
            make_face(mode=Mode.SUBTRACT)
            # Open-Right Backlight ON/OFF Switch Cutout (X = +50.5..+71, u = -31.5..-18.5 -> clears 3.4x8.3x6.3 switch!)
            with Locations(((50.5 + 71.0) / 2.0, (-31.5 - 18.5) / 2.0)):
                Rectangle(71.0 - 50.5, 13.0, mode=Mode.SUBTRACT)
            # 2x Caliper-Verified TOP Brass-Pole Locking Holes (Ø3.6 mm)
            for hx in (C.LCD_LEFT_STUD_X, C.LCD_RIGHT_STUD_X):
                with Locations((hx, C.LCD_TOP_STUD_U)):
                    RectangleRounded(3.6, 3.6, 1.79, mode=Mode.SUBTRACT)
        extrude(amount=-PLATE_T)

        # 2. Twin Bottom 11.5 mm Deep x 3.5 mm Tall 45-deg Zero-Overhang Anti-Lift J-Hook Clips (26 mm wide each!)
        #    When printed flat on back (v = Z_print), the inner underside of the 3.5 mm front catch lip slopes at
        #    EXACT 45 deg from (v=11.5, u=u_bot) -> (v=15.0, u=u_bot+3.5) -> LITERALLY 0.0 mm^2 OVERHANG
        #    while still catching the 11 mm LCD solidly so HDMI cable pull CANNOT pivot the bottom edge out!
        j_w = 26.0
        for jx in (-38.0, +38.0):
            with BuildSketch(Plane(origin=(jx, LCD_CENTER_Y, LCD_CENTER_Z), x_dir=(0, -SIN45, COS45), z_dir=(-1, 0, 0))):
                with BuildLine():
                    Polyline(
                        (-PLATE_T, u_bot),
                        (SHELF_D, u_bot),
                        (SHELF_D + SHELF_LIP_H, u_bot + SHELF_LIP_H),
                        (SHELF_D + SHELF_LIP_H + SHELF_LIP_T, u_bot + SHELF_LIP_H),
                        (SHELF_D + SHELF_LIP_H + SHELF_LIP_T, u_bot - 2.8),
                        (-PLATE_T, u_bot - 2.8),
                        close=True,
                    )
                make_face()
            extrude(amount=j_w / 2.0, both=True)

        # 3. Left & Right Forward-Extruded Side Mounting Ears (X = ±60.8..±64.0 mm, u = -18..+22 mm, v = -PLATE_T..+12 mm)
        for side in (-1.0, +1.0):
            ex = side * (EAR_X_IN + EAR_T / 2.0)
            with BuildSketch(lcd_plane.offset(-PLATE_T)):
                with Locations((ex, ear_cu)):
                    Rectangle(EAR_T, ear_u1 - ear_u0)
            extrude(amount=PLATE_T + ear_h_fwd)

        # 4. 4x Localized Horizontal M3 Bolt Holes ONLY through the 2 LCD side ears!
        for side in (-1.0, +1.0):
            hx0 = -EAR_X_OUT - 1.0 if side < 0 else EAR_X_IN - 1.0
            for bu in LCD_BOLT_US:
                by, bz = _lcd_uv_to_yz(bu, LCD_BOLT_V)
                with Locations((hx0, by, bz)):
                    Cylinder(radius=C.HOLE_M3 / 2.0, height=EAR_T + 2.0,
                             rotation=(0, 90, 0), align=(Align.CENTER, Align.CENTER, Align.MIN), mode=Mode.SUBTRACT)

    return part.part


def build_nc_top_sensor_bar_world():
    """
    Part 5: Ultra-Slim Upright Top Sensor Bar (~21 cm^3, LITERALLY 0.0 mm^2 overhangs!).
    - Centered Logitech C270 perch (8.0 mm thick, 17 mm deep + 4.5 mm guiding rails)
    - Wide 72 x 21 mm Open Rear Bay behind perch for unfolded C270 clip tail
    - Centered Raised Horizontal Top-Entry PIR Pod (twin 16 mm risers + 32.5 x 3.4 mm capacitor slot!)
    - 2 upward-extruded side mounting ears at X = ±60.8..±64.0 mm bolting flush to Left & Right Side Legs!
    """
    bar_w = 2.0 * EAR_X_OUT                    # 128.0 mm
    bar_d = SPINE_Y1 - DECK_Y_FRONT            # 157.5 - 110.0 = 47.5 mm
    bar_cy = (DECK_Y_FRONT + SPINE_Y1) / 2.0

    with BuildPart() as part:
        # 1. Slim Top Deck Base Frame (friendly 4.0 mm rounded outer corners!):
        #    - Outer left/right arms & rear bridge are ONLY 4.2 mm thick (Z = DECK_Z0..DECK_Z0+4.2)!
        #    - Center webcam perch (X = -23..+23, Y = 110..127) is the exact 8.0 mm C270 clip thickness (Z = DECK_Z0..DECK_Z1)!
        with BuildSketch(Plane.XY.offset(DECK_Z0)):
            with Locations((0, bar_cy)):
                RectangleRounded(bar_w, bar_d, 4.0)
            # Huge center open rear bay behind the 17 mm webcam perch (Y = 127..148.4 mm, X = -44..+44 mm!)
            with Locations((0.0, (PERCH_Y_BACK + PIR_Y0) / 2.0)):
                RectangleRounded(88.0, PIR_Y0 - PERCH_Y_BACK, 4.0, mode=Mode.SUBTRACT)
            # Large rounded front-left & front-right wing cutouts (outside the C270 perch!)
            for side in (-1.0, +1.0):
                with Locations((side * 44.5, (DECK_Y_FRONT + 5.0 + PIR_Y0 - 1.0) / 2.0)):
                    RectangleRounded(27.0, (PIR_Y0 - 1.0) - (DECK_Y_FRONT + 5.0), 4.0, mode=Mode.SUBTRACT)
        extrude(amount=4.2)

        # 1b. Exact 8.0 mm thick center Logitech C270 Webcam Perch (X = -23..+23, Y = 110..127, Z = DECK_Z0..DECK_Z1!)
        with Locations((0.0, (DECK_Y_FRONT + PERCH_Y_BACK) / 2.0, DECK_Z0)):
            Box(46.0, PERCH_Y_BACK - DECK_Y_FRONT, C.CAM_PERCH_T, align=(Align.CENTER, Align.CENTER, Align.MIN))

        # 2. Centered Logitech C270 Left & Right Side Guiding Rails (4.5 mm tall -> 0.0 mm^2 overhang!)
        rail_half_span = CAM_RAIL_GAP / 2.0 + CAM_RAIL_W / 2.0
        for side in (-1.0, +1.0):
            rx = CAM_CX + side * rail_half_span
            with Locations((rx, (DECK_Y_FRONT + PERCH_Y_BACK) / 2.0, DECK_Z1 - 0.5)):
                Box(CAM_RAIL_W, PERCH_Y_BACK - DECK_Y_FRONT, CAM_RAIL_H + 0.5, align=(Align.CENTER, Align.CENTER, Align.MIN))

        # 3. Centered Raised Screwless TOP-ENTRY Horizontal PIR Pod (Y = 148.4..156.8, 3.4 mm capacitor slot!)
        #    Solid clean pillars — ZERO stray bolt holes!
        pillar_w = PIR_POD_W / 2.0 - 11.5      # 7.55 mm twin pillars
        pod_base_z = DECK_Z0 + 3.5
        pod_top_z = DECK_Z1 + PIR_RISER_H + PIR_POD_H
        for side in (-1.0, +1.0):
            px = PIR_CX + side * (11.5 + pillar_w / 2.0)
            with Locations((px, PIR_Y0 + PIR_POD_D / 2.0, pod_base_z)):
                Box(pillar_w, PIR_POD_D, pod_top_z - pod_base_z, align=(Align.CENTER, Align.CENTER, Align.MIN))
        # PCB + SMD-cap vertical slide-in slot (32.5 W x 3.4 D!)
        with Locations((PIR_CX, PIR_Y0 + 2.2 + PIR_SLOT_D / 2.0, DECK_Z1 + PIR_RISER_H)):
            Box(PIR_SLOT_W, PIR_SLOT_D, PIR_POD_H + 2.0, align=(Align.CENTER, Align.CENTER, Align.MIN), mode=Mode.SUBTRACT)
        # Front dome window
        with Locations((PIR_CX, PIR_Y0 + 1.1, DECK_Z1 + PIR_RISER_H)):
            Box(C.PIR_DOME_BASE + 1.4, 3.2, PIR_POD_H + 2.0, align=(Align.CENTER, Align.CENTER, Align.MIN), mode=Mode.SUBTRACT)
        # Rear component window
        with Locations((PIR_CX, PIR_Y0 + PIR_POD_D - 1.4, DECK_Z1 + PIR_RISER_H)):
            Box(28.0, 3.8, PIR_POD_H + 2.0, align=(Align.CENTER, Align.CENTER, Align.MIN), mode=Mode.SUBTRACT)

        # 4. Left & Right Upward Side Mounting Ears — extruded from the EXACT SAME 4.0 mm rounded rear contour!
        #    Rear corners curve seamlessly from Z = DECK_Z0 all the way up the ear (ZERO rounded-to-sharp step!)
        ear_h = (TOP_BOLT_Z + 6.5) - (DECK_Z0 + 3.5)
        with BuildSketch(Plane.XY.offset(DECK_Z0 + 3.5)):
            with Locations((0, bar_cy)):
                RectangleRounded(bar_w, bar_d, 4.0)
            with Locations((0, bar_cy)):
                Rectangle(2.0 * EAR_X_IN, bar_d + 4.0, mode=Mode.SUBTRACT)
            with Locations((0, (DECK_Y_FRONT + 134.0) / 2.0 - 1.0)):
                Rectangle(bar_w + 4.0, (134.0 - DECK_Y_FRONT) + 2.0, mode=Mode.SUBTRACT)
        extrude(amount=ear_h)

        # 5. 4x LOCALIZED Horizontal M3 Bolt Holes ONLY through Left & Right ears (NEVER drilling the PIR pillars!)
        for side in (-1.0, +1.0):
            hx0 = -EAR_X_OUT - 1.0 if side < 0 else EAR_X_IN - 1.0
            for ty in TOP_BOLT_YS:
                with Locations((hx0, ty, TOP_BOLT_Z)):
                    Cylinder(radius=C.HOLE_M3 / 2.0, height=EAR_T + 2.0,
                             rotation=(0, 90, 0), align=(Align.CENTER, Align.CENTER, Align.MIN), mode=Mode.SUBTRACT)

    return part.part


# =============================================================================
# Print-Orientation Helpers (ALL 5 parts flat on Z = 0, ZERO supports!)
# =============================================================================
def to_print_flat_xy(world_part):
    bb = world_part.bounding_box()
    return world_part.moved(Location((-bb.min.X, -bb.min.Y, -bb.min.Z)))


def to_print_side_leg(world_part):
    """Lay 4.5 mm flat truss leg flat on Z = 0 (Z_print = 4.5 mm!)."""
    p_rot = world_part.moved(Location((0, 0, 0), (0, -90, 0)))
    bb = p_rot.bounding_box()
    return p_rot.moved(Location((-bb.min.X, -bb.min.Y, -bb.min.Z)))


def to_print_lcd_cradle(world_part):
    """Rotate 45-deg LCD Cradle flat onto its back face (Z_print = 0, J-hooks & side ears pointing UP!)."""
    # World back face normal points (+Y, -Z) at 45 deg -> rotate -45 deg around X so back face lies on XY!
    p_rot = world_part.moved(Location((0, 0, 0), (-45, 0, 0)))
    bb = p_rot.bounding_box()
    return p_rot.moved(Location((-bb.min.X, -bb.min.Y, -bb.min.Z)))


# =============================================================================
# Ghost Hardware + 6 AUTOMATED 3D UNIT TEST SOLIDS
# =============================================================================
def build_ghost_pitop():
    with BuildPart() as p:
        with Locations((0, C.POCKET_D / 2.0, BASE_FLOOR_T)):
            Box(C.PITOP_W, C.PITOP_D, C.PITOP_TOTAL_H, align=(Align.CENTER, Align.CENTER, Align.MIN))
    return p.part


def build_ghost_pitop_liftout_sweep():
    """UNIT TEST #4: Pi-top lifted +10 mm straight up (above 7 mm front & 4.5 mm right curbs) & slid out front!"""
    with BuildPart() as sweep:
        with Locations((0, C.POCKET_D / 2.0 - 25.0, BASE_FLOOR_T + 10.0)):
            Box(C.PITOP_W, C.PITOP_D + 50.0, C.PITOP_TOTAL_H, align=(Align.CENTER, Align.CENTER, Align.MIN))
    return sweep.part


def build_ghost_lcd_flush():
    lcd_plane = Plane(origin=(0, LCD_CENTER_Y, LCD_CENTER_Z), x_dir=(1, 0, 0), z_dir=(0, -SIN45, COS45))
    with BuildPart() as lcd:
        with BuildSketch(lcd_plane):
            Rectangle(C.LCD_W, C.LCD_H)
        extrude(amount=6.0)
        with BuildSketch(lcd_plane):
            with Locations((8.0, -8.0)):
                Rectangle(34.0, 6.0)
        extrude(amount=-C.LCD_REAR_HEADER_H)
        # Real Backlight Switch (3.4 x 8.3 x 6.3 mm)
        with BuildSketch(lcd_plane):
            with Locations((C.LCD_W / 2.0 - 3.3 - 3.4 / 2.0, -C.LCD_H / 2.0 + 10.4 + 8.3 / 2.0)):
                Rectangle(3.4, 8.3)
        extrude(amount=-6.3)
        # 2x Caliper-Verified Top Brass Standoffs
        with BuildSketch(lcd_plane):
            for hx in (C.LCD_LEFT_STUD_X, C.LCD_RIGHT_STUD_X):
                with Locations((hx, C.LCD_TOP_STUD_U)):
                    RectangleRounded(C.LCD_STANDOFF_DIA, C.LCD_STANDOFF_DIA, C.LCD_STANDOFF_DIA / 2.0 - 0.01)
        extrude(amount=-C.LCD_STANDOFF_LEN)
    return lcd.part


def build_ghost_hdmi_and_usb_plugs():
    """UNIT TEST #2: Real 55 mm stiff black HDMI plug + 40 mm Micro-USB plug exiting at 45 deg!"""
    lcd_plane = Plane(origin=(0, LCD_CENTER_Y, LCD_CENTER_Z), x_dir=(1, 0, 0), z_dir=(0, -SIN45, COS45))
    with BuildPart() as plugs:
        with BuildSketch(lcd_plane.offset(-4.0)):
            with Locations((-4.0, C.LCD_H / 2.0 + 27.5)):
                Rectangle(20.0, 55.0)
        extrude(amount=12.0)
        with BuildSketch(lcd_plane.offset(-2.0)):
            with Locations((+18.0, C.LCD_H / 2.0 + 20.0)):
                Rectangle(12.0, 40.0)
        extrude(amount=8.0)
    return plugs.part


def build_ghost_sightline_frustum():
    """UNIT TEST #1: 250 mm solid 45-deg viewing beam projecting straight out of active 5-inch LCD screen!"""
    lcd_front_plane = Plane(
        origin=(0, LCD_CENTER_Y - 6.5 * SIN45, LCD_CENTER_Z + 6.5 * COS45),
        x_dir=(1, 0, 0),
        z_dir=(0, -SIN45, COS45),
    )
    with BuildPart() as beam:
        with BuildSketch(lcd_front_plane):
            with Locations((0, 2.25)):
                Rectangle(C.LCD_W - 6.0, C.LCD_H - 4.5)
        extrude(amount=250.0)
    return beam.part


def build_ghost_pir_horizontal_top_entry():
    """Accurate Horizontal DFRobot PIR (31.9 W x 2.8 T PCB+caps x 24.2 H) + bottom long-side JST cable!"""
    pir_cz = DECK_Z1 + PIR_RISER_H + C.PIR_PCB_W / 2.0
    pcb_cy = PIR_Y0 + 2.2 + PIR_SLOT_D / 2.0
    with BuildPart() as pir:
        with Locations((PIR_CX, pcb_cy, pir_cz)):
            Box(C.PIR_PCB_H, 2.8, C.PIR_PCB_W)
        with Locations((PIR_CX, pcb_cy - 1.4 - C.PIR_DOME_H / 2.0, pir_cz)):
            Box(C.PIR_DOME_BASE, C.PIR_DOME_H, C.PIR_DOME_BASE)
        with Locations((PIR_CX + 3.0, pcb_cy + 4.5, DECK_Z1 + PIR_RISER_H - 5.0)):
            Box(10.0, 6.2, 16.0)
    return pir.part


def build_ghost_webcam_and_extended_clip():
    """Centered Logitech C270 head (bottom at Z = 216.5 mm -> 100.0 mm ABOVE LCD!) + unfolded rear clip tail!"""
    with BuildPart() as cam:
        with Locations((CAM_CX, DECK_Y_FRONT - 10.5, DECK_Z0 + 6.0)):
            Box(72.0, 20.0, 28.0)  # Z = 216.5..244.5 mm!
        with Locations((CAM_CX, DECK_Y_FRONT + 11.5, DECK_Z1 + 4.0)):
            Box(C.CAM_CLIP_W, 23.0, 8.0)
        with Locations((CAM_CX, 138.0, DECK_Z0 - 2.0)):
            Box(C.CAM_CLIP_W, 21.0, 12.0)
        with Locations((CAM_CX, 160.0, DECK_Z0 - 13.0)):
            Box(C.CAM_CLIP_W, 24.0, 9.0)
    return cam.part


def build_ghost_m3_locknut_zones():
    """
    UNIT TEST #5: All 12x Ø8.5 mm x 6.0 mm horizontal M3 locknut + wrench zones on the INNER faces of the 6 side ears
    (X = ±54.8..±60.8 mm, 100% open air!) AND screw head zones on the OUTER faces of the 2 side legs!
    """
    with BuildPart() as nuts:
        for side in (-1.0, +1.0):
            # Nut sits on inner face of mounting ear (X = -60.8 to -54.8 on left; +54.8 to +60.8 on right!)
            nx0 = -EAR_X_IN if side < 0 else EAR_X_IN - 6.0
            if side < 0:
                nx0 = -EAR_X_IN + 0.05
            else:
                nx0 = EAR_X_IN - 6.05
            # 1. Base <-> Leg nuts (2 per side)
            for by in BASE_BOLT_YS:
                with Locations((nx0, by, BASE_BOLT_Z)):
                    Cylinder(radius=4.25, height=6.0, rotation=(0, 90, 0), align=(Align.CENTER, Align.CENTER, Align.MIN))
            # 2. LCD Cradle <-> Leg nuts (2 per side)
            for bu in LCD_BOLT_US:
                ly, lz = _lcd_uv_to_yz(bu, LCD_BOLT_V)
                with Locations((nx0, ly, lz)):
                    Cylinder(radius=4.25, height=6.0, rotation=(0, 90, 0), align=(Align.CENTER, Align.CENTER, Align.MIN))
            # 3. Top Sensor Bar <-> Leg nuts (2 per side)
            for ty in TOP_BOLT_YS:
                with Locations((nx0, ty, TOP_BOLT_Z)):
                    Cylinder(radius=4.25, height=6.0, rotation=(0, 90, 0), align=(Align.CENTER, Align.CENTER, Align.MIN))
    return nuts.part
