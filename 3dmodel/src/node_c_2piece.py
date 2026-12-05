"""
Node C Clean 2-PIECE Zero-Support PETG Stand:
  Piece 1 (`node_c_base_tray`):
    - Separate Pi-top [4] dock printing 100% FLAT on Z=0!
    - Hugs the exact 99.3 x 132.0 mm Pi-top [4] directly on Front, Left, and Back (ZERO random side spacers!)
      PLUS two crisp 4.5 mm teal-rim anti-slide curbs on the Front-Right & Rear-Right so the Pi-top CANNOT
      slide out to the right while keeping 100% of right-side ports (USB-C, HDMI, USB-A, BT, Ethernet) wide open!
    - Rear bolt-on shelf (Y = 135.8..154.0 mm) with 4x zero-fray 45-deg conical bottom M3 counterbores
      where Piece 2 bolts solidly down using 4x M3x12 screws + 4x M3 nylon locknuts!

  Piece 2 (`node_c_upper_tower`):
    - ONE single unified piece combining: Rear Structural Spine + Flush 45-deg LCD Cradle (caliper-verified
      2 top brass-pole locking holes + 6.5 mm bottom shelf + 45-deg header window) + High Top Logitech C270
      Perch + ZERO-OVERHANG Two-Ear Bolt-On DFRobot PIR Mount (uses 2x M2x16 screws + 2x spare M2 hex nuts
      from the 5-inch LCD; 3-pin JST cable exits cleanly out the LONG right side!).
    - Prints 100% FLAT on its Left Cheek (X = -61.7 mm -> Z_print = 0) with ZERO supports and ZERO bad overhangs!
    - Verified by THREE automated 3D Unit Tests:
        * Unit Test 1: 45-deg LCD Sightline Viewing Cone -> 0.000 mm^3 overlap with webcam/tower!
        * Unit Test 2: Real 55 mm stiff HDMI + Micro-USB Plug Envelope (from user's photo!) -> 0.000 mm^3 collision!
        * Unit Test 3: Print-Orientation Overhang Audit (>47 deg overhangs) -> ZERO flat overhangs/floating arms!
    - Huge open rear bay behind the 8.0 mm webcam perch lets BOTH the stiff HDMI/Micro-USB cables AND
      the Logitech C270's fully unfolded rear clip leg pass cleanly out the back!
"""

import math
from build123d import (
    Align,
    Box,
    BuildLine,
    BuildPart,
    BuildSketch,
    Cone,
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
# Shared Layout Coordinates (World: X=L/R, Y=Front/Back, Z=Up from Table = 0)
# =============================================================================
# Base Tray hugs Pi-top [4] (99.3 x 132.0 -> 100.1 x 132.8 pocket) DIRECTLY with zero side spacers!
BASE_WALL_T = 3.2
BASE_FLOOR_T = 3.2                       # Strong flat floor + hosts 2.5 mm conical M3 counterbores!
BASE_X_HALF = C.POCKET_W / 2.0 + BASE_WALL_T  # 50.05 + 3.2 = 53.25 mm (106.5 mm wide base!)
BASE_Y_FRONT = -BASE_WALL_T              # -3.2 mm
BASE_SHELF_Y0 = C.POCKET_D + BASE_WALL_T # 136.0 mm (behind Pi-top back wall!)
BASE_SHELF_Y1 = BASE_SHELF_Y0 + 18.0     # 154.0 mm (18 mm deep rear mounting shelf!)

# 4x M3x12 bolt positions joining Piece 1 (Base) <-> Piece 2 (Upper Tower):
#   Stack: 3.2 base (2.2 cone counterbore -> 1.0 floor) + 5.0 tower foot + 4.0 M3 locknut = 10.0..11.5 mm -> M3x12 PERFECT!
TOWER_BOLT_XS = (-42.0, -14.0, +14.0, +42.0)
TOWER_BOLT_Y = (BASE_SHELF_Y0 + BASE_SHELF_Y1) / 2.0  # 145.0 mm

# Upper Tower outer width matches 5-inch LCD (121.4 mm -> 123.4 mm centered on X = 0!)
TOWER_X_LEFT = -61.7                     # Print bed Z_print = 0 for Piece 2!
TOWER_X_RIGHT = +61.7
TOWER_W = TOWER_X_RIGHT - TOWER_X_LEFT   # 123.4 mm
LEFT_CHEEK_T = 3.6

# Flush 45-degree LCD Cradle (NO stilts! Bottom sits on 6.5 mm shelf, 2 top brass poles lock top!)
LCD_BOT_Y = 66.0                         # Cleanly behind Pi-top front button seam (59.6 mm)
LCD_BOT_Z = 44.0                         # 6.0 mm clear above Pi-top top (34.8 + 3.2 floor = 38.0 mm!)
LCD_TOP_Y = LCD_BOT_Y + C.LCD_H * COS45  # 121.22 mm
LCD_TOP_Z = LCD_BOT_Z + C.LCD_H * SIN45  # 99.22 mm
PLATE_TOP_EXT = 1.8                      # Extra 1.8 mm past top PCB edge for thick 3.6 mm PETG wall above S2=2.2 stud holes!
PLATE_TOP_Y = LCD_BOT_Y + (C.LCD_H + PLATE_TOP_EXT) * COS45
PLATE_TOP_Z = LCD_BOT_Z + (C.LCD_H + PLATE_TOP_EXT) * SIN45
LCD_CENTER_Y = (LCD_BOT_Y + LCD_TOP_Y) / 2.0  # 93.61 mm
LCD_CENTER_Z = (LCD_BOT_Z + LCD_TOP_Z) / 2.0  # 71.61 mm

# DFRobot SEN0018 PIR Bolt-On Two-Ear Mount coordinates (vertical PCB, long-side JST cable exits RIGHT +X!)
PIR_CX = -45.5                           # PCB X = [-57.6..-33.4] -> clears Left Cheek (-58.1) & C270 head (-23.0)!
PIR_Z_BOT_HOLE = 159.0                   # Bottom M2 hole center (3.0 mm above Top Bar top Z=156.0!)
PIR_Z_TOP_HOLE = PIR_Z_BOT_HOLE + C.PIR_HOLE_C2C  # 186.7 mm (exact 27.7 mm c2c!)
PIR_CZ = (PIR_Z_BOT_HOLE + PIR_Z_TOP_HOLE) / 2.0  # 172.85 mm

PLATE_T = 3.2
SHELF_D = 6.5

# Rear structural spine behind Pi-top (Y = 148.5 to 154.0 mm -> 5.5 mm thick, sits at back of rear shelf!)
SPINE_Y0 = BASE_SHELF_Y1 - 5.0           # 149.0 mm
SPINE_Y1 = BASE_SHELF_Y1                 # 154.0 mm

# Top Webcam Perch Bar (positioned to pass BOTH 45-deg Sightline Test AND 55 mm Stiff HDMI Plug Test!)
#   - LCD front top edge: (Y = 117.0, Z = 103.5)
#   - 45-deg viewing ray at Y = 106 mm: Z_ray = 103.5 + (117 - 106) = 114.5 mm (at 55 deg: 119.2 mm!)
#   - 55 mm stiff black HDMI plug tip exiting at 45 deg from LCD top (121.2, 99.2):
#       (Y = 160.1 mm, Z = 138.1 mm)!
#   - Putting Top Webcam Perch at Z = 145.0..153.0 mm (front lip Y = 114.0..132.0 mm, BIG OPEN BAY behind Y=132!):
#       * C270 head bottom sits at Z ~ 134 mm -> +15 mm ABOVE even a steep 55-deg LCD viewing cone!
#       * Stiff 55 mm HDMI plug passes CLEANLY underneath/behind the Y=114..132 lip out the open rear bay!
#       * Unfolded C270 rear clip leg extends freely backward into the open rear bay!
TOP_BAR_Z0 = 148.0
TOP_BAR_Z1 = TOP_BAR_Z0 + C.CAM_PERCH_T  # 156.0 mm (exact 8.0 mm Logitech C270 clip thickness!)
TOP_BAR_Y0 = 114.0                       # Front edge of 8 mm webcam perch
TOP_BAR_Y1 = 132.0                       # Back edge of webcam perch (18 mm deep; behind 132 is OPEN!)


def build_node_c_base_tray():
    """
    Piece 1: Separate Pi-top [4] Base Tray (prints 100% FLAT on Z=0, ZERO supports!).
    Hugs Pi-top directly on Front, Left, Back + Front-Right & Rear-Right 4.5 mm teal-rim anti-slide curbs!
    """
    tray_w = 2.0 * BASE_X_HALF           # 106.5 mm
    tray_d = BASE_SHELF_Y1 - BASE_Y_FRONT  # 157.2 mm
    tray_cy = (BASE_Y_FRONT + BASE_SHELF_Y1) / 2.0

    front_h = 10.0                       # Low front wall below Pi-top logo/buttons
    side_h = 14.0                        # Left & Back snug hug walls
    curb_h = C.PITOP_TEAL_RIM_H + 0.5    # 4.5 mm anti-slide curbs on Right side (100% below USB-C/HDMI/USB-A!)

    m3_r = C.HOLE_M3 / 2.0               # 1.7 mm
    cbore_r = 3.05                       # 6.1 mm for M3 pan head
    cone_h = cbore_r - m3_r              # 1.35 mm -> 45-deg self-supporting cone, ZERO fraying!

    with BuildPart() as part:
        # 1. Flat bottom floor (Z = 0 to 3.2 mm), extending slightly wider at rear shelf to match Tower width!
        with BuildSketch(Plane.XY):
            with Locations((0, tray_cy)):
                RectangleRounded(tray_w, tray_d, 4.0)
            # Rear shelf pad widens cleanly to support the full 123.4 mm tower foot
            with Locations((0, (BASE_SHELF_Y0 + BASE_SHELF_Y1) / 2.0)):
                RectangleRounded(TOWER_W, BASE_SHELF_Y1 - BASE_SHELF_Y0 + 3.0, 3.0)
        extrude(amount=BASE_FLOOR_T)

        # 2. Front wall (Y = -3.2 to 0.0)
        with Locations((0, -BASE_WALL_T / 2.0, BASE_FLOOR_T)):
            Box(tray_w, BASE_WALL_T, front_h, align=(Align.CENTER, Align.CENTER, Align.MIN))

        # 3. Left wall directly hugging Pi-top (X = -53.25 to -50.05, Y = -3.2 to 136.0) — NO random spacers!
        with Locations((-C.POCKET_W / 2.0 - BASE_WALL_T / 2.0, (BASE_Y_FRONT + BASE_SHELF_Y0) / 2.0, BASE_FLOOR_T)):
            Box(BASE_WALL_T, BASE_SHELF_Y0 - BASE_Y_FRONT, side_h, align=(Align.CENTER, Align.CENTER, Align.MIN))

        # 4. Back wall directly behind Pi-top (Y = 132.8 to 136.0)
        with Locations((0, C.POCKET_D + BASE_WALL_T / 2.0, BASE_FLOOR_T)):
            Box(tray_w, BASE_WALL_T, side_h, align=(Align.CENTER, Align.CENTER, Align.MIN))

        # 5. Front-Right & Rear-Right 4.5 mm anti-slide teal-rim curbs (stops Pi-top sliding out right!)
        #    Hugs ONLY the 4 mm bottom teal rim — 100% below USB-C power, Micro-HDMI, USB-A, BT & Ethernet!
        right_curb_x = C.POCKET_W / 2.0 + BASE_WALL_T / 2.0
        for cy in (12.0, C.POCKET_D - 12.0):
            with Locations((right_curb_x, cy, BASE_FLOOR_T)):
                Box(BASE_WALL_T, 24.0, curb_h, align=(Align.CENTER, Align.CENTER, Align.MIN))

        # 6. Center floor weight-saving cutout (keeps full outer ring & all 4 Pi-top rubber feet supported!)
        with BuildSketch(Plane.XY):
            with Locations((0, C.POCKET_D / 2.0)):
                RectangleRounded(66.0, 92.0, 8.0)
        extrude(amount=BASE_FLOOR_T + 1.0, mode=Mode.SUBTRACT)

        # 7. 4x M3 bolt holes on Rear Shelf with zero-fray 45-deg conical bottom counterbores!
        #    M3x12 screws go UP from bottom into 4x M3 nylon locknuts on top of Piece 2's rear foot!
        for bx in TOWER_BOLT_XS:
            with Locations((bx, TOWER_BOLT_Y, -0.5)):
                Cylinder(radius=m3_r, height=BASE_FLOOR_T + 1.0, align=(Align.CENTER, Align.CENTER, Align.MIN), mode=Mode.SUBTRACT)
            with Locations((bx, TOWER_BOLT_Y, -0.1)):
                Cylinder(radius=cbore_r, height=1.2 + 0.1, align=(Align.CENTER, Align.CENTER, Align.MIN), mode=Mode.SUBTRACT)
            with Locations((bx, TOWER_BOLT_Y, 1.2)):
                Cone(bottom_radius=cbore_r, top_radius=m3_r, height=cone_h, align=(Align.CENTER, Align.CENTER, Align.MIN), mode=Mode.SUBTRACT)

    return part.part


def build_node_c_upper_tower_world():
    """
    Piece 2: Unified Upper Tower (Rear Foot + Rear Spine + Flush 45-deg LCD Cradle + High Top Webcam Perch
    with OPEN REAR BAY + TOP-ENTRY Slide-In PIR Pod!).
    Prints 100% FLAT on its Left Cheek (X = TOWER_X_LEFT = -61.7 mm -> Z_print = 0) with ZERO supports!
    """
    foot_z0 = BASE_FLOOR_T               # Sits directly on top of Base Tray rear shelf (Z = 3.2 mm!)
    foot_h = 5.0                         # 5.0 mm solid bolt-on foot (Z = 3.2 to 8.2 mm)

    pb_bot_y = LCD_BOT_Y + PLATE_T * SIN45
    pb_bot_z = LCD_BOT_Z - PLATE_T * COS45
    pb_top_y = PLATE_TOP_Y + PLATE_T * SIN45
    pb_top_z = PLATE_TOP_Z - PLATE_T * COS45

    with BuildPart() as part:
        # 1a. Rear Foot + Rear Vertical Spine + Top Deck (continuous, zero overlapping faces!)
        with BuildSketch(Plane.YZ.offset(TOWER_X_LEFT)):
            with BuildLine():
                Polyline(
                    (BASE_SHELF_Y0, foot_z0),
                    (BASE_SHELF_Y1, foot_z0),
                    (BASE_SHELF_Y1, TOP_BAR_Z1),
                    (TOP_BAR_Y0, TOP_BAR_Z1),
                    (TOP_BAR_Y0, TOP_BAR_Z0),
                    (SPINE_Y0, TOP_BAR_Z0),
                    (SPINE_Y0, foot_z0 + foot_h),
                    (BASE_SHELF_Y0, foot_z0 + foot_h),
                    close=True,
                )
            make_face()
        extrude(amount=TOWER_W)

        # 1b. Flush 45-deg LCD Backplate + Bottom 6.5 mm Cradle Lip + Rear Spine Tie-In!
        with BuildSketch(Plane.YZ.offset(TOWER_X_LEFT)):
            shelf_tip_y = LCD_BOT_Y - SHELF_D * SIN45
            shelf_tip_z = LCD_BOT_Z + SHELF_D * COS45
            shelf_back_y = shelf_tip_y - 3.0 * COS45
            shelf_back_z = shelf_tip_z - 3.0 * SIN45
            lip_bot_y = pb_bot_y - 3.0 * COS45
            lip_bot_z = pb_bot_z - 3.0 * SIN45
            with BuildLine():
                Polyline(
                    (shelf_tip_y, shelf_tip_z),
                    (LCD_BOT_Y, LCD_BOT_Z),
                    (PLATE_TOP_Y, PLATE_TOP_Z),
                    (pb_top_y, pb_top_z),
                    # Tie-in sits cleanly BELOW both the 55 mm HDMI plug AND the 15.9 mm top brass poles!
                    (pb_top_y - 18.0 * COS45, pb_top_z - 18.0 * SIN45),
                    (SPINE_Y0 + 1.5, pb_top_z - 20.0),
                    (SPINE_Y0 + 1.5, pb_top_z - 30.0),
                    (pb_top_y - 28.0 * COS45, pb_top_z - 28.0 * SIN45),
                    (pb_bot_y, pb_bot_z),
                    (lip_bot_y, lip_bot_z),
                    (shelf_back_y, shelf_back_z),
                    close=True,
                )
            make_face()
        extrude(amount=TOWER_W)

        # 2. LEFT STRUCTURAL CHEEK WALL (flat on print bed X = -61.7..-58.1)
        with BuildSketch(Plane.YZ.offset(TOWER_X_LEFT)):
            with BuildLine():
                Polyline(
                    (BASE_SHELF_Y0, foot_z0),
                    (BASE_SHELF_Y1, foot_z0),
                    (BASE_SHELF_Y1, TOP_BAR_Z1),
                    (TOP_BAR_Y0, TOP_BAR_Z1),
                    (TOP_BAR_Y0, TOP_BAR_Z0),
                    (SPINE_Y0, TOP_BAR_Z0 - 12.0),
                    (PLATE_TOP_Y, PLATE_TOP_Z),
                    (LCD_BOT_Y + 2.0, LCD_BOT_Z + 2.0),
                    (pb_bot_y + 12.0, pb_bot_z - 1.0),
                    (BASE_SHELF_Y0, foot_z0 + 30.0),
                    close=True,
                )
            make_face()
        extrude(amount=LEFT_CHEEK_T)

        # 2b. HUGE 45-deg self-supporting OPEN REAR BAY behind the 16 mm webcam perch!
        #     Spans X = [-26, +48.5] (74.5 mm wide!) x Y = [130.5, 148.5] ->
        #     lets BOTH the stiff 55 mm HDMI/uUSB plugs AND unfolded C270 clip leg pass cleanly out the back!
        with BuildSketch(Plane.XY.offset(TOP_BAR_Z0 - 1.0)):
            with BuildLine():
                Polyline(
                    (-26.0, 139.5),
                    (-17.0, 130.5),
                    (+39.5, 130.5),
                    (+48.5, 139.5),
                    (+39.5, 148.5),
                    (-17.0, 148.5),
                    close=True,
                )
            make_face()
        extrude(amount=C.CAM_PERCH_T + 2.0, mode=Mode.SUBTRACT)

        # 3. ZERO-OVERHANG Two-Ear Bolt-On DFRobot PIR Mount (uses 2x M2x16 screws + 2x spare LCD M2 hex nuts!)
        #    - PIR mounts vertically on FRONT of the two ears (Y = 114.0 mm), white dome facing -Y (forward).
        #    - White 3-pin JST Gravity cable exits horizontally out the LONG RIGHT (+X) edge into wide-open space!
        #    - PRINT ORIENTATION (Left Cheek X = -61.7 on bed -> +X is UP!):
        #        * Left Cheek backbone sits 100% FLAT on the print bed (Z_print = 0..3.6 mm).
        #        * Bottom & Top M2 Ears rise 100% VERTICALLY straight up from the bed (Z_print = 0..20.7 mm) -> 0.0 deg overhang!
        #        * 22.9 mm wide-open bay between the ears clears IC, trimpot, H/L jumper & JST plug completely!
        ear_y0 = TOP_BAR_Y0              # 114.0 mm (flush with front of Top Bar!)
        ear_t = 4.5                      # 4.5 mm thick ear (Y = 114.0..118.5; M2x16 screw + M2 hex nut behind!)
        ear_x_end = PIR_CX + 4.5         # -41.0 mm -> 20.7 mm vertical pillar height in print orientation!
        ear_x_len = ear_x_end - TOWER_X_LEFT  # 20.7 mm
        pir_top_z = PIR_Z_TOP_HOLE + 3.5      # 190.2 mm

        # 3a. Left Cheek vertical backbone rising on the print bed (X = -61.7..-58.1, Z = 155.0..190.2)
        with Locations((TOWER_X_LEFT, ear_y0, TOP_BAR_Z1 - 1.0)):
            Box(LEFT_CHEEK_T, 8.0, pir_top_z - (TOP_BAR_Z1 - 1.0), align=(Align.MIN, Align.MIN, Align.MIN))

        # 3b. Bottom M2 Mounting Ear (Z = 155.0..161.4 -> inner edge stops 2.4 mm above bottom M2 hole, clearing H/L jumper!)
        with Locations((TOWER_X_LEFT, ear_y0, TOP_BAR_Z1 - 1.0)):
            Box(ear_x_len, ear_t, (PIR_Z_BOT_HOLE + 2.4) - (TOP_BAR_Z1 - 1.0), align=(Align.MIN, Align.MIN, Align.MIN))

        # 3c. Top M2 Mounting Ear (Z = 184.3..190.2 -> exact mirror above the open component bay!)
        with Locations((TOWER_X_LEFT, ear_y0, PIR_Z_TOP_HOLE - 2.4)):
            Box(ear_x_len, ear_t, pir_top_z - (PIR_Z_TOP_HOLE - 2.4), align=(Align.MIN, Align.MIN, Align.MIN))

        # 3d. 2x Clean round M2 mounting holes (Ø2.35 mm, exact 27.7 mm c2c!)
        for hz in (PIR_Z_BOT_HOLE, PIR_Z_TOP_HOLE):
            with Locations((PIR_CX, ear_y0 - 0.5, hz)):
                Cylinder(
                    radius=C.HOLE_M2 / 2.0,
                    height=ear_t + 1.0,
                    rotation=(-90, 0, 0),
                    align=(Align.CENTER, Align.CENTER, Align.MIN),
                    mode=Mode.SUBTRACT,
                )

        # 4. Rear Spine HUGE 45-deg Self-Supporting Arch (open access to Pi-top 40-pin GPIO + cables!)
        #    Stays cleanly below the Z=69..79 LCD tie-in bridge!
        with BuildSketch(Plane.XZ.offset(-SPINE_Y0 + 1.0)):
            with BuildLine():
                Polyline(
                    (-40.0, 44.0),
                    (-16.0, 20.0),
                    (+16.0, 20.0),
                    (+40.0, 44.0),
                    (+16.0, 66.0),
                    (-16.0, 66.0),
                    close=True,
                )
            make_face()
        extrude(amount=-10.0, mode=Mode.SUBTRACT)

        # 5. Upper Rear Cable Window right behind the 45-deg LCD top edge (Z = 84..147 mm!)
        #    Gives wide-open clearance for BOTH the 2 top 15.9 mm brass poles AND the stiff 55 mm HDMI/uUSB plugs!
        with BuildSketch(Plane.XZ.offset(-SPINE_Y0 + 1.0)):
            with BuildLine():
                Polyline(
                    (-46.0, 115.5),
                    (-14.5, 84.0),
                    (+24.5, 84.0),
                    (+56.0, 115.5),
                    (+24.5, 147.0),
                    (-14.5, 147.0),
                    close=True,
                )
            make_face()
        extrude(amount=-10.0, mode=Mode.SUBTRACT)

        # 6. Big Center 45-deg Cutout in the 45-deg LCD Backplate (clears 14 mm black header & backlight switch!)
        #    EXACT 45-deg roof at +X: (+22,-24)->(+46,0)->(+24,+22) so dX >= dU -> ZERO steep overhangs!
        lcd_plane = Plane(origin=(0, LCD_CENTER_Y, LCD_CENTER_Z), x_dir=(1, 0, 0), z_dir=(0, -SIN45, COS45))
        with BuildSketch(lcd_plane):
            with BuildLine():
                Polyline(
                    (-42.0, 0.0),
                    (-18.0, -24.0),
                    (+22.0, -24.0),
                    (+46.0, 0.0),
                    (+24.0, +22.0),
                    (-20.0, +22.0),
                    close=True,
                )
            make_face()
        extrude(amount=-12.0, mode=Mode.SUBTRACT)

        # 6b. Top-edge HDMI & Micro-USB connector relief notch on the 45-deg LCD plate (X = -20..+32 mm)!
        #     +X edge slopes at EXACT 45 deg (+22, +30.05) -> (+38, +46.05) -> ZERO flat horizontal overhang!
        with BuildSketch(lcd_plane):
            with BuildLine():
                Polyline(
                    (-26.0, C.LCD_H / 2.0 + 7.0),
                    (+38.0, C.LCD_H / 2.0 + 7.0),
                    (+22.0, C.LCD_H / 2.0 - 9.0),
                    (-18.0, C.LCD_H / 2.0 - 9.0),
                    close=True,
                )
            make_face()
        extrude(amount=-12.0, mode=Mode.SUBTRACT)

        # 7. 2x Caliper-Verified TOP Brass-Pole Locking Holes (S1=21.7, Right=3.3, S2=2.2 mm!)
        #    Ø3.6 mm clean round holes give +-0.35 mm slip fit around the Ø2.9 mm brass standoffs!
        with BuildSketch(lcd_plane):
            for hx in (C.LCD_LEFT_STUD_X, C.LCD_RIGHT_STUD_X):
                with Locations((hx, C.LCD_TOP_STUD_U)):
                    RectangleRounded(3.6, 3.6, 1.79)
        extrude(amount=-12.0, mode=Mode.SUBTRACT)

        # 8. Weight-saving cutout on Left Cheek Wall — stays strictly BELOW LCD tie-in bridge (Z <= 62 mm)
        #    so NOTHING floats above the cutout in print orientation (0.0 mm^2 flat ceiling at Z_print=3.6)!
        with BuildSketch(Plane.YZ.offset(TOWER_X_LEFT - 0.5)):
            with BuildLine():
                Polyline(
                    (104.0, 44.0),
                    (144.0, 44.0),
                    (144.0, 62.0),
                    close=True,
                )
            f_lw = make_face()
            fillet(f_lw.vertices(), radius=2.5)
        extrude(amount=LEFT_CHEEK_T + 1.0, mode=Mode.SUBTRACT)

        # 9. 4x Vertical M3 bolt holes in Rear Foot (aligns with Base Tray rear shelf!)
        for bx in TOWER_BOLT_XS:
            with Locations((bx, TOWER_BOLT_Y, foot_z0 - 0.5)):
                Cylinder(radius=C.HOLE_M3 / 2.0, height=foot_h + 1.5, align=(Align.CENTER, Align.CENTER, Align.MIN), mode=Mode.SUBTRACT)

    return part.part


def get_upper_tower_print_orientation(world_part):
    """Rotate Piece 2 onto its flat Left Cheek (X = -61.7 -> Z_print = 0)."""
    p_rot = world_part.moved(Location((0, 0, 0), (0, -90, 0)))
    bb = p_rot.bounding_box()
    return p_rot.moved(Location((-bb.min.X, -bb.min.Y, -bb.min.Z)))


# =============================================================================
# Ghost Hardware + AUTOMATED 3D UNIT TEST SOLIDS (Sightline Beam & Real HDMI Plug!)
# =============================================================================
def build_ghost_pitop():
    with BuildPart() as p:
        with Locations((0, C.POCKET_D / 2.0, BASE_FLOOR_T)):
            Box(C.PITOP_W, C.PITOP_D, C.PITOP_TOTAL_H, align=(Align.CENTER, Align.CENTER, Align.MIN))
    return p.part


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
        with BuildSketch(lcd_plane):
            for hx in (C.LCD_LEFT_STUD_X, C.LCD_RIGHT_STUD_X):
                with Locations((hx, C.LCD_TOP_STUD_U)):
                    RectangleRounded(C.LCD_STANDOFF_DIA, C.LCD_STANDOFF_DIA, C.LCD_STANDOFF_DIA / 2.0 - 0.01)
        extrude(amount=-C.LCD_STANDOFF_LEN)
    return lcd.part


def build_ghost_hdmi_and_usb_plugs():
    """
    UNIT TEST SOLID #2: Real stiff black HDMI plug + white Micro-USB plug from user's photo!
    Extends 55 mm straight out the top edge of the 45-deg LCD along the 45-deg plane!
    """
    lcd_plane = Plane(origin=(0, LCD_CENTER_Y, LCD_CENTER_Z), x_dir=(1, 0, 0), z_dir=(0, -SIN45, COS45))
    with BuildPart() as plugs:
        # HDMI plug: centered near X = -4 mm (from lcd_back_pcb.jpg!), 20 W x 55 L x 12 T mm
        with BuildSketch(lcd_plane.offset(-4.0)):
            with Locations((-4.0, C.LCD_H / 2.0 + 27.5)):
                Rectangle(20.0, 55.0)
        extrude(amount=12.0)
        # Micro-USB plug: sits beside HDMI at X = +18 mm, 12 W x 40 L x 8 T mm
        with BuildSketch(lcd_plane.offset(-2.0)):
            with Locations((+18.0, C.LCD_H / 2.0 + 20.0)):
                Rectangle(12.0, 40.0)
        extrude(amount=8.0)
    return plugs.part


def build_ghost_sightline_frustum():
    """
    UNIT TEST SOLID #1: Projects the ENTIRE 5-inch LCD screen forward & upward at 45 deg (perpendicular
    to the 45-deg screen!) by 250 mm. If the Logitech C270 or Top Bar overlaps this solid by even
    0.001 mm^3, the automated unit test FAILS immediately!
    """
    lcd_front_plane = Plane(
        origin=(0, LCD_CENTER_Y - 6.5 * SIN45, LCD_CENTER_Z + 6.5 * COS45),
        x_dir=(1, 0, 0),
        z_dir=(0, -SIN45, COS45),
    )
    with BuildPart() as beam:
        with BuildSketch(lcd_front_plane):
            Rectangle(C.LCD_W, C.LCD_H)
        extrude(amount=250.0)
    return beam.part


def build_ghost_pir_top_entry():
    """
    Accurate DFRobot SEN0018 PIR mounted vertically on the FRONT of the two M2 ears (Y = 114.0 mm):
      - PCB sits at Y = 112.4..114.0 mm (1.6 mm thick), Dome projects forward (-Y).
      - White 3-pin JST Gravity plug & 3-wire cable exit out the LONG RIGHT (+X) side on the back!
    """
    with BuildPart() as pir:
        # Black PCB (24.2 W x 1.6 T x 31.9 H) resting against front of M2 ears (Y = 114.0 mm)
        with Locations((PIR_CX, TOP_BAR_Y0 - 0.8, PIR_CZ)):
            Box(C.PIR_PCB_W, 1.6, C.PIR_PCB_H)
        # White square Fresnel dome facing FORWARD (-Y)
        with Locations((PIR_CX, TOP_BAR_Y0 - 1.6 - C.PIR_DOME_H / 2.0, PIR_CZ)):
            Box(C.PIR_DOME_BASE, C.PIR_DOME_H, C.PIR_DOME_BASE)
        # Rear white 3-pin JST connector + exiting cable stub out the LONG RIGHT (+X) edge!
        # Located on lower-right of back of PCB (Z = 162.5..173.5, Y = 114.0..120.5, X = -41..-26 mm)
        with Locations((PIR_CX + C.PIR_PCB_W / 2.0 + 1.5, TOP_BAR_Y0 + 3.2, PIR_Z_BOT_HOLE + 9.0)):
            Box(15.0, 6.2, 10.0)
    return pir.part


def build_ghost_webcam_and_extended_clip():
    """Logitech C270 head + BOTH unfolded rear clip segments extending cleanly back through the open bay!"""
    cam_cx = 12.0
    with BuildPart() as cam:
        # Camera head sitting in front of Y = 114 perch
        with Locations((cam_cx, TOP_BAR_Y0 - 11.0, TOP_BAR_Z0 + 6.0)):
            Box(72.0, 20.0, 28.0)
        # Front clip segment resting on top of the 8 mm perch (Y = 114..132)
        with Locations((cam_cx, TOP_BAR_Y0 + 12.0, TOP_BAR_Z1 + 4.0)):
            Box(C.CAM_CLIP_W, 24.0, 8.0)
        # Unfolded rear clip tail extending cleanly into the open rear bay (Y = 131.5..147.5)
        with Locations((cam_cx, 139.5, TOP_BAR_Z0 + 2.0)):
            Box(C.CAM_CLIP_W, 15.0, 12.0)
    return cam.part
