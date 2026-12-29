"""Rehydrate program-only baseline files from exact already-fetched Git refs."""
from pathlib import Path
import subprocess,json,hashlib,os
HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[1]
TEMP=Path(os.environ.get('POS_MATRIX_ROOT','/tmp/pos-release-matrix-20261229'))
manifest=json.loads((HERE/'PROGRAM-SHA256.json').read_text())
commits={'65':'be84e1dd41184f6f3238ada95677ab9ec597a064','66':'f6faa8c2abccf3eb763079f43d648eabf4b763b8','67':'44e61644acfea8652affe9e9351d85215117eab3'}
def materialize(commit,folder,paths,key):
 # No credentials or external network in this script. Fetch precise refs in
 # the verified checkout beforehand if needed.
 subprocess.run(['git','cat-file','-e',commit+'^{commit}'],cwd=ROOT,check=True)
 folder.mkdir(parents=True,exist_ok=True)
 command=subprocess.Popen(['git','archive',commit,*paths],cwd=ROOT,stdout=subprocess.PIPE)
 subprocess.run(['tar','-xf','-','-C',str(folder)],stdin=command.stdout,check=True);command.stdout.close();assert command.wait()==0
 for rel,h in manifest[key]['program_files'].items():
  assert hashlib.sha256((folder/rel).read_bytes()).hexdigest()==h,(key,rel)
for v,sha in commits.items():materialize(sha,TEMP/('front'+v),['planner','src','sw.js','planner-entry.js','index.html','today.html','manifest.webmanifest'],v)
for kind,v in [('old','65'),('new','67')]:
 materialize(commits[v],TEMP/('edge-'+kind),['supabase/functions/google-tasks/index.ts','supabase/functions/_shared','package.json'],'edge-'+kind)
