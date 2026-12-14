"""Stage Next's static export under a Pages/Jekyll-compatible asset path."""
import shutil, sys
from pathlib import Path
source = Path(sys.argv[1]).resolve()
target = Path(sys.argv[2]).resolve()
assert (source / 'index.html').is_file() and (source / '_next/static').is_dir()
target.mkdir(parents=True, exist_ok=True)
for p in source.rglob('*'):
    if not p.is_file():
        continue
    rel = p.relative_to(source)
    if rel.parts[0] in {'_not-found', '404'} or p.name == '404.html':
        continue
    out = target.joinpath(*(('planner-assets', *rel.parts[1:]) if rel.parts[0] == '_next' else rel.parts))
    out.parent.mkdir(parents=True, exist_ok=True)
    if p.suffix in {'.html','.js','.css','.txt','.json'}:
        data = p.read_bytes().replace(b'/_next/', b'/planner-assets/')
        if rel == Path('index.html'):
            # Fetch the public module while Next hydrates; it still initializes after config and before auth.
            preload = b'<link rel="modulepreload" href="/personal-todo-list/planner/cloud-bridge.mjs"/>'
            data = data.replace(b'<head>', b'<head>' + preload, 1)
        out.write_bytes(data)
    else:
        shutil.copyfile(p, out)
