import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from studio import *

if len(ARGS)<2: raise ValueError('Provide absolute decoded model folder, then asset name.')
name=ARGS[1]
init()
exec(compile((Path(__file__).parent/(name+'.py')).read_text(encoding='utf8'),name+'.py','exec'))
