import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const css=readFileSync(new URL('./app/style.css',import.meta.url),'utf8');
test('completion mark is a fixed 16px centered circle independent of touch hitbox',()=>{
 const rule=css.match(/\.task-check:before\{([^}]+)\}/)?.[1]||'';
 for(const term of ['width:16px','height:16px','box-sizing:border-box','border-radius:50%','inset:auto','top:50%','left:50%','transform:translate(-50%,-50%)'])assert.ok(rule.includes(term),term);
 assert.ok(!/\.day-body \.task-check:before\{[^}]*inset:/.test(css));
 assert.match(css,/\.task-area \.task-check,\.task-area \.star\{min-height:44px/);
});
