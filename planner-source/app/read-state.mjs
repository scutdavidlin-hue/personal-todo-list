export function taskEmptyState({hasRead,settled,state,scope,filter}){
 if(!hasRead)return state.includes('未能')?{kind:'uncertain',title:'暂未读到任务',detail:'请刷新核对，不代表没有任务。'}:{kind:'loading',title:'正在同步任务…',detail:'等资料读完再确认。'};
 if(!settled)return {kind:'uncertain',title:'任务尚未核对完整',detail:'当前没有已读记录；请刷新，不代表没有任务。'};
 const title=scope==='date'?'这一天没有任务':scope==='goal'?'此目标暂无关联任务':({star:'暂无星标待办',unscheduled:'暂无未定日期待办',done:'暂无已完成任务',all:'没有待办任务'}[filter]||'没有待办任务');
 return {kind:'empty',title,detail:scope==='date'?'可返回日历查看其他日期。':scope==='goal'?'可以返回长期目标。':'新记录随时能放进来。'};
}
export function goalReadPresentation(state,hasPrior){
 if(!state)return null;
 if(state.startsWith('正在'))return {kind:'loading',title:'正在同步目标…',detail:hasPrior?'暂显示上次读取的记录。':'读完后再显示目标。'};
 return {kind:'uncertain',title:'目标暂未同步',detail:hasPrior?'保留上次读取的记录，点刷新核对。':'尚不能确认有没有目标，点刷新重试。'};
}

export function goalStatusLabel(status,stale=false){
 const label=({Active:'进行中',Completed:'已完成',Paused:'已暂停',Thinking:'构思中',Planning:'计划中'})[status]||'状态待核';
 return stale?'上次状态 · '+label:label;
}
export function goalContextFresh(state,goal){return state===''&&Boolean(goal?.id)}
export function linkedDraftBlock(goalId,rows){
 const goal=rows.find(g=>g.id===goalId);
 if(!goal)return '未找到关联目标，可能已归档。原草稿仍保留，未创建任务。';
 if(goal.status==='Completed')return '目标已完成，暂不新增关联任务。原草稿仍保留。';
 return null;
}
