export type MonthEntry={title:string;dates:string[]};
export function familyTitle(value:string):string;
export function monthNotes(month:string,today:string,entries?:MonthEntry[]):{terms:{date:string;title:string;note:string}[];family:{date:string;title:string}[]};
export function seasonPostcard(term:string):{scene:string;fact:string};
