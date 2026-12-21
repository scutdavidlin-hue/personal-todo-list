export function toggleGoalPin(pinnedId:string,id:string):string;
export function orderPinnedGoals<T extends {id:string}>(goals:T[],pinnedId:string):T[];
