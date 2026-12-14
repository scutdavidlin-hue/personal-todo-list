export type ChannelEntry={row:number;background:string;region:string;level:string;type:string;stage:string;progress:string;next:string;note:string;priority:string};
export type ClientEntry={row:number;source:string;original:string;sources:string[];links:{id:string;kinds:string[]}[];stage:string;projects:string;projectStage:string;projectNote:string;size:string;progress:string;next:string;contact:string;region:string;note:string;priority:string};
export type Ledger={version:1;channels:{id:string;name:string;entries:ChannelEntry[]}[];customers:{id:string;name:string;entries:ClientEntry[];channelIds:string[]}[]};
export function parseWorkbook(input:ArrayBuffer):Promise<Ledger>;
