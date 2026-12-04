"""Render the saved final project without regenerating or overwriting its source."""
import bpy, sys, argparse
from pathlib import Path
root=Path(__file__).resolve().parent.parent
scene=bpy.context.scene
parser=argparse.ArgumentParser()
parser.add_argument('--rooms',default='mart,coffee,diner,bar,room')
args=parser.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
for name in args.rooms.split(','):
    scene.camera=bpy.data.objects['Camera '+name]
    scene.render.filepath=str(root/'验收/室内精修'/f'04-final-{name}.png')
    bpy.ops.render.render(write_still=True)
    print('FINAL_RENDER_READY',name,flush=True)
