"""
Node C ONE-PIECE UNIBODY Compact Vertical Stand (ZERO BOLTS, ZERO SUPPORTS, ZERO M2 NUTS!)

Print orientation: Lies 100% FLAT on its LEFT outer wall (World X = -X_LEFT sits on print bed Z_print = 0!)
  - Extrudes straight upward along World +X (total print height = 123.4 mm <= 250 mm bed!)
  - Footprint on print bed: ~146 mm x 136 mm (<= 250 mm bed!)
  - ZERO supports, ZERO assembly screws, ZERO M2 nuts! Take it out of the box and slide hardware in!

Features:
  1. Pi-top [4] Base Dock:
     - Snug front, left, and back walls + 45-deg self-supporting front-right anti-slide nib (4.5 mm
       tall, strictly hugging the bottom teal rim!).
     - ENTIRE RIGHT SIDE (+X) is 100% OPEN for USB-C charger, Micro-HDMI, USB-A, BT dongle & Ethernet!
     - Wide open gap behind the front buttons (Y = 66..133, Z = 38..85 mm) leaves the rear 40-pin GPIO
       header and cooling vents 100% open & reachable from the right side AND through the rear 45-deg arch!
  2. Flush 45-degree 5-inch LCD Cradle (using ONLY the 2 TOP included brass standoffs as quick-release poles!):
     - Bottom 6 mm cradle shelf supports the bottom edge of the 5-inch LCD snugly with zero bottom screws!
     - Huge 45-deg self-supporting rear window clears the 14 mm tall black 26-pin header & backlight switch
       so the LCD sits FLUSH against the 45-deg frame (no stilts!).
     - 2x TOP pole-lock holes (3.3 mm dia, asymmetric X = -36.9 & +56.2 mm matching lcd_back_pcb.jpg!)
       accept your 2 top 2.9 mm brass standoffs straight through -> locks the screen cleanly in place while
       staying removable in 2 seconds (or optionally spin the 2 included M2 nuts on the back for transport!).
  3. Lowered Top Webcam Perch (Z = 126 mm — 26 mm shorter & sleeker than before!):
     - Because the 45-deg LCD tilts backward, the HDMI + Micro-USB plugs exit backward at 45 deg BEHIND
       the top bar, so the Logitech C270 perch drops right down to Z = 126 mm while still clearing both
       your 45-deg viewing angle AND tilting freely UP (people) & steeply DOWN (flat food plates!).
     - 8.0 mm thick front perch lip (E2 = 8.0..9.4 mm) for rock-solid C270 clip grip!
  4. Tool-Free Slide-In DFRobot PIR Pod (ZERO M2 nuts needed!):
     - Built directly onto the front-left of the top bar (flat on the Z_print=0 left wall!).
     - Clean front opening for the 23.2 mm white Fresnel dome + snug rear PCB slide-in slot (24.2 x 31.9 mm)
       so the PIR drops right in from above and routes its 3 wires straight down to the Pi-top GPIO!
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

# Unibody World Coordinates (Standing in front of Node C):
#   X : Left (-61.7 mm) to Right (+61.7 mm) -> total width 123.4 mm (matches 121.4 mm 5" LCD!)
#       Pi-top [4] (99.3 mm wide) is centered at X = 0 (pocket X = -50.05 to +50.05 mm)
#       Left wall sits at X = -61.7 to -50.05 (outer skin 5.0 mm flat on print bed + inner step to -50.05!)
#       Wait: keep Pi-top slightly left-shifted or centered?
#       Centered at X = 0 means Left wall outer face is at X = -61.7 mm (total width = 123.4 mm):
#       Let's make Left Side Wall outer face at X = -56.0 mm (wall X = -56.0 to -50.05 = 5.95 mm? Or 4.5 mm
#       at X = -54.55 to -50.05!) and let the 5" LCD overhang symmetrically by just ~6 mm on left/right!
#       WAIT: Even cleaner! Put the Left Wall flat at X = -61.7 mm (5.0 mm thick, X = -61.7 to -56.7),
#       and add a 6.65 mm low Pi-top locating bumper on the base floor (Z = 0..14 mm) from X = -56.7 to -50.05!
#       Then the ENTIRE left outer silhouette is 100% flush flat on X = -61.7 mm (print bed Z_print = 0!)
#       AND the 5-inch LCD (X = -60.7 to +60.7 mm) sits 100% flush & dead-center inside the stand width!!

X_LEFT_OUTER = -61.7          # Print bed Z_print = 0!
X_RIGHT_OUTER = +61.7         # Total width = 123.4 mm (exact width of 5" LCD + 1 mm/side!)
TOTAL_W = X_RIGHT_OUTER - X_LEFT_OUTER  # 123.4 mm
LEFT_WALL_T = 3.6             # Solid left cheek wall flat on bed (with weight-saving truss cutouts!)

# Flush 45-degree LCD Cradle geometry (NO 15.9 mm elevation! LCD rests right on the 45-deg plate!)
#   - LCD bottom-back edge sits at (Y = 66.0, Z = 43.0) -> 5.6 mm above Pi-top top (37.4 mm)!
#   - LCD height = 78.1 mm at 45 deg -> LCD top-back edge sits at (Y = 121.2, Z = 98.2)!
#   - Rear 40-pin GPIO header is at Y = 122..131, Z = 37.4 -> 60+ mm WIDE-OPEN vertical clearance!
#   - Top HDMI + Micro-USB plugs exit at 45 deg BACKWARD from (Y = 121.2, Z = 98.2) toward (Y = 135, Z = 112)!
#   - Lowered Top Webcam Perch sits at Z = 124.0..132.0 mm (26 mm shorter & way sleeker than 152 mm!),
#     Y = 104.0..124.0 mm (front lip right above LCD top, completely clear of 45-deg backward HDMI plugs!!)!
LCD_BOT_Y = 66.0
LCD_BOT_Z = 43.0
LCD_TOP_Y = LCD_BOT_Y + C.LCD_H * COS45       # 121.22 mm
LCD_TOP_Z = LCD_BOT_Z + C.LCD_H * SIN45       # 98.22 mm
LCD_CENTER_Y = (LCD_BOT_Y + LCD_TOP_Y) / 2.0  # 93.61 mm
LCD_CENTER_Z = (LCD_BOT_Z + LCD_TOP_Z) / 2.0  # 70.61 mm

PLATE_T = 3.2                                 # Rigid 3.2 mm 45-deg LCD backrest
SHELF_D = 6.5                                 # 6.5 mm bottom cradle lip holding LCD bottom edge!
REAR_SPINE_Y0 = C.POCKET_D + 1.0              # 133.8 mm (right behind Pi-top!)
REAR_SPINE_Y1 = REAR_SPINE_Y0 + 3.8           # 137.6 mm (3.8 mm solid rear structural spine!)
TOP_BAR_Z0 = 122.0                            # Lowered! 24 mm above LCD top edge (HDMI angles backward!)
TOP_BAR_Z1 = TOP_BAR_Z0 + C.CAM_PERCH_T       # 130.0 mm (exact 8.0 mm Logitech C270 clip thickness!)
TOP_BAR_Y0 = 104.0                            # Front edge of webcam perch (great downward plate view!)


def build_node_c_unibody_world():
    """
    Build the ENTIRE 1-piece Node C Unibody in World coordinates (X=L/R, Y=Front/Back, Z=Up).
    Every structural feature is a pure YZ profile extruded along X -> prints 100% ZERO-SUPPORTS
    when rotated onto its flat X = X_LEFT_OUTER (-61.7 mm) left cheek!
    """
    y_front = -C.BASE_WALL_T  # -3.0 mm
    y_back = REAR_SPINE_Y1    # 138.8 mm

    # Back face of 45-deg LCD plate (offset by +PLATE_T*sin45 in Y, -PLATE_T*cos45 in Z)
    pb_bot_y = LCD_BOT_Y + PLATE_T * SIN45
    pb_bot_z = LCD_BOT_Z - PLATE_T * COS45
    pb_top_y = LCD_TOP_Y + PLATE_T * SIN45
    pb_top_z = LCD_TOP_Z - PLATE_T * COS45

    with BuildPart() as part:
        # 1. FULL-WIDTH PURE YZ EXTRUSION (X = -61.7 to +61.7 mm = 123.4 mm!):
        #    Forms a rock-solid closed box-beam: Base Floor + Front Lip + Rear Spine +
        #    45-deg LCD Backplate + Bottom LCD Cradle Shelf + Lowered Top Webcam Perch!
        #    Everything extruded purely along X = ZERO overhangs when printed on Left Wall!
        with BuildSketch(Plane.YZ.offset(X_LEFT_OUTER)):
            # 1a. Base floor + front lip + rear vertical spine (all the way up to top bar!)
            with BuildLine():
                Polyline(
                    (y_front, 0.0),
                    (y_back, 0.0),
                    (y_back, TOP_BAR_Z1),
                    (TOP_BAR_Y0, TOP_BAR_Z1),               # Top of 8 mm webcam perch!
                    (TOP_BAR_Y0, TOP_BAR_Z0),               # Underside of 8 mm webcam perch
                    (REAR_SPINE_Y0 - 6.0, TOP_BAR_Z0),      # Smooth transition to rear spine
                    (REAR_SPINE_Y0, TOP_BAR_Z0 - 8.0),      # 45-deg gusset under top perch!
                    (REAR_SPINE_Y0, C.BASE_FLOOR_T),        # Inner face of rear spine (behind Pi-top!)
                    (0.0, C.BASE_FLOOR_T),                  # Base floor top surface
                    (0.0, C.BASE_FLOOR_T + 9.0),            # Front Pi-top lip inner face
                    (y_front, C.BASE_FLOOR_T + 9.0),        # Front lip top
                    close=True,
                )
            make_face()

            # 1b. 45-deg LCD Backplate + Bottom 6.5 mm Cradle Lip + Rear Spine Tie-In!
            # Connects seamlessly to the rear vertical spine (Y = 133.8 mm) along the entire width!
            shelf_tip_y = LCD_BOT_Y - SHELF_D * SIN45       # Forward/up perpendicular to 45-deg face
            shelf_tip_z = LCD_BOT_Z + SHELF_D * COS45
            shelf_back_y = shelf_tip_y - 3.0 * COS45        # 3.0 mm thick bottom lip
            shelf_back_z = shelf_tip_z - 3.0 * SIN45
            lip_bot_y = pb_bot_y - 3.0 * COS45
            lip_bot_z = pb_bot_z - 3.0 * SIN45
            with BuildLine():
                Polyline(
                    (shelf_tip_y, shelf_tip_z),             # Front tip of bottom LCD shelf
                    (LCD_BOT_Y, LCD_BOT_Z),                 # Inner corner where LCD bottom sits
                    (LCD_TOP_Y + 2.0 * COS45, LCD_TOP_Z + 2.0 * SIN45),  # Top front edge of 45-deg plate
                    (REAR_SPINE_Y0 + 1.0, LCD_TOP_Z + 2.0 * SIN45),      # Horizontal bridge tie into rear spine!
                    (REAR_SPINE_Y0 + 1.0, pb_top_z - 10.0),              # Gusset tie down rear spine!
                    (pb_top_y, pb_top_z),                                # Back-top of 45-deg plate
                    (pb_bot_y, pb_bot_z),                                # Back-bottom of 45-deg plate
                    (lip_bot_y, lip_bot_z),                              # Underside of bottom lip
                    (shelf_back_y, shelf_back_z),                        # Outer face of bottom lip
                    close=True,
                )
            make_face()
        extrude(amount=TOTAL_W)

        # 2. FULL LEFT STRUCTURAL CHEEK WALL (flat on X = -61.7 to -57.2 mm -> print bed Z_print = 0!)
        #    Ties the Base, 45-deg LCD plate, and Top Bar into a rock-solid closed triangle on the left!
        with BuildSketch(Plane.YZ.offset(X_LEFT_OUTER)):
            with BuildLine():
                Polyline(
                    (y_front, 0.0),
                    (y_back, 0.0),
                    (y_back, TOP_BAR_Z1),
                    (TOP_BAR_Y0, TOP_BAR_Z1),
                    (TOP_BAR_Y0, TOP_BAR_Z0),
                    (LCD_TOP_Y, LCD_TOP_Z),
                    (LCD_BOT_Y, LCD_BOT_Z),
                    (0.0, C.BASE_FLOOR_T + 9.0),
                    (y_front, C.BASE_FLOOR_T + 9.0),
                    close=True,
                )
            make_face()
        extrude(amount=LEFT_WALL_T)

        # 2b. Weight-saving truss cutouts in the flat Left Cheek Wall (flat on print bed = ZERO overhangs!)
        #     Saves ~22 g PETG while keeping >= 10 mm perimeter frame ribs!
        with BuildSketch(Plane.YZ.offset(X_LEFT_OUTER - 0.5)):
            # Lower Pi-top side window (great ventilation + lighter!)
            with BuildLine():
                Polyline(
                    (20.0, 14.0),
                    (120.0, 14.0),
                    (120.0, 32.0),
                    (60.0, 32.0),
                    (20.0, 21.0),
                    close=True,
                )
            f_lw1 = make_face()
            fillet(f_lw1.vertices(), radius=2.0)
            # Upper triangle window behind 45-deg LCD plate (right over GPIO!)
            with BuildLine():
                Polyline(
                    (82.0, 44.0),
                    (125.0, 44.0),
                    (125.0, 87.0),
                    close=True,
                )
            f_lw2 = make_face()
            fillet(f_lw2.vertices(), radius=3.0)
        extrude(amount=LEFT_WALL_T + 1.0, mode=Mode.SUBTRACT)

        # 3. Inner Left Pi-top Locating Rail (X = -58.1 to -50.05 mm, Z = 2.6..12.6 mm)
        #    Centers the 99.3 mm Pi-top [4] dead-center at X = 0!
        #    Two compact front & rear bumper pads instead of one heavy full-length block -> saves ~6 g!
        rail_x_len = (-C.POCKET_W / 2.0) - (X_LEFT_OUTER + LEFT_WALL_T)
        for ry in (22.0, 110.0):
            with Locations((X_LEFT_OUTER + LEFT_WALL_T, ry, C.BASE_FLOOR_T)):
                Box(rail_x_len, 28.0, 10.0, align=(Align.MIN, Align.CENTER, Align.MIN))

        # 4. Right side kept 100% open & flush (ZERO floating overhangs in print orientation,
        #    and 100% unobstructed access to USB-C power, Micro-HDMI, USB-A, BT dongle & Ethernet!
        #    Pi-top's built-in rubber feet grip the PETG tray + Front/Left/Back walls lock it snugly.)

        # 5. Tool-Free Side-Entry Slide-In DFRobot PIR Pod on Front-Left of Top Bar (ZERO M2 nuts, ZERO bridges!)
        #    Open on the +X (right) face (which is the TOP face in print orientation Z_print!) so:
        #      - ZERO horizontal bridges / ZERO supports!
        #      - PIR PCB (24.2 W x 31.9 H) slides horizontally in from the right (+X) between top & bottom
        #        grooves until it stops cleanly against the left wall, with its white 3-pin JST plug exiting
        #        freely out the open right side straight down to the Pi-top GPIO!
        pir_x0 = X_LEFT_OUTER           # -61.7 mm (flush with print bed!)
        pir_w_outer = 29.0              # X = -61.7 to -32.7 mm (left stop 3.6 mm + 25.4 mm PCB pocket, open at +X!)
        pir_cx = pir_x0 + pir_w_outer / 2.0
        pir_z0 = TOP_BAR_Z1             # 130.0 mm
        pir_h_outer = 37.0              # Z = 130.0 to 167.0 mm (2.2 mm bottom + 32.6 mm PCB + 2.2 mm top rail!)
        pir_cz = pir_z0 + pir_h_outer / 2.0  # 148.5 mm
        pir_y0 = TOP_BAR_Y0             # 104.0 mm
        pir_depth = 8.0                 # 2.6 mm front wall + 2.4 mm PCB slot + 3.0 mm rear lip

        # Solid PIR pod block growing straight UP from the Z_print=0 left bed
        with Locations((pir_cx, pir_y0 + pir_depth / 2.0, pir_z0)):
            Box(pir_w_outer, pir_depth, pir_h_outer, align=(Align.CENTER, Align.CENTER, Align.MIN))
        # Side-entry (+X open!) PCB slot (X = -58.1 to -31.0, Z = 132.2 to 164.8 -> 32.6 mm for 31.9 mm PCB!)
        with Locations((X_LEFT_OUTER + LEFT_WALL_T, pir_y0 + 2.6 + 1.2, pir_cz)):
            Box(pir_w_outer, 2.4, C.PIR_PCB_H + 0.7, align=(Align.MIN, Align.CENTER, Align.CENTER), mode=Mode.SUBTRACT)
        # Rear open component channel (open at +X -> zero bridge! clears IC, trimpot & 3-pin JST plug!)
        with Locations((X_LEFT_OUTER + LEFT_WALL_T + 2.0, pir_y0 + pir_depth, pir_cz)):
            Box(pir_w_outer, 8.0, C.PIR_PCB_H - 3.5, align=(Align.MIN, Align.CENTER, Align.CENTER), mode=Mode.SUBTRACT)
        # Front dome U-window (open at +X -> ZERO bridge in print orientation! Fits 23.2 mm white dome cleanly!)
        with Locations((X_LEFT_OUTER + LEFT_WALL_T + 0.5, pir_y0 + 1.3, pir_cz)):
            Box(pir_w_outer, 5.0, C.PIR_DOME_BASE + 0.8, align=(Align.MIN, Align.CENTER, Align.CENTER), mode=Mode.SUBTRACT)

        # 6. Rear Spine 45-deg Self-Supporting Access Arch (for 40-pin GPIO + HDMI/USB/PIR cables!)
        #    Also serves as a huge weight saver (~15 g!) while keeping a rock-solid closed frame!
        #    In print frame, +X is UP -> a diamond/hexagon rotated so top/bottom walls are 45 deg prints
        #    with ZERO supports across the entire 123.4 mm width!
        with BuildSketch(Plane.XZ.offset(-REAR_SPINE_Y0 + 1.0)):  # Plane at Y = 132.8, extrude -8 cuts through Y=133.8..138.8!
            with BuildLine():
                # 45-deg self-supporting hexagon arch centered at X = 0, Z = 55 mm (right behind Pi-top GPIO!)
                # Span X = -42 to +42 mm (84 mm wide open access!), Z = 22 to 82 mm!
                Polyline(
                    (-42.0, 52.0),
                    (-18.0, 22.0),
                    (+18.0, 22.0),
                    (+42.0, 52.0),
                    (+18.0, 82.0),
                    (-18.0, 82.0),
                    close=True,
                )
            make_face()
        extrude(amount=-10.0, mode=Mode.SUBTRACT)

        # 7. Big Center Cutout in the 45-deg LCD Backplate (clears 14 mm black 26-pin header & backlight switch!)
        #    45-deg self-supporting hexagon in local LCD plate plane so it prints with ZERO supports!
        #    Local LCD center = (0, LCD_CENTER_Y, LCD_CENTER_Z), tilted 45 deg around X.
        lcd_plane = Plane(origin=(0, LCD_CENTER_Y, LCD_CENTER_Z), x_dir=(1, 0, 0), z_dir=(0, -SIN45, COS45))
        with BuildSketch(lcd_plane):
            with BuildLine():
                # 45-deg self-supporting hexagon cutout (clears rear 26-pin header, FFC ribbon & backlight switch!)
                Polyline(
                    (-42.0, 0.0),
                    (-22.0, -24.0),
                    (+30.0, -24.0),
                    (+46.0, 0.0),
                    (+30.0, +22.0),
                    (-22.0, +22.0),
                    close=True,
                )
            make_face()
        extrude(amount=-12.0, mode=Mode.SUBTRACT)

        # 8. 2x TOP Brass-Pole Locking Holes through the 45-deg LCD Backplate!
        #    Asymmetric X = -36.9 mm & +56.2 mm (from lcd_back_pcb.jpg!), Y_local = +34.75 mm (top stud row!).
        #    Hole dia = 3.4 mm -> your 2.9 mm OD brass standoffs slide straight through like locking dowel pins!
        #    (Optional: spin the 2 included M2 nuts onto the 3.1 mm tips poking out the back for travel!)
        top_stud_u = +C.LCD_HOLE_C2C_Y / 2.0  # +34.75 mm above LCD center
        with BuildSketch(lcd_plane):
            for hx in (C.LCD_LEFT_STUD_X, C.LCD_RIGHT_STUD_X):
                with Locations((hx, top_stud_u)):
                    RectangleRounded(4.6, 3.4, 1.65)  # Tiny +-0.6 mm horizontal forgiving slot for 2.9 mm brass poles!
        extrude(amount=-12.0, mode=Mode.SUBTRACT)

        # 9. Big Base Floor Weight-Saving Cutout (45-deg self-supporting hexagon -> saves ~12 g!)
        with BuildSketch(Plane.XY.offset(-0.5)):
            with BuildLine():
                Polyline(
                    (-36.0, 66.0),
                    (-14.0, 24.0),
                    (+14.0, 24.0),
                    (+36.0, 66.0),
                    (+14.0, 108.0),
                    (-14.0, 108.0),
                    close=True,
                )
            make_face()
        extrude(amount=C.BASE_FLOOR_T + 2.0, mode=Mode.SUBTRACT)

        # 10. Cable Drop-Down Notch in Top Bar right behind the 45-deg LCD top edge (for HDMI + uUSB!)
        #     Leaves the full 18 mm deep x 8 mm thick front webcam perch intact (Y = 104..122 mm),
        #     and opens a 45-deg self-supporting notch at Y = 123..134 mm so top LCD cables route smoothly!
        with BuildSketch(Plane.XY.offset(TOP_BAR_Z0 - 1.0)):
            with BuildLine():
                Polyline(
                    (-22.0, 128.0),
                    (-14.0, 122.0),
                    (+30.0, 122.0),
                    (+38.0, 128.0),
                    (+30.0, 134.5),
                    (-14.0, 134.5),
                    close=True,
                )
            make_face()
        extrude(amount=C.CAM_PERCH_T + 2.0, mode=Mode.SUBTRACT)

    return part.part


def get_unibody_print_orientation(world_part):
    """
    Rotate the 1-piece Unibody so its flat Left Cheek (X = X_LEFT_OUTER = -61.7 mm)
    lies 100% FLAT on the print bed (Z_print = 0), with World +X pointing UP (+Z_print)!
    Transform: RotY(-90 deg) maps (x, y, z) -> (-z, y, x) -> Wait:
      RotY(-90) sends (-61.7, y, z) -> (-z, y, -61.7) -> then shift Z by +61.7!
      Check: X = -61.7 -> Z_print = 0.0; X = +61.7 -> Z_print = +123.4 mm!
    """
    p_rot = world_part.moved(Location((0, 0, 0), (0, -90, 0)))
    bb = p_rot.bounding_box()
    return p_rot.moved(Location((-bb.min.X, -bb.min.Y, -bb.min.Z)))


# =============================================================================
# Ghost Hardware in World Coordinates for Exact Collision Verification
# =============================================================================
def build_ghost_pitop():
    with BuildPart() as p:
        with Locations((0, C.POCKET_D / 2.0, C.BASE_FLOOR_T)):
            Box(C.PITOP_W, C.PITOP_D, C.PITOP_TOTAL_H, align=(Align.CENTER, Align.CENTER, Align.MIN))
    return p.part


def build_ghost_lcd_flush():
    """5-inch LCD resting FLUSH on the 45-deg cradle + 2 TOP 15.9 mm brass poles + 14 mm rear black header."""
    lcd_plane = Plane(origin=(0, LCD_CENTER_Y, LCD_CENTER_Z), x_dir=(1, 0, 0), z_dir=(0, -SIN45, COS45))
    with BuildPart() as lcd:
        # LCD body sits on front (+Z_local = 0..6 mm) of 45-deg plane!
        with BuildSketch(lcd_plane):
            Rectangle(C.LCD_W, C.LCD_H)
        extrude(amount=6.0)
        # 14 mm rear black 26-pin header poking BACKWARD (-Z_local) cleanly through the center window!
        with BuildSketch(lcd_plane):
            with Locations((8.0, -8.0)):
                Rectangle(34.0, 6.0)
        extrude(amount=-C.LCD_REAR_HEADER_H)
        # 2x TOP brass standoffs poking BACKWARD (-Z_local) through the 2 top pole-lock slots!
        top_stud_u = +C.LCD_HOLE_C2C_Y / 2.0
        with BuildSketch(lcd_plane):
            for hx in (C.LCD_LEFT_STUD_X, C.LCD_RIGHT_STUD_X):
                with Locations((hx, top_stud_u)):
                    RectangleRounded(C.LCD_STANDOFF_DIA, C.LCD_STANDOFF_DIA, C.LCD_STANDOFF_DIA / 2.0 - 0.01)
        extrude(amount=-C.LCD_STANDOFF_LEN)
    return lcd.part


def build_ghost_pir_in_pod():
    pir_cx = X_LEFT_OUTER + LEFT_WALL_T + C.PIR_PCB_W / 2.0 + 0.5  # Seated against left stop!
    pir_cz = TOP_BAR_Z1 + 18.5          # 148.5 mm (centered inside 132.2..164.8 slot!)
    with BuildPart() as pir:
        # Black PCB sitting inside the side-entry slide slot
        with Locations((pir_cx, TOP_BAR_Y0 + 2.6 + 1.2, pir_cz)):
            Box(C.PIR_PCB_W, 1.6, C.PIR_PCB_H)
        # White translucent dome poking cleanly forward (-Y)
        with Locations((pir_cx, TOP_BAR_Y0 - 6.0, pir_cz)):
            Box(C.PIR_DOME_BASE, C.PIR_DOME_H, C.PIR_DOME_BASE)
    return pir.part


def build_ghost_webcam_lowered():
    cam_cx = 16.0
    with BuildPart() as cam:
        with Locations((cam_cx, TOP_BAR_Y0 - 14.0, TOP_BAR_Z0 + 4.0)):
            Box(72.0, 22.0, 30.0)
        with Locations((cam_cx, TOP_BAR_Y0 + 11.0, TOP_BAR_Z1 + 4.0)):
            Box(C.CAM_CLIP_W, 28.0, 8.0)
    return cam.part
