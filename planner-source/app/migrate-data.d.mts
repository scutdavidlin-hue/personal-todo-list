export type Backup={format:'channel-client-backup',version:1,records:Record<string,unknown>};
export type Counts={contacts:number,channels:number,customers:number,focus:number};
export function validateBackup(value:unknown):Backup;
export function makeBackup(storage:Storage,account:string):Backup;
export function counts(value:Backup):Counts;
export function restoreBackup(storage:Storage,account:string,input:unknown):Counts;
