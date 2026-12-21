export type Routine={titles:string[];checks:Record<string,boolean[]>;setup?:boolean};
export function blankRoutine():Routine;
export function readRoutine(raw:string|null):Routine;
export function updateTitles(state:Routine,list:string[]):Routine;
export function setRoutineCheck(state:Routine,day:string,slot:number,value:boolean):Routine;

export const ROUTINE_IMPORT_KEY:string;
export function readShortReminderImport(raw:string|null):string[]|null;
