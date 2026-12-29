"""Stage Next's static export under a Pages/Jekyll-compatible asset path."""
import shutil, sys, hashlib, json, re
from pathlib import Path
source = Path(sys.argv[1]).resolve()
target = Path(sys.argv[2]).resolve()
assert (source / 'index.html').is_file() and (source / '_next/static').is_dir()
target.mkdir(parents=True, exist_ok=True)
manifest=json.loads((source/'bridge-manifest.json').read_text())
bridge_name=manifest['bridge']
assert re.fullmatch(r'cloud-bridge-[a-f0-9]{16}\.mjs',bridge_name)
bridge_data=(source/bridge_name).read_bytes()
assert hashlib.sha256(bridge_data).hexdigest()==manifest['bridgeSha256']
assert bridge_name=='cloud-bridge-'+manifest['bridgeSha256'][:16]+'.mjs'
assert re.fullmatch(r'bridge-assets/[a-f0-9]{16}',manifest['depsRoot'])
for name,sha in manifest['files'].items():
    assert re.fullmatch(r'[a-z-]+\.(?:m?js)',name)
    assert hashlib.sha256((source/manifest['depsRoot']/name).read_bytes()).hexdigest()==sha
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
            preload = ('<link rel="modulepreload" href="/personal-todo-list/planner/'+bridge_name+'"/>').encode()
            data = data.replace(b'<head>', b'<head>' + preload, 1)
        out.write_bytes(data)
    else:
        shutil.copyfile(p, out)

# Preserve prior immutable program assets in target. Verify this entire closure
# byte-by-byte after export; the old stable entry is intentionally separate.
assert (target/bridge_name).read_bytes()==bridge_data
for name,sha in manifest['files'].items():
    assert hashlib.sha256((target/manifest['depsRoot']/name).read_bytes()).hexdigest()==sha
