export function taskEmptyState(x:{hasRead:boolean;settled:boolean;state:string;scope:'date'|'goal'|'all';filter:string}):{kind:'uncertain'|'loading'|'empty';title:string;detail:string};
export function goalReadPresentation(state:string,hasPrior:boolean):null|{kind:'loading'|'uncertain';title:string;detail:string};

export function goalStatusLabel(status?:string,stale?:boolean):string;
export function goalContextFresh(state:string,goal?:{id:string}):boolean;

export function linkedDraftBlock(goalId:string,rows:{id:string;status?:string}[]):string|null;
