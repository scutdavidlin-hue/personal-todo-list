"""Stage Next's static export under a Pages/Jekyll-compatible asset path."""
import shutil, sys, hashlib
from pathlib import Path
source = Path(sys.argv[1]).resolve()
target = Path(sys.argv[2]).resolve()
assert (source / 'index.html').is_file() and (source / '_next/static').is_dir()
target.mkdir(parents=True, exist_ok=True)
bridge_data=(source/'cloud-bridge.mjs').read_bytes()
bridge_name='cloud-bridge-'+hashlib.sha256(bridge_data).hexdigest()[:16]+'.mjs'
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
            # Only reviewed local source goes into this inline script, never account data.
            here = Path(__file__).resolve().parent
            modules = ['app/calendar-days.mjs', 'app/planner-date.mjs', 'early-calendar.js']
            js = '\n'.join((here/name).read_text().replace('export function ', 'function ') for name in modules)
            assert '</script' not in js.lower() and data.count(b'<!--local-calendar-->') == 1
            data = data.replace(b'<!--local-calendar-->', ('<script>(()=>{\n'+js+'\n})()</script>').encode(), 1)
            # Fetch the public module while Next hydrates; it still initializes after config and before auth.
            preload = ('<link fetchpriority="low" rel="modulepreload" href="/personal-todo-list/planner/'+bridge_name+'"/>').encode()
            dependencies = b"".join(('<link fetchpriority="low" rel="modulepreload" href="/personal-todo-list/' + dep + '"/>').encode() for dep in ("planner/follow-up-core.mjs","planner/goal-periods.mjs","planner/task-editor-core.mjs","src/calendar-view.js","src/cloud-client.js","src/core.js","src/goals.js"))
            # Let render-blocking styles and interactive scripts use the first connections.
            data = data.replace(b'<link rel="preload" as="image" href="/personal-todo-list/planner/paper-motif-v1.png"', b'<link fetchpriority="low" rel="preload" as="image" href="/personal-todo-list/planner/paper-motif-v1.png"', 1)
            data = data.replace(b'<head>', b'<head>' + preload, 1)
            data = data.replace(b"</head>", dependencies + b"</head>", 1)
        out.write_bytes(data)
    else:
        shutil.copyfile(p, out)

# Preserve immutable bridge URLs for still-open installed clients; stable bridge remains for old shells.
(target/bridge_name).write_bytes(bridge_data)
