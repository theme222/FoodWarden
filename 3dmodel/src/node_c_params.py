"""
Single Source of Truth for Node C (Pi-top [4] + 5-inch LCD + PIR + Logitech C270) CAD Parameters.

Coordinate Convention (Standing directly in front of Node C):
  +X : Right (OPEN side for Pi-top USB-C PD power, Micro-HDMI, USB-A, BT dongle!)
  -X : Left
  +Y : Back  (toward rear GPIO header & support uprights)
  -Y : Front (toward user standing in front of buttons/screen)
  +Z : Up    (table surface = Z = 0)

Origin (X=0, Y=0, Z=0):
  X = 0 : Centerline of Pi-top [4] and 5-inch LCD (left-to-right symmetric!)
  Y = 0 : Front inner face of Pi-top [4] pocket
  Z = 0 : Bottom flat surface of Node C base tray resting on table
"""

# =============================================================================
# 1. Caliper-Verified Hardware Measurements
# =============================================================================
# Pi-top [4] (measured at wider trapezoidal base)
PITOP_W = 99.3               # B1: Left-to-right width at base
PITOP_D = 132.0              # B2: Front-to-back depth at base
PITOP_BODY_H = 33.8          # B3: Body height
PITOP_FEET_H = 1.0           # Rubber feet underneath
PITOP_TOTAL_H = PITOP_BODY_H + PITOP_FEET_H  # 34.8 mm
PITOP_FRONT_SEAM_Y = 59.6    # B4: Front edge to seam line right behind ▲▼ / OLED / XO panel
PITOP_TEAL_RIM_H = 4.0       # B5: Bottom teal rubber rim height (below right-side ports)

# 5-inch HDMI LCD (800x480) + Included M2 Brass Standoffs
LCD_W = 121.4                # C1: Blue PCB width
LCD_H = 78.1                 # C2: Blue PCB height
LCD_STANDOFF_DIA = 2.9       # C5: Brass standoff outer diameter
LCD_STUD_DIA = 1.9           # C5: M2 threaded male tip on top of brass standoff
LCD_STUD_LEN = 3.1           # C6: Length of M2 threaded tip (plate floor MUST be <=1.5 mm for M2 nut!)
LCD_STANDOFF_LEN = 15.9      # C6: Brass hex body length (clears 14 mm rear black GPIO header!)
LCD_REAR_HEADER_H = 14.0     # Black 26-pin header height on back of LCD
LCD_C3_OUTER = 96.0          # C3: Outermost-to-outermost L-R across standoffs
LCD_C4_OUTER = 72.4          # C4: Outermost-to-outermost Top-Bottom across standoffs
LCD_HOLE_C2C_X = LCD_C3_OUTER - LCD_STANDOFF_DIA  # 93.1 mm
LCD_HOLE_C2C_Y = LCD_C4_OUTER - LCD_STANDOFF_DIA  # 69.5 mm
# Caliper-verified asymmetric stud layout (FRONT view, HDMI/uUSB along TOP edge):
#   S1 = 21.7 mm (left PCB edge to left brass outer), Right margin = 3.3 mm (right PCB edge to right brass outer)
#   S2 = 2.2 mm  (top PCB edge to top brass outer), Brass OD = 2.9 mm (R = 1.45 mm)
#   Left center = -60.7 + 21.7 + 1.45 = -37.55 mm; Right center = +60.7 - 3.3 - 1.45 = +55.95 mm (93.5 vs C3=93.1 -> split +-0.2 mm)
LCD_S1_LEFT_MARGIN = 21.7
LCD_RIGHT_MARGIN = 3.3
LCD_S2_TOP_MARGIN = 2.2
LCD_LEFT_STUD_X = -37.45                          # Within 0.1 mm of S1=21.7 and C3=96.0!
LCD_RIGHT_STUD_X = +55.85                         # Within 0.1 mm of right=3.3 and C3=96.0! (c2c = 93.3 mm)
LCD_TOP_STUD_U = LCD_H / 2.0 - (LCD_S2_TOP_MARGIN + LCD_STANDOFF_DIA / 2.0)  # +39.05 - 3.65 = +35.40 mm!
LCD_TOP_PLUG_CLEARANCE = 42.0  # Generous room above LCD top edge for stiff HDMI + Micro-USB plug bends!

# DFRobot SEN0018 Digital PIR Motion Sensor
PIR_PCB_W = 24.2             # D1: PCB width (horizontal)
PIR_PCB_H = 31.9             # D2: PCB height (between the 2 M2 holes)
PIR_HOLE_DIA = 2.0           # M2 holes
PIR_HOLE_C2C = 25.7 + PIR_HOLE_DIA  # D3 closest-to-closest (25.7) + 2.0 = 27.7 mm!
PIR_DOME_BASE = 23.2         # D4: White square Fresnel lens base width
PIR_DOME_H = 15.0            # Approx translucent dome height

# Logitech C270 HD Webcam
CAM_CLIP_W = 36.3            # E1: Clip width
CAM_PERCH_T = 8.0            # E2: Ideal clip bar thickness (fits 8.0..9.4 mm jaw snugly!)
CAM_PERCH_W = 52.0           # Comfortable width with 2 mm side alignment stops

# =============================================================================
# 2. Bambu PETG Clearances & Fasteners (M3x12 + M3 Locknuts, M2x16 + M2 Locknuts)
# =============================================================================
CLEAR_FIT = 2.0              # Comfortable drop-in slip fit for Pi-top [4] (+1.0 mm/side -> 101.3 x 134.0 mm pocket!)
HOLE_M3 = 3.4                # M3 through-hole for Bambu PETG
HOLE_M2 = 2.35               # M2 through-hole (for LCD brass studs & PIR M2x16 screws)
M3_NUT_AF = 5.75             # Captive anti-spin M3 locknut width

# =============================================================================
# 3. Compact Vertical Tower Architecture (4 Zero-Support Flat-Pack Pieces!)
# =============================================================================
BASE_FLOOR_T = 2.6
BASE_WALL_T = 3.0
# Pi-top pocket: X = [-50.05, +50.05], Y = [0.0, +132.8]
POCKET_W = PITOP_W + CLEAR_FIT          # 100.1 mm
POCKET_D = PITOP_D + CLEAR_FIT          # 132.8 mm

# Rear mounting spine behind Pi-top (Y = 132.8 to 154.8 mm) — keeps entire RIGHT side 100% open for ports!
SPINE_Y0 = POCKET_D                     # 132.8 mm
SPINE_Y1 = POCKET_D + 16.0              # 148.8 mm

STRUT_T = 5.0                           # Sleek, stiff 5.0 mm thick side struts (printed 100% flat on side!)
STRUT_X_CENTER = POCKET_W / 2.0 + STRUT_T / 2.0 + 0.5  # 50.05 + 2.5 + 0.5 = 53.05 mm
# Strut inner face = 50.55 mm, outer face = 56.55 mm -> total frame width = 113.1 mm (compact!)

# 45-degree LCD Backplate geometry (in YZ plane):
# LCD sits tilted at exact 45 deg facing forward/up (-Y, +Z)!
# Let the LCD PCB front surface start cleanly behind the button seam (Y = 66 mm) at Z = 46 mm:
#   - Bottom edge of LCD PCB: Y = 66.0 mm, Z = 48.0 mm (13 mm above Pi-top top -> easy finger room on buttons!)
#   - LCD height = 78.1 mm tilted at 45 deg:
#       dY = 78.1 * cos(45) = 55.2 mm -> Top edge of LCD PCB at Y = 121.2 mm
#       dZ = 78.1 * sin(45) = 55.2 mm -> Top edge of LCD PCB at Z = 103.2 mm!
#   - Brass standoffs extend 15.9 mm backward/downward perpendicular to the 45-deg LCD plane:
#       Backplate front surface is offset by (15.9 * sin45, -15.9 * cos45) = (+11.24 mm in Y, -11.24 mm in Z)!
#       Wait: check clearance of backplate bottom edge to Pi-top top (Z = 34.8 + 3.5 floor = 38.3 mm)!
#       At LCD bottom (Y=66, Z=48), backplate bottom sits at (Y=77.2, Z=36.8) -> TOO CLOSE to Pi-top top (38.3 mm)!
#   - GREAT CATCH! Raise LCD bottom edge to Z = 56.0 mm (instead of 48 mm):
#       * LCD PCB bottom: (Y = 66.0, Z = 56.0)
#       * Backplate front bottom: (Y = 77.2, Z = 44.8) -> 6.5 mm clear ABOVE Pi-top top (38.3 mm)!
#       * LCD PCB top: (Y = 121.2, Z = 111.2)
#       * Backplate front top: (Y = 132.4, Z = 100.0) -> directly over rear Pi-top GPIO edge (Y = 125..132)
#         with 100.0 - 38.3 = 61.7 mm WIDE-OPEN vertical headroom straight above the 40-pin GPIO header!!
#       * Top webcam/PIR perch bar at Z = 154.0 mm -> 42.8 mm clear above LCD top edge (Z = 111.2 mm)
#         for stiff HDMI + Micro-USB cables! Total stand height = ~162 mm (super sleek & <= 250 mm bed!).
LCD_ANGLE_DEG = 45.0
LCD_PCB_BOT_Y = 66.0
LCD_PCB_BOT_Z = 56.0
BACKPLATE_T = 3.2                       # Rigid 3.2 mm plate with 1.8 mm rear counterbores -> 1.4 mm at M2 studs!
BACKPLATE_M2_FLOOR = 1.4                # 3.1 mm M2 stud - 1.4 mm PETG = 1.7 mm thread for 1.6 mm included M2 nut!

# Top Webcam & PIR Perch Bar (mounted horizontally between the two struts at top)
TOP_BAR_Z = 152.0                       # 41 mm above LCD top edge (Z=111.2) -> clears HDMI/USB plugs!
TOP_BAR_Y_FRONT = 106.0                 # Reaches slightly forward of LCD top (121.2) for clean downward plate view!
TOP_BAR_Y_BACK = 148.8                  # Flush with rear spine!
