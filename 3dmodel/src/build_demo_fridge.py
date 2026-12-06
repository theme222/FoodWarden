"""
Generates an interactive 3D Demo Fridge Assembly (.glb + .step + overview PNG)
so the team can spin around an example 40 x 30 x 50 cm demo fridge in 3dviewer.net
and immediately see where every FoodWarden node goes!

Coordinate Convention (Tabletop Z = 0):
  X : Left (-) to Right (+); Demo fridge centered at X = [-200, +200] (40 cm wide)
  Y : Front (-) to Back (+); Demo fridge body at Y = [0, +300] (30 cm deep), Door at Y = [-20, 0]
  Z : Up; Cabinet roof at Z = 500 mm (50 cm), Door top lip at Z = 525 mm (+2.5 cm above roof!)
"""

import copy
from pathlib import Path

from build123d import (
    Align,
    Box,
    BuildPart,
    Color,
    Compound,
    Cylinder,
    Location,
    Locations,
    Mode,
    export_gltf,
    export_step,
)

import params as P
from part1a_motor_baseplate import build_part1a
from part1b_gearbox_top_cap import build_part1b
from part2_lever_arm_v2 import (
    ARM_V2_LENGTH_C2C,
    build_ghost_flange_coupling,
    build_part2_v2,
)
from part3_ir_sensor_stand import build_part3
from hardware_ghosts import (
    build_ghost_drop_bolt_and_wheel,
    build_ghost_ir_pcb,
    build_ghost_limit_switch,
    build_ghost_magnet,
    build_ghost_motor,
)
import node_c_skeletal as S
from build_final_irl_assemblies import (
    build_irl_lcd_parts,
    build_irl_pir_parts,
    build_irl_pitop_parts,
    build_irl_stainless_fasteners_node_c,
    build_irl_stainless_fasteners_node_d,
)
from build_all import render_assembly, shape_to_trimesh

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "output" / "demo_fridge"
RENDER_DIR = ROOT / "renders"
OUT_DIR.mkdir(parents=True, exist_ok=True)

# Example Demo Fridge dimensions (sweet spot of resources/demo_fridge_specs.md: 40 x 30 x 50 cm!)
FRIDGE_W = 400.0   # 40 cm (within 35-55 cm)
FRIDGE_D = 300.0   # 30 cm (within 22-45 cm)
FRIDGE_H = 500.0   # 50 cm (within 35-75 cm)
WALL_T = 14.0      # Sturdy wood/acrylic cabinet panels
DOOR_T = 20.0      # 2 cm door thickness
DOOR_LIP_H = 25.0  # STRICT: 2.5 cm door lip higher than flat roof (2.0-3.0 cm)!


def colored(shape, rgba, label):
    s = copy.copy(shape)
    s.color = Color(*rgba)
    s.label = label
    return s


def build_demo_cabinet():
    """Hollow 40 x 30 x 50 cm cabinet body with strong flat roof and interior shelf."""
    with BuildPart() as cab:
        # Outer cabinet body X = [-200, +200], Y = [0, 300], Z = [0, 500]
        with Locations((0, FRIDGE_D / 2.0, 0)):
            Box(FRIDGE_W, FRIDGE_D, FRIDGE_H, align=(Align.CENTER, Align.CENTER, Align.MIN))
        # Hollow out front-facing interior cavity
        with Locations((0, (FRIDGE_D - WALL_T) / 2.0 - 5.0, WALL_T)):
            Box(
                FRIDGE_W - 2 * WALL_T,
                FRIDGE_D - WALL_T + 10.0,
                FRIDGE_H - 2 * WALL_T,
                align=(Align.CENTER, Align.CENTER, Align.MIN),
                mode=Mode.SUBTRACT,
            )
        # Middle interior shelf at Z = 250 mm (for Node F + groceries!)
        with Locations((0, FRIDGE_D / 2.0 + 5.0, 250.0)):
            Box(FRIDGE_W - 2 * WALL_T, FRIDGE_D - WALL_T - 10.0, 10.0, align=(Align.CENTER, Align.CENTER, Align.MIN))
    return cab.part


def build_demo_door():
    """Right-hand hinged door (40 x 2 x 52.5 cm — rises 2.5 cm ABOVE the 50 cm roof!)."""
    with BuildPart() as door:
        # Positioned closed at Y = [-22, -2] (2 mm magnetic seal gap from cabinet front Y = 0)
        with Locations((0, -DOOR_T / 2.0 - 2.0, 0)):
            Box(FRIDGE_W, DOOR_T, FRIDGE_H + DOOR_LIP_H, align=(Align.CENTER, Align.CENTER, Align.MIN))
        # Simple vertical handle on the LEFT side (opposite right hinge!)
        with Locations((-FRIDGE_W / 2.0 + 25.0, -DOOR_T - 14.0, 270.0)):
            Box(14.0, 24.0, 140.0)
    return door.part


def build_hinges_and_magnet_catch():
    """Visual indicators for Right-Hand Hinges + Left-Side Magnetic Door Catch."""
    with BuildPart() as hinges:
        for hz in (90.0, 410.0):
            with Locations((FRIDGE_W / 2.0 + 4.0, -2.0, hz)):
                Cylinder(radius=6.0, height=45.0)
    with BuildPart() as mag:
        # Magnetic catch block on front-left inner roof edge (prevents door bounce-back!)
        with Locations((-FRIDGE_W / 2.0 + 35.0, 12.0, FRIDGE_H - WALL_T - 12.0)):
            Box(45.0, 20.0, 18.0)
    return hinges.part, mag.part


def build_control_box_and_node_f():
    """Node D clear control box (120x90x50 on roof) + Node F internal sensor box (115x115x95 inside)."""
    with BuildPart() as d_box:
        with Locations((-25.0, 165.0, FRIDGE_H)):
            Box(120.0, 90.0, 50.0, align=(Align.CENTER, Align.CENTER, Align.MIN))
    with BuildPart() as f_box:
        with Locations((-85.0, 140.0, 260.0)):
            Box(115.0, 115.0, 95.0, align=(Align.CENTER, Align.CENTER, Align.MIN))
    return d_box.part, f_box.part


def build_right_clearance_zone():
    """Thin 2 mm tabletop mat showing the strict >= 24 cm empty right-side park zone."""
    with BuildPart() as mat:
        with Locations((FRIDGE_W / 2.0 + 125.0, 70.0, 0.0)):
            Box(240.0, 240.0, 2.0, align=(Align.CENTER, Align.CENTER, Align.MIN))
    return mat.part


def main():
    print("Building Interactive 3D Demo Fridge Assembly (40 x 30 x 50 cm + 2.5 cm Door Lip)...")
    cab = build_demo_cabinet()
    door = build_demo_door()
    hinges, mag_catch = build_hinges_and_magnet_catch()
    d_box, f_box = build_control_box_and_node_f()
    park_mat = build_right_clearance_zone()

    # 1. Place Node D Motor Actuator Assembly on Front-Right roof corner (FINAL IRL Colors!)
    motor_loc = Location((155.0, 24.0, FRIDGE_H))
    p1a_w = build_part1a().moved(motor_loc)
    p1b_w = build_part1b().moved(motor_loc * Location((0, 0, P.M3_BOSS_TOP_Z)))
    arm_w = build_part2_v2().moved(motor_loc * Location((0, 0, P.ARM_BOTTOM_Z)))
    flange_w = build_ghost_flange_coupling().moved(motor_loc)
    d_nuts_w = build_irl_stainless_fasteners_node_d().moved(motor_loc)
    motor_w = build_ghost_motor().moved(motor_loc)
    sw_w = build_ghost_limit_switch().moved(motor_loc)

    orig_len = P.ARM_LENGTH_C2C
    P.ARM_LENGTH_C2C = ARM_V2_LENGTH_C2C
    bolt_w = build_ghost_drop_bolt_and_wheel(arm_angle_deg=0.0).moved(motor_loc)
    P.ARM_LENGTH_C2C = orig_len

    # 2. Place Node D Standalone Magnetic IR Sensor Stand on Front-Left roof (aimed at 2.5 cm door lip!)
    ir_loc = Location((-125.0, 8.0, FRIDGE_H))
    p3_w = build_part3().moved(ir_loc)
    ir_pcb_w = build_ghost_ir_pcb().moved(ir_loc)
    ir_mag_w = build_ghost_magnet().moved(ir_loc)

    # 3. Place FINAL Skeletal Node C Console on the table right beside the LEFT side of the demo fridge!
    #    Fridge left edge is X = -200; Node C half-width = 73.8 mm -> centered at X = -315, Y = 40, Z = 0!
    nc_loc = Location((-315.0, 40.0, 0.0))
    nc_base_w = S.build_nc_base_frame().moved(nc_loc)
    nc_leg_l_w = S.build_nc_side_leg_world(side=-1.0).moved(nc_loc)
    nc_leg_r_w = S.build_nc_side_leg_world(side=+1.0).moved(nc_loc)
    nc_lcd_cradle_w = S.build_nc_lcd_cradle_world().moved(nc_loc)
    nc_top_bar_w = S.build_nc_top_sensor_bar_world().moved(nc_loc)

    pitop_rim, pitop_body = build_irl_pitop_parts()
    lcd_pcb, lcd_glass, lcd_black, lcd_brass = build_irl_lcd_parts()
    pir_pcb, pir_dome, pir_jst = build_irl_pir_parts()
    nc_cam_w = S.build_ghost_webcam_and_extended_clip().moved(nc_loc)
    nc_fasteners_w = build_irl_stainless_fasteners_node_c().moved(nc_loc)

    pitop_rim_w = pitop_rim.moved(nc_loc)
    pitop_body_w = pitop_body.moved(nc_loc)
    lcd_pcb_w = lcd_pcb.moved(nc_loc)
    lcd_glass_w = lcd_glass.moved(nc_loc)
    lcd_black_w = lcd_black.moved(nc_loc)
    lcd_brass_w = lcd_brass.moved(nc_loc)
    pir_pcb_w = pir_pcb.moved(nc_loc)
    pir_dome_w = pir_dome.moved(nc_loc)
    pir_jst_w = pir_jst.moved(nc_loc)

    # IRL Filament & Hardware Colors
    LIGHT_BLUE_PETG = (0.53, 0.76, 0.90, 1.0)
    GRAY_PETG       = (0.48, 0.50, 0.52, 1.0)
    DARK_GREEN_PETG = (0.11, 0.36, 0.27, 1.0)
    WHITE_PLA       = (0.94, 0.94, 0.93, 1.0)
    STEEL_SILVER    = (0.76, 0.78, 0.80, 1.0)
    MATTE_BLACK     = (0.14, 0.15, 0.17, 1.0)

    # Combine into an IRL-colored interactive GLB + STEP!
    asm = Compound(label="FoodWarden_Demo_Fridge_40x30x50cm_FINAL", children=[
        colored(cab, (0.86, 0.88, 0.90, 1.0), "DemoFridge_Body_40x30x50cm"),
        colored(door, (0.76, 0.80, 0.84, 0.55), "DemoFridge_Door_52.5cm_Plus2.5cmLip"),
        colored(hinges, (0.30, 0.32, 0.35, 1.0), "RightHand_Hinges"),
        colored(mag_catch, (0.85, 0.22, 0.20, 1.0), "LeftSide_Magnetic_Door_Catch"),
        colored(park_mat, (0.25, 0.78, 0.45, 0.35), "RightSide_Clearance_Zone_Min24cm"),
        colored(d_box, (0.82, 0.90, 0.96, 0.65), "NodeD_ControlBox_12x9x5cm"),
        colored(f_box, (0.95, 0.40, 0.35, 0.75), "NodeF_Internal_FridgeSensor"),
        # Node D — Pastel Light Blue PETG + Gray PETG Arm v2.2
        colored(p1a_w, LIGHT_BLUE_PETG, "NodeD_MotorBaseplate_LightBlue"),
        colored(p1b_w, LIGHT_BLUE_PETG, "NodeD_TopCap_LightBlue"),
        colored(arm_w, GRAY_PETG, "NodeD_LeverArm_v2_Gray_21.5cm"),
        colored(flange_w, STEEL_SILVER, "NodeD_CPT_6mm_SteelFlange"),
        colored(d_nuts_w, STEEL_SILVER, "NodeD_Stainless_M3_Locknuts"),
        colored(motor_w, (0.56, 0.58, 0.62, 1.0), "NodeD_JGY370_Motor"),
        colored(sw_w, MATTE_BLACK, "NodeD_LimitSwitch"),
        colored(bolt_w, STEEL_SILVER, "NodeD_M5_DropRoller"),
        colored(p3_w, LIGHT_BLUE_PETG, "NodeD_IR_Stand_LightBlue"),
        colored(ir_pcb_w, MATTE_BLACK, "NodeD_IR_TCRT5000"),
        colored(ir_mag_w, STEEL_SILVER, "NodeD_IR_Magnet"),
        # Node C — Dark Green PETG (Plate A) + White PLA (Plate B)
        colored(nc_base_w, DARK_GREEN_PETG, "NodeC_BaseFrame_DarkGreen_PETG"),
        colored(nc_lcd_cradle_w, DARK_GREEN_PETG, "NodeC_LCDCradle_DarkGreen_PETG"),
        colored(nc_leg_l_w, WHITE_PLA, "NodeC_LeftLeg_White_PLA"),
        colored(nc_leg_r_w, WHITE_PLA, "NodeC_RightLeg_White_PLA"),
        colored(nc_top_bar_w, WHITE_PLA, "NodeC_TopSensorBar_White_PLA"),
        colored(pitop_rim_w, (0.00, 0.66, 0.62, 1.0), "NodeC_Pitop4_TealRim"),
        colored(pitop_body_w, (0.18, 0.20, 0.22, 1.0), "NodeC_Pitop4_Body"),
        colored(lcd_pcb_w, (0.06, 0.28, 0.56, 1.0), "NodeC_5inch_LCD_BluePCB"),
        colored(lcd_glass_w, (0.08, 0.09, 0.11, 1.0), "NodeC_5inch_LCD_Glass"),
        colored(lcd_black_w, MATTE_BLACK, "NodeC_5inch_LCD_HeaderAndSwitch"),
        colored(lcd_brass_w, (0.82, 0.67, 0.26, 1.0), "NodeC_5inch_LCD_BrassStandoffs"),
        colored(nc_cam_w, MATTE_BLACK, "NodeC_Logitech_C270"),
        colored(pir_pcb_w, MATTE_BLACK, "NodeC_PIR_BlackPCB"),
        colored(pir_dome_w, (0.96, 0.97, 0.98, 0.94), "NodeC_PIR_WhiteDome"),
        colored(pir_jst_w, (0.90, 0.89, 0.85, 1.0), "NodeC_PIR_JSTPlug"),
        colored(nc_fasteners_w, STEEL_SILVER, "NodeC_12x_Stainless_M3_Fasteners"),
    ])

    glb_path = OUT_DIR / "demo_fridge_assembly.glb"
    step_path = OUT_DIR / "demo_fridge_assembly.step"
    export_gltf(asm, str(glb_path), binary=True)
    export_step(asm, str(step_path))
    print(f"Saved interactive GLB  -> {glb_path}")
    print(f"Saved CAD STEP         -> {step_path}")

    # Render updated 4-angle overview sheet with FINAL IRL models & colors!
    render_assembly(
        [
            (shape_to_trimesh(cab), "#d5d8dc", 0.95, "Demo Fridge Body (40x30x50 cm)"),
            (shape_to_trimesh(door), "#aeb6bf", 0.38, "Right-Hinged Door (+2.5 cm Top Lip)"),
            (shape_to_trimesh(hinges), "#2c3e50", 1.0, "Right-Hand Hinges"),
            (shape_to_trimesh(mag_catch), "#e74c3c", 1.0, "Left Magnetic Door Catch"),
            (shape_to_trimesh(park_mat), "#2ecc71", 0.45, "Right Park Zone (>= 24 cm clear)"),
            (shape_to_trimesh(d_box), "#85c1e9", 0.65, "Node D Control Box (12x9x5 cm)"),
            (shape_to_trimesh(f_box), "#ec7063", 0.85, "Node F Sensor (Inside)"),
            (shape_to_trimesh(Compound(children=[p1a_w, p1b_w, p3_w])), "#87c2e6", 1.0, "Node D Mounts & IR Stand (Light Blue PETG)"),
            (shape_to_trimesh(arm_w), "#7a7f85", 1.0, "Node D 21.5 cm Arm v2.2 (Gray PETG)"),
            (shape_to_trimesh(bolt_w), "#c2c7cc", 1.0, "M5x100 Drop Bolt + 625ZZ Wheel"),
            (shape_to_trimesh(Compound(children=[nc_base_w, nc_lcd_cradle_w])), "#1c5c45", 1.0, "Node C Base & LCD Cradle (Dark Green PETG)"),
            (shape_to_trimesh(Compound(children=[nc_leg_l_w, nc_leg_r_w, nc_top_bar_w])), "#f0f0ee", 1.0, "Node C Skeletal Legs & Top Bar (White PLA)"),
            (shape_to_trimesh(Compound(children=[pitop_body_w, lcd_glass_w, nc_cam_w])), "#24262b", 0.95, "Node C Hardware (Pi-top / LCD / C270 / PIR)"),
            (shape_to_trimesh(pir_dome_w), "#f7f9fa", 0.96, "DFRobot PIR Dome"),
        ],
        "FoodWarden Presentation-Day Demo Fridge (FINAL IRL Models & Colors!)",
        RENDER_DIR / "demo_fridge_overview.png",
        views=[
            ("Front-Right Hero View (Arm & Right-Hand Hinge)", 22, -52),
            ("Front-Left View (Final Node C, IR Sensor & Door Lip)", 22, -125),
            ("Top-Down Tabletop Footprint (Note >=24 cm Right Space!)", 88, -90),
            ("Right Side Profile (2.5 cm Lip vs Arm & IR Height)", 5, 0),
        ],
    )
    print(f"Saved overview render  -> {RENDER_DIR / 'demo_fridge_overview.png'}")


if __name__ == "__main__":
    main()
