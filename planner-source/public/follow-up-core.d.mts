export type Previous = {id:string;title:string;status:string;note:string;stored:string};
export function splitFollowUpNote(value:unknown):{note:string;previous:Previous|null};
export function notesWithPrevious(note:unknown,previous?:Previous|null):string;
export function snapshotPrevious(task:{id:string;title:string;note:string;done?:boolean;completedDate?:string}):Previous;
export function validFollowUpDate(value:unknown):boolean;
