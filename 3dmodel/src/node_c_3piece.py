"""
Node C Clean 3-PIECE Zero-Support Modular PETG Stand:
  Piece 1 (`node_c_1_base_tray`):
    - Separate Pi-top [4] dock printing 100% FLAT on Z=0!
    - Hugs the exact 99.3 x 132.0 mm Pi-top [4] on Front (low 7.5 mm wall for easy drop-in!),
      Left, and Back + two crisp 4.5 mm right-side teal-rim anti-slide curbs (all right ports 100% open!).
    - Rear shelf (Y = 136..156 mm) bolts to Piece 2 with 4x M3x12 screws (45-deg zero-fray cones) + 4x M3 locknuts.

  Piece 2 (`node_c_2_lcd_tower`):
    - Unified Rear Foot + Rear Structural Spine + Raised Flush 45-deg LCD Cradle + Top M3 Bolt Flange!
    - LCD raised to Z = 60 mm (+17.6 mm clear headroom above Pi-top!) so you can lift/plop the Pi-top [4]
      straight in & out WITHOUT unbolting the tower!
    - Caliper-verified 2 top brass-pole locking holes (S1=21.7, Right=3.3, S2=2.2 mm) + 45-deg cable windows.
    - Prints 100% FLAT on its Left Cheek (X = -61.7 -> Z_print = 0) with ZERO supports and ZERO bad overhangs!

  Piece 3 (`node_c_3_top_deck`):
    - Separate Top Sensor Deck printing 100% UPRIGHT (Z_print = Z_world -> ZERO overhangs!)
      bolting cleanly onto Piece 2's top flange with 4x M3x12 screws + 4x M3 locknuts!
    - Features:
        * Logitech C270 8.0 mm Webcam Perch WITH crisp 4.5 mm tall left & right side guiding rails!
        * Huge open rear bay (Y = 127..146 mm) for BOTH the unfolded C270 rear clip tail AND stiff HDMI cables!
        * Screwless TOP-ENTRY Slide-In Horizontal DFRobot PIR Pod (twin vertical C-channels, ZERO M2 nuts!)
          with open bottom cable pass-through slot so the LONG-SIDE 3-pin JST cable drops cleanly straight down!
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
BASE_WALL_T = 3.2
BASE_FLOOR_T = 3.2
BASE_X_HALF = C.POCKET_W / 2.0 + BASE_WALL_T   # 53.25 mm (106.5 mm wide base)
BASE_Y_FRONT = -BASE_WALL_T                    # -3.2 mm
BASE_SHELF_Y0 = C.POCKET_D + BASE_WALL_T       # 136.0 mm (behind Pi-top back wall)
BASE_SHELF_Y1 = BASE_SHELF_Y0 + 20.0           # 156.0 mm (20 mm deep rear mounting shelf)

# Rear vertical structural spine (Y = 151.0..156.0 mm -> 5.0 mm thick)
SPINE_Y0 = BASE_SHELF_Y1 - 5.0                 # 151.0 mm
SPINE_Y1 = BASE_SHELF_Y1                       # 156.0 mm

# 4x M3x12 bolts: Piece 1 (Base) <-> Piece 2 (LCD Tower)
# Centered cleanly in the 15.0 mm open shelf between Pi-top back wall (136) and Rear Spine (151)!
BOT_BOLT_XS = (-42.0, -14.0, +14.0, +42.0)
BOT_BOLT_Y = (BASE_SHELF_Y0 + SPINE_Y0) / 2.0  # 143.5 mm (7.5 mm clear on BOTH front & back!)

# Tower & Top Deck outer width (matches 121.4 mm 5-inch LCD cleanly!)
TOWER_X_LEFT = -61.7
TOWER_X_RIGHT = +61.7
TOWER_W = TOWER_X_RIGHT - TOWER_X_LEFT         # 123.4 mm
LEFT_CHEEK_T = 3.6

# Raised Flush 45-degree LCD Cradle:
#   Pi-top top = 3.2 floor + 34.8 Pi-top = 38.0 mm; front wall = 7.5 mm (top at Z=10.7).
#   Raising LCD_BOT_Z to 60.0 mm puts cradle lowest point at Z = 55.6 mm -> +17.6 mm clear headroom!
#   You can lift the Pi-top +10 mm straight up over the 7.5 mm front wall & 4.5 mm right curbs and slide it out!
LCD_BOT_Y = 66.0                               # Behind Pi-top front button seam (59.6 mm)
LCD_BOT_Z = 60.0                               # +17.6 mm vertical lift-out headroom above Pi-top!
LCD_TOP_Y = LCD_BOT_Y + C.LCD_H * COS45        # 121.22 mm
LCD_TOP_Z = LCD_BOT_Z + C.LCD_H * SIN45        # 115.22 mm
PLATE_TOP_EXT = 1.8                            # Thick 3.6 mm PETG wall above S2=2.2 stud holes
PLATE_TOP_Y = LCD_BOT_Y + (C.LCD_H + PLATE_TOP_EXT) * COS45
PLATE_TOP_Z = LCD_BOT_Z + (C.LCD_H + PLATE_TOP_EXT) * SIN45
LCD_CENTER_Y = (LCD_BOT_Y + LCD_TOP_Y) / 2.0   # 93.61 mm
LCD_CENTER_Z = (LCD_BOT_Z + LCD_TOP_Z) / 2.0   # 87.61 mm

PLATE_T = 3.2
SHELF_D = 11.5                                 # 11.5 mm deep J-channel pocket (supports 11 mm w/ rear bottom M2 studs + caps!)
SHELF_LIP_H = 3.5                              # 3.5 mm front anti-lift catch lip (stops bottom pivoting when HDMI pulls!)
SHELF_LIP_T = 2.4                              # 2.4 mm strong front hook wall

# Joint between Piece 2 (LCD Tower) <-> Piece 3 (Top Sensor Deck):
#   Rear Spine sits at Y = 151.0..156.0 mm.
#   Top Rear Flange projects 11.0 mm BACKWARD behind the spine (Y = 156.0..167.0 mm, Z = 165.0..169.5 mm)
#   so ALL 4 M3 nylon locknuts underneath at Y = 161.5 mm sit in 100% WIDE-OPEN AIR (5.5 mm clear of spine & rear edge!)
TOP_FLANGE_Y0 = SPINE_Y0                       # 151.0 mm (flush with spine front)
TOP_FLANGE_Y1 = SPINE_Y1 + 11.0                # 167.0 mm (11.0 mm open rear bolt shelf behind spine!)
TOP_FLANGE_Z0 = 173.0
TOP_FLANGE_Z1 = 177.5                          # 4.5 mm thick flange (+8 mm lifts C270 tail cleanly ABOVE 55 mm HDMI!)
TOP_BOLT_XS = (-50.0, -30.0, +30.0, +50.0)     # 4x M3x12 screws + 4x M3 locknuts!
TOP_BOLT_Y = SPINE_Y1 + 5.5                    # 161.5 mm (5.5 mm clear behind spine wall -> Ø11 mm open nut zone!)

# Piece 3 (Top Sensor Deck) coordinates:
DECK_Z0 = TOP_FLANGE_Z1                        # 169.5 mm (flat print bed Z_print = 0 for Piece 3!)
DECK_Z1 = DECK_Z0 + C.CAM_PERCH_T              # 177.5 mm (8.0 mm thick!)
DECK_Y_FRONT = 110.0                           # Front edge of webcam perch & PIR pod
PERCH_Y_BACK = 127.0                           # 17.0 mm perch depth -> leaves HUGE 24 mm open bay (Y=127..151)!

# Webcam (Logitech C270) DEAD-CENTER at X = 0.0 mm with 4.5 mm tall symmetric guiding rails!
CAM_CX = 0.0                                   # Clip spans X = -18.15..+18.15; Head spans -36..+36 mm (100% symmetric!)
CAM_RAIL_GAP = C.CAM_CLIP_W + 1.0              # 37.3 mm inner channel (+0.5 mm/side slip fit)
CAM_RAIL_W = 3.0
CAM_RAIL_H = 4.5                               # Crisp 4.5 mm vertical side guiding rails (0 deg overhang!)

# Horizontal Top-Entry Slide-In DFRobot PIR Pod DEAD-CENTER at X = 0.0 mm on the REAR of Piece 3!
#   Raised +16.0 mm on twin vertical left/right pillars so the white dome looks cleanly OVER the centered C270 webcam!
#   PIR sits horizontally (31.9 W x 24.2 H) with the LONG 31.9 mm cable edge facing DOWN into the 23 x 16 mm
#   wide-open tunnel between the two pillars (ZERO bridges, ZERO M2 nuts, LITERALLY 0.0 mm^2 overhangs!).
PIR_SLOT_W = C.PIR_PCB_H + 0.6                 # 32.5 mm (31.9 mm PCB + 0.6 mm smooth slide clearance)
PIR_WALL_X = 2.9                               # Left & right outer walls
PIR_POD_W = PIR_SLOT_W + 2.0 * PIR_WALL_X      # 38.3 mm (X = -19.15..+19.15 -> +10.85 mm clear of ±30 mm M3 bolts!)
PIR_CX = 0.0                                   # 100% symmetric center!
PIR_Y0 = SPINE_Y0                              # 151.0 mm (sits cleanly on rear bridge behind the 24 mm open bay!)
PIR_SLOT_D = 3.4                               # 2.8 mm (PCB + rear SMD capacitors!) + 0.6 mm smooth slip clearance!
PIR_POD_D = 2.2 + PIR_SLOT_D + 3.0             # 8.6 mm (2.2 front lip + 3.4 PCB/cap slot + 3.0 rear rib -> Y=151..159.6)
PIR_RISER_H = 16.0                             # Lifts PIR PCB bottom to Z = 193.5 mm (+4 mm ABOVE top of C270 head!)
PIR_POD_H = C.PIR_PCB_W + 1.3                  # 25.5 mm tall C-channel (Z = 193.5..219.0 mm, OPEN TOP!)


def build_node_c_base_tray():
    """
    Piece 1: Separate Pi-top [4] Base Tray (prints 100% FLAT on Z=0, ZERO supports, 0.0 mm^2 overhangs!).
    Seamless 4.0 mm rounded outer corners run continuously from floor to wall top!
    Low 7.5 mm front wall + 4.5 mm right anti-slide curbs allow effortless one-handed Pi-top plop-in/lift-out!
    """
    tray_w = 2.0 * BASE_X_HALF                 # 107.7 mm
    tray_d = BASE_SHELF_Y1 - BASE_Y_FRONT      # 160.4 mm
    tray_cy = (BASE_Y_FRONT + BASE_SHELF_Y1) / 2.0
    pocket_outer_d = BASE_SHELF_Y0 - BASE_Y_FRONT  # -3.2..137.2 mm
    pocket_outer_cy = (BASE_Y_FRONT + BASE_SHELF_Y0) / 2.0

    front_h = 7.5                              # Low front lip -> easy lift-out under raised LCD cradle!
    side_h = 13.0                              # Snug Left & Back walls
    curb_h = C.PITOP_TEAL_RIM_H + 0.5          # 4.5 mm right-side teal-rim curbs (all right ports 100% open!)

    m3_r = C.HOLE_M3 / 2.0
    cbore_r = 3.05
    cone_h = cbore_r - m3_r                    # 1.35 mm -> 45-deg self-supporting cone, ZERO fraying!

    with BuildPart() as part:
        # 1. Flat bottom floor (Z = 0..3.2 mm) + widened rear shelf pad for 123.4 mm tower foot
        with BuildSketch(Plane.XY):
            with Locations((0, tray_cy)):
                RectangleRounded(tray_w, tray_d, 4.0)
            with Locations((0, (BASE_SHELF_Y0 + BASE_SHELF_Y1) / 2.0)):
                RectangleRounded(TOWER_W, BASE_SHELF_Y1 - BASE_SHELF_Y0 + 3.0, 3.0)
        extrude(amount=BASE_FLOOR_T)

        # 2. Seamless Continuous Perimeter Wall Ring (exact same 4.0 mm rounded corners from Z = 3.2..16.2 mm!)
        with BuildSketch(Plane.XY.offset(BASE_FLOOR_T)):
            with Locations((0, pocket_outer_cy)):
                RectangleRounded(tray_w, pocket_outer_d, 4.0)
            with Locations((0, C.POCKET_D / 2.0)):
                Rectangle(C.POCKET_W, C.POCKET_D, mode=Mode.SUBTRACT)
        extrude(amount=side_h)

        # 2a. Trim Front Wall down to low 7.5 mm height (leaves full 13 mm Left wall, steps cleanly at front-left!)
        with Locations((2.0, BASE_Y_FRONT - 1.0, BASE_FLOOR_T + front_h)):
            Box(tray_w + 4.0, BASE_WALL_T + 3.0, side_h - front_h + 1.0, align=(Align.CENTER, Align.MIN, Align.MIN), mode=Mode.SUBTRACT)

        # 2b. Trim Right Wall down to 4.5 mm teal-rim anti-slide curbs on front & rear, and 100% OPEN in middle for ports!
        right_cut_x = C.POCKET_W / 2.0 - 0.5
        # Trim entire right side above 4.5 mm curb height (Z = BASE_FLOOR_T + curb_h .. top)
        with Locations((right_cut_x, BASE_Y_FRONT - 1.0, BASE_FLOOR_T + curb_h)):
            Box(BASE_WALL_T + 3.0, BASE_SHELF_Y0 - BASE_Y_FRONT + 2.0, side_h - curb_h + 1.0,
                align=(Align.MIN, Align.MIN, Align.MIN), mode=Mode.SUBTRACT)
        # Open the middle right port bay all the way down to the floor (Y = 24.0 .. POCKET_D - 24.0)
        with Locations((right_cut_x, 24.0, BASE_FLOOR_T)):
            Box(BASE_WALL_T + 3.0, C.POCKET_D - 48.0, curb_h + 1.0,
                align=(Align.MIN, Align.MIN, Align.MIN), mode=Mode.SUBTRACT)

        # 3. Center floor weight-saving cutout (all 4 Pi-top rubber feet stay supported on outer ring!)
        with BuildSketch(Plane.XY):
            with Locations((0, C.POCKET_D / 2.0)):
                RectangleRounded(66.0, 92.0, 8.0)
        extrude(amount=BASE_FLOOR_T + 1.0, mode=Mode.SUBTRACT)

        # 4. 4x M3 bolt holes on Rear Shelf with zero-fray 45-deg conical bottom counterbores!
        for bx in BOT_BOLT_XS:
            with Locations((bx, BOT_BOLT_Y, -0.5)):
                Cylinder(radius=m3_r, height=BASE_FLOOR_T + 1.0, align=(Align.CENTER, Align.CENTER, Align.MIN), mode=Mode.SUBTRACT)
            with Locations((bx, BOT_BOLT_Y, -0.1)):
                Cylinder(radius=cbore_r, height=1.2 + 0.1, align=(Align.CENTER, Align.CENTER, Align.MIN), mode=Mode.SUBTRACT)
            with Locations((bx, BOT_BOLT_Y, 1.2)):
                Cone(bottom_radius=cbore_r, top_radius=m3_r, height=cone_h, align=(Align.CENTER, Align.CENTER, Align.MIN), mode=Mode.SUBTRACT)

    return part.part


def build_node_c_lcd_tower_world():
    """
    Piece 2: Raised 45-deg LCD Back Tower (Rear Foot + Rear Spine + Raised LCD Cradle + Top M3 Flange).
    Prints 100% FLAT on its Left Cheek (X = -61.7 mm -> Z_print = 0) with ZERO supports and ZERO bad overhangs!
    """
    foot_z0 = BASE_FLOOR_T                     # Z = 3.2 mm
    foot_h = 5.0                               # Z = 3.2..8.2 mm

    pb_bot_y = LCD_BOT_Y + PLATE_T * SIN45
    pb_bot_z = LCD_BOT_Z - PLATE_T * COS45
    pb_top_y = PLATE_TOP_Y + PLATE_T * SIN45
    pb_top_z = PLATE_TOP_Z - PLATE_T * COS45

    with BuildPart() as part:
        # 1a. Rear Foot + Rear Vertical Spine + Open-Underside Top Rear Flange (Y = 156..167 mm for Piece 3!)
        #     Rounded outer corners + internal spine-to-foot/flange fillets reduce PETG bed-corner warp & stress!
        with BuildSketch(Plane.YZ.offset(TOWER_X_LEFT)):
            with BuildLine():
                Polyline(
                    (BASE_SHELF_Y0, foot_z0),
                    (BASE_SHELF_Y1, foot_z0),
                    (BASE_SHELF_Y1, TOP_FLANGE_Z0),
                    (TOP_FLANGE_Y1, TOP_FLANGE_Z0),
                    (TOP_FLANGE_Y1, TOP_FLANGE_Z1),
                    (SPINE_Y0, TOP_FLANGE_Z1),
                    (SPINE_Y0, foot_z0 + foot_h),
                    (BASE_SHELF_Y0, foot_z0 + foot_h),
                    close=True,
                )
            f_spine = make_face()
            # Fillet outer corners & internal spine junctions (keep 2.0 mm so all M3 locknuts stay 100% clear!)
            fillet(f_spine.vertices(), radius=1.8)
        extrude(amount=TOWER_W)

        # 1b. Raised Flush 45-deg LCD Backplate + Bottom 7.5 mm J-Channel Anti-Lift Catch Lip + Rear Spine Tie-In!
        #     The 3.5 mm front catch lip traps the bottom edge of the LCD so pulling back on stiff HDMI cables
        #     CANNOT pivot or lift the screen out of the bottom shelf (extruded along X -> 0.0 mm^2 overhang!).
        with BuildSketch(Plane.YZ.offset(TOWER_X_LEFT)):
            # Inner bottom shelf corner -> front inner corner -> inner top of 3.5 mm front catch lip
            in_front_y = LCD_BOT_Y - SHELF_D * SIN45
            in_front_z = LCD_BOT_Z + SHELF_D * COS45
            lip_in_top_y = in_front_y + SHELF_LIP_H * COS45
            lip_in_top_z = in_front_z + SHELF_LIP_H * SIN45
            # Outer front face of 2.4 mm thick catch lip -> outer bottom corner of shelf -> outer back of plate
            lip_out_top_y = lip_in_top_y - SHELF_LIP_T * SIN45
            lip_out_top_z = lip_in_top_z + SHELF_LIP_T * COS45
            shelf_out_front_y = (in_front_y - SHELF_LIP_T * SIN45) - 3.0 * COS45
            shelf_out_front_z = (in_front_z + SHELF_LIP_T * COS45) - 3.0 * SIN45
            lip_bot_y = pb_bot_y - 3.0 * COS45
            lip_bot_z = pb_bot_z - 3.0 * SIN45
            with BuildLine():
                Polyline(
                    (lip_out_top_y, lip_out_top_z),
                    (lip_in_top_y, lip_in_top_z),
                    (in_front_y, in_front_z),
                    (LCD_BOT_Y, LCD_BOT_Z),
                    (PLATE_TOP_Y, PLATE_TOP_Z),
                    (pb_top_y, pb_top_z),
                    # Tie-in bridge sits cleanly below both 55 mm HDMI plugs AND 15.9 mm top brass poles!
                    (pb_top_y - 18.0 * COS45, pb_top_z - 18.0 * SIN45),
                    (SPINE_Y0 + 1.5, pb_top_z - 20.0),
                    (SPINE_Y0 + 1.5, pb_top_z - 30.0),
                    (pb_top_y - 28.0 * COS45, pb_top_z - 28.0 * SIN45),
                    (pb_bot_y, pb_bot_z),
                    (lip_bot_y, lip_bot_z),
                    (shelf_out_front_y, shelf_out_front_z),
                    close=True,
                )
            make_face()
        extrude(amount=TOWER_W)

        # 2. LEFT STRUCTURAL CHEEK WALL (flat on print bed X = -61.7..-58.1, solid & clean with rounded corners!)
        #    Stays cleanly behind Y = 136 mm below Z = 55 mm so Pi-top slides freely left/right & lifts straight out!
        with BuildSketch(Plane.YZ.offset(TOWER_X_LEFT)):
            with BuildLine():
                Polyline(
                    (BASE_SHELF_Y0, foot_z0),
                    (BASE_SHELF_Y1, foot_z0),
                    (BASE_SHELF_Y1, TOP_FLANGE_Z1),
                    (SPINE_Y0, TOP_FLANGE_Z1),
                    (SPINE_Y0, TOP_FLANGE_Z0 - 8.0),
                    (PLATE_TOP_Y, PLATE_TOP_Z),
                    (LCD_BOT_Y + 2.0, LCD_BOT_Z + 2.0),
                    (pb_bot_y + 12.0, pb_bot_z - 1.0),
                    (BASE_SHELF_Y0, pb_bot_z - 4.0),
                    close=True,
                )
            f_cheek = make_face()
            fillet(f_cheek.vertices(), radius=1.8)
        extrude(amount=LEFT_CHEEK_T)

        # 3. Lower Rear Spine 45-deg Self-Supporting Arch (100% left-right symmetric around X = 0!)
        with BuildSketch(Plane.XZ.offset(-SPINE_Y0 + 1.0)):
            with BuildLine():
                Polyline(
                    (-42.0, 50.0),
                    (-14.0, 22.0),
                    (+14.0, 22.0),
                    (+42.0, 50.0),
                    (+14.0, 78.0),
                    (-14.0, 78.0),
                    close=True,
                )
            make_face()
        extrude(amount=-10.0, mode=Mode.SUBTRACT)

        # 4. Upper Rear Cable Window (100% left-right symmetric around X = 0, exact 45-deg peaks, Z = 100..171 mm!)
        with BuildSketch(Plane.XZ.offset(-SPINE_Y0 + 1.0)):
            with BuildLine():
                Polyline(
                    (-56.0, 135.5),
                    (-20.5, 100.0),
                    (+20.5, 100.0),
                    (+56.0, 135.5),
                    (+20.5, 171.0),
                    (-20.5, 171.0),
                    close=True,
                )
            make_face()
        extrude(amount=-10.0, mode=Mode.SUBTRACT)

        # 5. Center 45-deg Cutout in 45-deg LCD Backplate (100% left-right symmetric, exact 45-deg roof at +X!)
        lcd_plane = Plane(origin=(0, LCD_CENTER_Y, LCD_CENTER_Z), x_dir=(1, 0, 0), z_dir=(0, -SIN45, COS45))
        with BuildSketch(lcd_plane):
            with BuildLine():
                Polyline(
                    (-44.0, 0.0),
                    (-20.0, -24.0),
                    (+20.0, -24.0),
                    (+44.0, 0.0),
                    (+22.0, +22.0),
                    (-22.0, +22.0),
                    close=True,
                )
            make_face()
        extrude(amount=-12.0, mode=Mode.SUBTRACT)

        # 5b. Top-edge HDMI, Micro-USB & 220-Inductor relief notch (13.0 mm deep -> clears 10.3 mm HDMI shell +2.7 mm!)
        #     +X edge slopes at EXACT 45 deg (+22, +26.05) -> (+42, +46.05) -> zero flat overhang!
        with BuildSketch(lcd_plane):
            with BuildLine():
                Polyline(
                    (-30.0, C.LCD_H / 2.0 + 7.0),
                    (+42.0, C.LCD_H / 2.0 + 7.0),
                    (+22.0, C.LCD_H / 2.0 - 13.0),
                    (-24.0, C.LCD_H / 2.0 - 13.0),
                    close=True,
                )
            make_face()
        extrude(amount=-12.0, mode=Mode.SUBTRACT)

        # 5c. Backlight ON/OFF Switch Open-Right Cutout (caliper-verified: 3.3 mm from right edge, 10.4 mm from
        #     bottom, 3.4 W x 8.3 H x 6.3 D mm -> X = +54.0..+57.4, u = -28.65..-20.35 in front view!).
        #     Opens all the way to +X = +61.7 (TOP of print in print orientation -> 0.0 mm^2 overhang!)
        #     AND lets you easily flip the Backlight switch with a finger from the right side!
        with BuildSketch(lcd_plane):
            with BuildLine():
                Polyline(
                    (+50.5, -31.5),
                    (+64.0, -31.5),
                    (+64.0, -17.5),
                    (+50.5, -17.5),
                    close=True,
                )
            make_face()
        extrude(amount=-12.0, mode=Mode.SUBTRACT)

        # 6. 2x Caliper-Verified TOP Brass-Pole Locking Holes (S1=21.7, Right=3.3, S2=2.2 mm!)
        with BuildSketch(lcd_plane):
            for hx in (C.LCD_LEFT_STUD_X, C.LCD_RIGHT_STUD_X):
                with Locations((hx, C.LCD_TOP_STUD_U)):
                    RectangleRounded(3.6, 3.6, 1.79)
        extrude(amount=-12.0, mode=Mode.SUBTRACT)

        # 7. 4x Bottom M3 bolt holes in Rear Foot (Piece 1 <-> Piece 2)
        for bx in BOT_BOLT_XS:
            with Locations((bx, BOT_BOLT_Y, foot_z0 - 0.5)):
                Cylinder(radius=C.HOLE_M3 / 2.0, height=foot_h + 1.5, align=(Align.CENTER, Align.CENTER, Align.MIN), mode=Mode.SUBTRACT)

        # 9. 4x Top M3 bolt holes in Top Flange (Piece 2 <-> Piece 3)
        for bx in TOP_BOLT_XS:
            with Locations((bx, TOP_BOLT_Y, TOP_FLANGE_Z0 - 0.5)):
                Cylinder(
                    radius=C.HOLE_M3 / 2.0,
                    height=(TOP_FLANGE_Z1 - TOP_FLANGE_Z0) + 1.5,
                    align=(Align.CENTER, Align.CENTER, Align.MIN),
                    mode=Mode.SUBTRACT,
                )

    return part.part


def build_node_c_top_deck_world():
    """
    Piece 3: Upright-Printed Top Sensor Deck (Webcam Perch + Side Guiding Rails + Open Rear Bay +
    Screwless TOP-ENTRY Slide-In Horizontal PIR Pod with Bottom Long-Side Cable Pass-Through Slot!).
    Prints 100% UPRIGHT (Z_print = Z_world - DECK_Z0) -> LITERALLY 0.0 mm^2 OVERHANGS!
    Bolts cleanly onto Piece 2's top flange with 4x M3x12 screws (recessed top counterbores) + 4x M3 locknuts!
    """
    deck_d = TOP_FLANGE_Y1 - DECK_Y_FRONT      # 156.0 - 110.0 = 46.0 mm
    deck_cy = (DECK_Y_FRONT + TOP_FLANGE_Y1) / 2.0
    m3_r = C.HOLE_M3 / 2.0
    cbore_r = 3.1                              # 6.2 mm recessed pan-head pocket opening UPWARD (0 deg overhang!)
    cbore_depth = 4.5                          # Leaves 3.5 mm floor + 4.5 mm flange = 8.0 mm -> M3x12 + M3 locknut!

    with BuildPart() as part:
        # 1. Main 8.0 mm thick Top Deck slab (exact Logitech C270 clip thickness E2 = 8.0 mm!)
        #    All 4 outer corners cleanly rounded 3.0 mm (100% symmetric + anti-warp + 0.0 mm^2 overhangs!)
        with BuildSketch(Plane.XY.offset(DECK_Z0)):
            with Locations((0, deck_cy)):
                RectangleRounded(TOWER_W, deck_d, 3.0)
        extrude(amount=C.CAM_PERCH_T)

        # 2. HUGE 100% SYMMETRIC Open Rear Bay behind the 17 mm Webcam Perch (X = -34..+34, Y = 127..151 mm -> 68 x 24 mm!)
        #    Centered Logitech C270 rear clip tail & stiff HDMI cables pass straight through with ZERO corner clipping!
        with BuildSketch(Plane.XY.offset(DECK_Z0 - 0.5)):
            with Locations((0.0, (PERCH_Y_BACK + SPINE_Y0) / 2.0)):
                RectangleRounded(68.0, SPINE_Y0 - PERCH_Y_BACK, 3.0)
        extrude(amount=C.CAM_PERCH_T + 1.0, mode=Mode.SUBTRACT)

        # 3. Centered Logitech C270 Left & Right Side Guiding Rails (4.5 mm tall vertical fences -> 0 deg overhang!)
        rail_half_span = CAM_RAIL_GAP / 2.0 + CAM_RAIL_W / 2.0  # 18.65 + 1.5 = 20.15 mm
        for side in (-1.0, +1.0):
            rx = CAM_CX + side * rail_half_span
            with Locations((rx, (DECK_Y_FRONT + PERCH_Y_BACK) / 2.0, DECK_Z1 - 0.5)):
                Box(CAM_RAIL_W, PERCH_Y_BACK - DECK_Y_FRONT, CAM_RAIL_H + 0.5, align=(Align.CENTER, Align.CENTER, Align.MIN))

        # 4. Raised Centered Screwless TOP-ENTRY Horizontal DFRobot PIR Pod (Y = 151..159 mm, X = -19.15..+19.15 mm!)
        #    Twin vertical left & right C-channel pillars rise straight up from DECK_Z1 (0.0 mm^2 overhang!):
        #      - Bottom 16.0 mm: solid left & right riser pillars (X = ±11.5..±19.15) with a 23.0 mm WIDE-OPEN
        #        center tunnel between them so the bottom long-side 3-pin JST cable exits cleanly straight down & back!
        #      - Upper 25.5 mm (Z = 193.5..219.0): twin vertical C-channels holding the 31.9 mm horizontal PIR PCB
        #        on both short edges (2.2 front lip + 2.3 PCB slot + 3.5 rear rib) -> dome looks cleanly OVER webcam!
        pillar_w = PIR_POD_W / 2.0 - 11.5      # 19.15 - 11.5 = 7.65 mm wide twin riser pillars (rock-solid!)
        total_pod_h = PIR_RISER_H + PIR_POD_H  # 16.0 + 25.5 = 41.5 mm above DECK_Z1
        for side in (-1.0, +1.0):
            px = PIR_CX + side * (11.5 + pillar_w / 2.0)  # ±15.325 mm
            with Locations((px, PIR_Y0 + PIR_POD_D / 2.0, DECK_Z1 - 1.0)):
                Box(pillar_w, PIR_POD_D, total_pod_h + 1.0, align=(Align.CENTER, Align.CENTER, Align.MIN))

        # 4b. Top-entry vertical PCB + SMD-cap slide-in slot in upper 25.5 mm (32.5 W x 3.4 D -> clears 2.8 mm cap stack!)
        #     Leaves 4.75 mm solid left/right bottom corner seats on top of the 16 mm pillars!
        with Locations((PIR_CX, PIR_Y0 + 2.2 + PIR_SLOT_D / 2.0, DECK_Z1 + PIR_RISER_H)):
            Box(PIR_SLOT_W, PIR_SLOT_D, PIR_POD_H + 2.0, align=(Align.CENTER, Align.CENTER, Align.MIN), mode=Mode.SUBTRACT)

        # 4c. Front open-top dome clearance notch (24.6 mm wide -> clears 23.2 mm square dome cleanly!)
        with Locations((PIR_CX, PIR_Y0 + 1.1, DECK_Z1 + PIR_RISER_H)):
            Box(C.PIR_DOME_BASE + 1.4, 3.2, PIR_POD_H + 2.0, align=(Align.CENTER, Align.CENTER, Align.MIN), mode=Mode.SUBTRACT)

        # 4d. Rear wide-open component clearance (28.0 mm wide -> leaves 5.15 mm rear C-channel lips on left & right!)
        with Locations((PIR_CX, PIR_Y0 + PIR_POD_D - 1.5, DECK_Z1 + PIR_RISER_H)):
            Box(28.0, 4.0, PIR_POD_H + 2.0, align=(Align.CENTER, Align.CENTER, Align.MIN), mode=Mode.SUBTRACT)

        # 5. 4x Recessed Top M3x12 Screw Counterbores (opening UPWARD -> 0 deg overhang!)
        for bx in TOP_BOLT_XS:
            with Locations((bx, TOP_BOLT_Y, DECK_Z0 - 0.5)):
                Cylinder(radius=m3_r, height=C.CAM_PERCH_T + 1.0, align=(Align.CENTER, Align.CENTER, Align.MIN), mode=Mode.SUBTRACT)
            with Locations((bx, TOP_BOLT_Y, DECK_Z1 - cbore_depth)):
                Cylinder(radius=cbore_r, height=cbore_depth + 0.5, align=(Align.CENTER, Align.CENTER, Align.MIN), mode=Mode.SUBTRACT)

    return part.part


def get_lcd_tower_print_orientation(world_part):
    """Rotate Piece 2 onto its flat Left Cheek (X = -61.7 -> Z_print = 0)."""
    p_rot = world_part.moved(Location((0, 0, 0), (0, -90, 0)))
    bb = p_rot.bounding_box()
    return p_rot.moved(Location((-bb.min.X, -bb.min.Y, -bb.min.Z)))


def get_top_deck_print_orientation(world_part):
    """Piece 3 prints 100% UPRIGHT! Simply translate bottom face to Z_print = 0."""
    bb = world_part.bounding_box()
    return world_part.moved(Location((-bb.min.X, -bb.min.Y, -bb.min.Z)))


# =============================================================================
# Ghost Hardware + AUTOMATED 3D UNIT TEST SOLIDS
# =============================================================================
def build_ghost_pitop(dz: float = 0.0, dy: float = 0.0, dx: float = 0.0):
    with BuildPart() as p:
        with Locations((dx, C.POCKET_D / 2.0 + dy, BASE_FLOOR_T + dz)):
            Box(C.PITOP_W, C.PITOP_D, C.PITOP_TOTAL_H, align=(Align.CENTER, Align.CENTER, Align.MIN))
    return p.part


def build_ghost_pitop_liftout_sweep():
    """
    UNIT TEST SOLID #4: Proves you can lift the Pi-top [4] straight up by +10 mm (above the 7.5 mm front wall
    & 4.5 mm right curbs!) AND slide it straight out the front (-Y) WITHOUT touching Piece 2 (LCD Tower)!
    """
    with BuildPart() as sweep:
        # Lifted +10 mm straight up inside tray (Z = 13.2..48.0 mm) + swept forward 50 mm out the front!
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
        # Real Backlight ON/OFF slide switch on bottom-right of back (front view: X=+54.0..+57.4, u=-28.65..-20.35, 6.3 mm deep!)
        with BuildSketch(lcd_plane):
            with Locations((C.LCD_W / 2.0 - 3.3 - 3.4 / 2.0, -C.LCD_H / 2.0 + 10.4 + 8.3 / 2.0)):
                Rectangle(3.4, 8.3)
        extrude(amount=-6.3)
        with BuildSketch(lcd_plane):
            for hx in (C.LCD_LEFT_STUD_X, C.LCD_RIGHT_STUD_X):
                with Locations((hx, C.LCD_TOP_STUD_U)):
                    RectangleRounded(C.LCD_STANDOFF_DIA, C.LCD_STANDOFF_DIA, C.LCD_STANDOFF_DIA / 2.0 - 0.01)
        extrude(amount=-C.LCD_STANDOFF_LEN)
    return lcd.part


def build_ghost_m3_locknut_zones():
    """
    UNIT TEST SOLID #5: Models Ø8.5 mm x 6.0 mm tall M3 nylon locknut + wrench clearance zones at ALL 8 bolt
    locations (4x Bottom Base<->Tower nuts on top of foot + 4x Top Tower<->Deck nuts underneath rear flange)!
    If ANY locknut clips a spine wall or flange, the automated unit test FAILS immediately!
    """
    with BuildPart() as nuts:
        # 4x Bottom locknuts sitting on top of Piece 2's foot (Z = 8.2..14.2 mm, Y = 143.5 mm)
        for bx in BOT_BOLT_XS:
            with Locations((bx, BOT_BOLT_Y, BASE_FLOOR_T + 5.0 + 0.05)):
                Cylinder(radius=4.25, height=6.0, align=(Align.CENTER, Align.CENTER, Align.MIN))
        # 4x Top locknuts sitting cleanly underneath Piece 2's open rear flange (Z = 159.0..165.0 mm, Y = 161.5 mm)
        for bx in TOP_BOLT_XS:
            with Locations((bx, TOP_BOLT_Y, TOP_FLANGE_Z0 - 6.05)):
                Cylinder(radius=4.25, height=6.0, align=(Align.CENTER, Align.CENTER, Align.MIN))
    return nuts.part


def build_ghost_hdmi_and_usb_plugs():
    """UNIT TEST SOLID #2: Real 55 mm stiff black HDMI plug + 40 mm Micro-USB plug exiting at 45 deg!"""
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
    """UNIT TEST SOLID #1: 250 mm solid 45-deg viewing beam projecting straight out of the active 5-inch LCD screen!"""
    lcd_front_plane = Plane(
        origin=(0, LCD_CENTER_Y - 6.5 * SIN45, LCD_CENTER_Z + 6.5 * COS45),
        x_dir=(1, 0, 0),
        z_dir=(0, -SIN45, COS45),
    )
    with BuildPart() as beam:
        # Active display window sits cleanly above the bottom 3.5 mm PCB/bezel catch lip!
        with BuildSketch(lcd_front_plane):
            with Locations((0, 2.25)):
                Rectangle(C.LCD_W - 6.0, C.LCD_H - 4.5)
        extrude(amount=250.0)
    return beam.part


def build_ghost_pir_horizontal_top_entry():
    """
    Accurate Horizontal DFRobot SEN0018 PIR (31.9 W x 24.2 H) centered on the raised rear twin-pillar pod!
    Dome sits cleanly OVER the centered C270 webcam; bottom LONG-SIDE 3-pin JST plug & cable drop cleanly
    into the 23 x 16 mm open tunnel and out the back!
    """
    pir_cz = DECK_Z1 + PIR_RISER_H + C.PIR_PCB_W / 2.0  # 177.5 + 16.0 + 12.1 = 205.6 mm
    pcb_cy = PIR_Y0 + 2.2 + PIR_SLOT_D / 2.0            # Centered inside 3.4 mm PCB+capacitor slot!
    with BuildPart() as pir:
        # Black PCB + rear SMD capacitors (31.9 W x 2.8 T x 24.2 H)
        with Locations((PIR_CX, pcb_cy, pir_cz)):
            Box(C.PIR_PCB_H, 2.8, C.PIR_PCB_W)
        # White square Fresnel dome facing FORWARD (-Y) cleanly above webcam head!
        with Locations((PIR_CX, pcb_cy - 1.4 - C.PIR_DOME_H / 2.0, pir_cz)):
            Box(C.PIR_DOME_BASE, C.PIR_DOME_H, C.PIR_DOME_BASE)
        # Rear white 3-pin JST connector + exiting cable dropping down into 23 x 16 mm open tunnel & out back!
        with Locations((PIR_CX + 3.0, pcb_cy + 4.5, DECK_Z1 + PIR_RISER_H - 5.0)):
            Box(10.0, 6.2, 16.0)
    return pir.part


def build_ghost_webcam_and_extended_clip():
    """
    Centered Logitech C270 head + clip seated between the symmetric 4.5 mm guiding rails + FULL 2-segment
    unfolded rear clip tail passing DEAD-CENTER straight through the open rear bay AND rear spine opening!
    """
    with BuildPart() as cam:
        # Camera head centered at X=0 in front of Y = 110 perch (top at Z = 189.5 mm -> 4 mm below PIR!)
        with Locations((CAM_CX, DECK_Y_FRONT - 10.5, DECK_Z0 + 6.0)):
            Box(72.0, 20.0, 28.0)
        # Front clip jaw resting on top of the 8 mm perch between left/right guiding rails
        with Locations((CAM_CX, DECK_Y_FRONT + 11.5, DECK_Z1 + 4.0)):
            Box(C.CAM_CLIP_W, 23.0, 8.0)
        # Segment 1 rear hinge descending through the 24 mm open rear bay (Y = 127.5..148.5)
        with Locations((CAM_CX, 138.0, DECK_Z0 - 2.0)):
            Box(C.CAM_CLIP_W, 21.0, 12.0)
        # Segment 2 extended tail passing DEAD-CENTER straight out through Piece 2's symmetric rear spine opening!
        # Spans Y = 148..172 mm, Z = 160..169 mm -> clears BOTH rear spine opening AND 55 mm HDMI plug underneath!
        with Locations((CAM_CX, 160.0, DECK_Z0 - 13.0)):
            Box(C.CAM_CLIP_W, 24.0, 9.0)
    return cam.part
