type Task={date:string,scheduledDate?:string,done?:boolean};
export type DateWaypoint={date:string,kind:'prior'|'next'|'later',count:number,daysAway:number};
export function dateWaypoints(tasks:Task[],selectedDate:string,settled:boolean):{settled:boolean,points:DateWaypoint[],undated:number,invalid:number,otherCount:number};
export function showDateWaypoints(state:{view:string,tasksDate:string,tasksGoalId:string,hasRead:boolean,recordCount:number,visibleCount:number,eventCount:number}):boolean;
