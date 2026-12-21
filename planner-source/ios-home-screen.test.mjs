import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';

const file = (name) => readFileSync(new URL(name, import.meta.url), 'utf8');
test('the shared phone header supplies the installed WebKit status bar with an opaque sticky top edge', () => {
 const css = file('./app/style.css');
 assert.match(css, /@media\(max-width:680px\) and \(display-mode:standalone\)\{(?:(?!@media)[\s\S])*?\.shell \.workspace \.top\{position:sticky;top:0;z-index:1;background-color:#fffdf1\}/);
 assert.match(css, /height:46px;padding:env\(safe-area-inset-top,0px\) 13px 0;background:#fffdf1;filter:none/);
 const metadata = file('./app/layout.tsx');
 assert.doesNotMatch(metadata, /statusBarStyle:\s*['"]black-translucent/);
 const manifest = JSON.parse(file('./public/manifest.webmanifest'));
 assert.equal(manifest.display, 'standalone');
 assert.equal(manifest.start_url, '/personal-todo-list/planner/');
});
