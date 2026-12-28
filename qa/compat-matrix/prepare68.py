"""Add the isolated candidate public-program tree to the already verified matrix."""
from pathlib import Path
import shutil,json,hashlib,os
HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[1]
TEMP=Path(os.environ.get('POS_MATRIX_ROOT','/tmp/pos-release-matrix-20261229'))
dest=TEMP/'front68';dest.mkdir(parents=True,exist_ok=True)
for name in ('planner','src','sw.js','planner-entry.js','index.html','today.html','manifest.webmanifest'):
 p=ROOT/name;target=dest/name
 if p.is_dir():shutil.copytree(p,target,dirs_exist_ok=True)
 else:shutil.copyfile(p,target)
assert not (dest/'runtime-config.js').exists()
p=HERE/'PROGRAM-SHA256.json';data=json.loads(p.read_text())
data['68']={'source':'isolated candidate compiled exact public assets','program_files':{str(x.relative_to(dest)):hashlib.sha256(x.read_bytes()).hexdigest() for x in sorted(dest.rglob('*')) if x.is_file()}}
p.write_text(json.dumps(data,indent=2))
