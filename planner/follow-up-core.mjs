const marker = /(?:^|\n\n)上一步记录（Personal OS）\n任务编号：([A-Za-z0-9_-]{1,256})\n原任务：([^\n]+)\n状态：([^\n]+)\n记录：([\s\S]*)$/;
const text = v => String(v || '').trim();
const clip = (v,n) => Array.from(text(v)).slice(0,n).join('');
const cleanId = v => /^[A-Za-z0-9_-]{1,256}$/.test(v || '') ? v : '';
export function splitFollowUpNote(value) {
 const raw=text(value), m=marker.exec(raw);
 if(!m)return {note:raw,previous:null};
 return {note:raw.slice(0,m.index),previous:{id:m[1],title:m[2],status:m[3],note:m[4],stored:raw.slice(m.index).trimStart()}};
}
export function notesWithPrevious(note, previous) {
 const own=text(note);
 if(!previous?.stored)return own;
 if(own.length+previous.stored.length+2>7700)throw new Error('备注太长，请缩短后再保存。已有的上一步记录不会丢。');
 return [own,previous.stored].filter(Boolean).join('\n\n');
}
export function snapshotPrevious(task) {
 const id=cleanId(task.id);
 if(!id)throw new Error('没有找到可关联的原任务，请刷新后重试。');
 const title=clip(task.title,350).replace(/\s+/g,' ');
 const status=task.done ? ('已完成'+(task.completedDate ? ' · '+task.completedDate:'')) : '安排下一步时尚未完成';
 const note=clip(task.note,650);
 const memo=note+(Array.from(text(task.note)).length>650?'…（完整内容见原任务）':'');
 return {id,title,status,note:memo,stored:'上一步记录（Personal OS）\n任务编号：'+id+'\n原任务：'+title+'\n状态：'+status+'\n记录：'+(memo||'无备注')};
}
export function validFollowUpDate(value) {
 if(!/^\d{4}-\d{2}-\d{2}$/.test(value||''))return false;
 const ms=Date.parse(value+'T00:00:00Z');
 return Number.isFinite(ms)&&new Date(ms).toISOString().slice(0,10)===value;
}
