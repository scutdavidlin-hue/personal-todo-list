export type CompletionFields={completedAt?:string;completedDate?:string};
export function completionFields(value:unknown):CompletionFields;
export function orderCompletedTasks<T extends CompletionFields & {done?:boolean}>(tasks:readonly T[]):Array<T & {completedDate:string}>;
