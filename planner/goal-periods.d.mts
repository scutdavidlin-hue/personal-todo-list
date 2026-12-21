export const OTHER_GOALS: 'other';
export type GoalWindow = {years:string[]; months:string[]};
export function periodLabel(period:string):string;
export function goalWindow(today:string):GoalWindow;
export function storedGoalPeriod(row:{target_date?:string|null;target_month?:string|null;target_year?:number|string|null}):string;
export function goalPeriodPatch(period:string):{target_date:null; target_month:string|null; target_year:number|null};
export function groupGoals<T extends {period?:string}>(goals:T[], window:GoalWindow):{buckets:Map<string,T[]>; history:[string,T[]][]};

export function planMonthlyGoals<T extends {id?:string;period?:string;status?:string}>(goals:T[], window:GoalWindow):{current:string;next:string;monthly:{goal:T;kind:'planned'|'current'|'carry'}[];other:T[];history:[string,T[]][]};
