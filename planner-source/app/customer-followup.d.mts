export type CustomerFollowup={id:string,name:string,source:string,progress:string,next:string,date:string,priority:string,status:string,history?:import("./follow-board.mjs").HistoryEntry[]};
export const priorities:Record<string,string>;
export const statuses:Record<string,string>;
export function countOrder(a:{id:string,name:string},b:{id:string,name:string},drafts:Record<string,CustomerFollowup>):number;
export function parseFollowups(raw:string|null):Record<string,CustomerFollowup>;
