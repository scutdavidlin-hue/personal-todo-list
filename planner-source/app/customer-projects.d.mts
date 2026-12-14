export type ProjectMarks=Record<string,Partial<Record<string,boolean>>>;
export const projectGroups:{title:string;items:[string,string][]}[];
export function isCooperative(status:string|undefined,stages:string[]):boolean;
export function parseProjects(raw:string|null):ProjectMarks;
export function getMark(rows:ProjectMarks,customer:string,id:string):{checked:boolean;initial:boolean};
export function setMark(rows:ProjectMarks,customer:string,id:string,checked:boolean):ProjectMarks;
