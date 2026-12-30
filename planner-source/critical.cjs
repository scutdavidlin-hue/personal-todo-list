// Keep rules for server HTML and calendar controls generated before hydration.
// Excluded classes inside :not() need not be present for a selector to apply.
const postcss=require('postcss'),fs=require('fs')
const [file,sheet]=process.argv.slice(2)
const html=fs.readFileSync(file==='-'?0:file,'utf8')
const keep=new Set([...html.split('</dialog>')[0].matchAll(/ class="([^"]+)"/g)].flatMap(m=>m[1].split(' ')))
for(const c of 'cal-kicker calendar-card calendar-controls calendar-grid dates weekday calendar-toolbar date-lunar date-number date-tags day-focus day-focus-caution segments solar-term week-only anchor outside'.split(' '))keep.add(c)
const root=postcss.parse(fs.readFileSync(sheet,'utf8'))
root.walkRules(rule=>{
 const selectors=rule.selectors.filter(s=>[...s.replace(/:not[(][^)]*[)]/g,'').matchAll(/\.([a-zA-Z_][-\w]*)/g)].every(m=>keep.has(m[1])))
 if(!selectors.length)rule.remove()
 else rule.selectors=selectors
})
root.walkAtRules(r=>{if(!r.nodes?.length)r.remove()})
const css=root.toString()
if(/<\/style|@import/i.test(css))throw Error('unexpected CSS')
process.stdout.write(css)
