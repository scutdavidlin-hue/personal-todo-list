import {orderCompletedTasks} from './completed-task-order.mjs';
export function indexGoalTasks(tasks){
 const result=new Map();
 for(const task of tasks){if(typeof task.goal!=='string'||!task.goal)continue;const old=result.get(task.goal)||[];old.push(task);result.set(task.goal,old)}
 return result;
}
export function goalRelationUncertain(goalId,{tasks=[],newSave,editSave,followUpSave,completionCheck,pendingToggle,linkCheck}={}){
 if(linkCheck?.goalId===goalId)return true;
 if([newSave,editSave,followUpSave].some(v=>v&&(v.draft.goal===goalId||tasks.some(t=>t.id===v.draft.id&&t.goal===goalId))))return true;
 return [completionCheck,pendingToggle].some(v=>v&&(!tasks.some(t=>t.id===v.id)||tasks.some(t=>t.id===v.id&&t.goal===goalId)));
}
export function goalTaskSummary(goalId,index,readState,uncertain=false){
 const rows=index.get(goalId)||[];
 const pending=rows.filter(t=>!t.done).sort((a,b)=>(a.scheduledDate||a.date||'9999').localeCompare(b.scheduledDate||b.date||'9999')||(a.time||'99').localeCompare(b.time||'99'));
 return {pending,completed:orderCompletedTasks(rows),settled:readState==='任务已同步'&&!uncertain,readAny:rows.length>0||readState==='任务已同步'};
}
export function goalStepKind(goal,summary,linkCheck,goalFresh=true){
 if(linkCheck?.goalId===goal.id)return 'review';
 if(summary.pending.length>1)return 'many';
 if(summary.pending.length===1)return 'one';
 if(!summary.settled||!goalFresh)return 'hold';
 if(goal.next&&summary.completed.some(t=>t.title.trim()===goal.next.trim()))return 'repeat';
 return 'new';
}
// A saved canonical task with missing context is not a failed create request.
export function goalLinkReadback(rows,linkCheck){
 const task=rows.find(t=>t.id===linkCheck.id);
 if(!task)return {verified:false,message:'本次未读到原任务；关联仍待核对，请勿重复新建'};
 if(task.goal===linkCheck.goalId)return {verified:true,message:'已回读确认原任务的目标关联'};
 return {verified:false,message:'已核对原任务；目标关联尚未确认，请勿重复新建'};
}
