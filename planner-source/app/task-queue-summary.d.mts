type TaskTiming={date:string,scheduledDate?:string,done?:boolean};
export function taskQueueSummary(tasks:TaskTiming[],today:string):{earlier:number,today:number,future:number,undated:number,invalid:number,nextDate:string,nextCount:number};
export function showTaskQueueSummary(state:{view:string,filter:string,tasksDate:string,tasksGoalId:string,hasRead:boolean,openCount:number,visibleCount:number}):boolean;
