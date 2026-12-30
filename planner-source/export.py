"""Stage Next's static export under a Pages/Jekyll-compatible asset path."""
import subprocess, shutil, sys, hashlib, re
from pathlib import Path
source = Path(sys.argv[1]).resolve()
target = Path(sys.argv[2]).resolve()
assert (source / 'index.html').is_file() and (source / '_next/static').is_dir()
target.mkdir(parents=True, exist_ok=True)
bridge_name=re.search(r"cloud-bridge-[a-f0-9]{16}\.mjs", (Path(__file__).parent/'app/bridge-version.ts').read_text()).group()
bridge_data=(source/bridge_name).read_bytes()
assert bridge_name=='cloud-bridge-'+hashlib.sha256(bridge_data).hexdigest()[:16]+'.mjs'
for p in source.rglob('*'):
    if not p.is_file():
        continue
    rel = p.relative_to(source)
    if re.fullmatch(r'cloud-bridge-[0-9a-f]{16}\.mjs',str(rel)) and str(rel)!=bridge_name:
        continue
    if rel.parts[0] in {'_not-found', '404'} or p.name == '404.html':
        continue
    out = target.joinpath(*(('planner-assets', *rel.parts[1:]) if rel.parts[0] == '_next' else rel.parts))
    out.parent.mkdir(parents=True, exist_ok=True)
    if p.suffix in {'.html','.js','.css','.txt','.json'}:
        data = p.read_bytes().replace(b'/_next/', b'/planner-assets/')
        if rel == Path('index.html'):
            # Only reviewed local source goes into this inline script, never account data.
            here = Path(__file__).resolve().parent
            modules = ['app/calendar-days.mjs', 'early-date.mjs', 'early-calendar.js']
            js = '\n'.join((here/name).read_text().replace('export function ', 'function ') for name in modules)
            assert '</script' not in js.lower() and data.count(b'<!--local-calendar-->') == 1
            data = data.replace(b'<!--local-calendar-->', ('<script>(()=>{\n'+js+'\n})()</script>').encode(), 1)
            # Fetch the public module while Next hydrates; it still initializes after config and before auth.
            preload = ('<link fetchpriority="low" rel="modulepreload" href="/personal-todo-list/planner/'+bridge_name+'"/>').encode()
            # Let render-blocking styles and interactive scripts use the first connections.
            data = data.replace(b'<link rel="preload" as="image" href="/personal-todo-list/planner/paper-motif-v1.png"', b'<link fetchpriority="low" rel="preload" as="image" href="/personal-todo-list/planner/paper-motif-v1.png"', 1)
            data = data.replace(b'<head>', b'<head>' + preload + b'<link rel="preload" as="script" href="/personal-todo-list/runtime-config.js" fetchpriority="high"/>', 1)
            # Preserve full styling before hydration, but let the calendar paint without a CSS round trip.
            sheet = re.search(rb'<link rel="stylesheet" href="/personal-todo-list/planner/planner-assets/([^"]+)" data-precedence="next"/>',data)
            assert sheet and data.count(b'</dialog></div>') == 1
            css = subprocess.check_output(['node',here/'critical.cjs','-',source/'_next'/sheet[1].decode()],input=data)
            css += b'.calendar-layout{font-family:"PingFang SC" ,"Microsoft YaHei","Noto Sans CJK SC",system-ui,sans-serif}'
            assert css and b'</style' not in css.lower()
            preload_css = sheet[0].replace(b'rel="stylesheet"',b'rel="preload" as="style"').replace(b' data-precedence="next"',b'')
            data = data.replace(sheet[0],preload_css+b'<style>'+css+b'</style>',1)
            data = data.replace(b'</dialog></div>',b'</dialog></div>'+sheet[0],1)
        out.write_bytes(data)
    else:
        shutil.copyfile(p, out)

# Preserve immutable bridge URLs for still-open installed clients; stable bridge remains for old shells.
(target/bridge_name).write_bytes(bridge_data)
