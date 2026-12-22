import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const page=readFileSync(new URL('./app/page.tsx',import.meta.url),'utf8');
test('goal read is initiated for verified account independently of tab navigation',()=>{
 const effect=page.slice(page.indexOf('if(goalRead.current'),page.indexOf('useEffect(()=>{if(!toast'));
 assert.match(effect,/\.goals\(\)/);
 assert.match(effect,/\[status,refreshTick,goalReadTick\]/);
 assert.doesNotMatch(effect,/\[status,view,/);
});
test('task preview only limits rendered rows, preserves all pending dates and explicit more',()=>{
 assert.match(page,/filteredTasks\.slice\(0,visibleTaskCount\)/);
 assert.match(page,/setVisibleTaskCount\(n=>n\+TASK_MORE_SIZE\)/);
 assert.match(page,/\['all','全部待办'\]/);
 assert.doesNotMatch(page,/接下来七天|接下来三十天/);
});
