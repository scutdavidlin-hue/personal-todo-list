type Form={id?:string;title:string;originalTitle?:string;note:string;originalNote?:string;date:string;originalDate?:string};
export const TASK_TITLE_LIMIT:number;
export function normalizeTitle(text:unknown):string;
export function titleLength(text:unknown):number;
export function splitTitleOverflow(value:unknown):{head:string;tail:string};
export function taskChanges(task:Form):{title?:string;notes?:string;due?:string|null};
export function canSaveTitle(task:Form):boolean;
