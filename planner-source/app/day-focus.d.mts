type DayTask={id:string,date:string,scheduledDate?:string,originalDate?:string,time?:string,done?:boolean};
type DayEvent={id:string,days:string[],time:string,projected:boolean};
type PendingWrite={draft:DayTask};
export function dayHasUnverifiedWrite(day:string,state?:{newSave?:PendingWrite|null,editSave?:PendingWrite|null,followUpSave?:PendingWrite|null,completionCheck?:{id:string,date:string}|null,pendingToggle?:{id:string}|null,tasks?:DayTask[]}):boolean;
export function dayFocus<T extends DayTask,E extends DayEvent>(day:string,tasks:T[],events:E[],tasksSettled:boolean,calendarSettled:boolean):{pending:T[],completed:T[],events:E[],tasksSettled:boolean,calendarSettled:boolean};
