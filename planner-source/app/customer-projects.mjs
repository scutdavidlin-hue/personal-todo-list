export const projectGroups=[
 {title:'重点人群',items:[['poverty','脱贫人口'],['unemployed','登记失业人员'],['disability','残疾人员'],['veterans','退役军人']]},
 {title:'残疾人就业与残保金',items:[['realHiring','残疾人真实招聘'],['levyScreen','残保金 · 存量筛查']]},
 {title:'研发',items:[['rdDeduction','研发费用加计扣除']]}
];
const ids=new Set(projectGroups.flatMap(g=>g.items.map(x=>x[0])));
const evidence=new Set(['已合作','合作中','已确认合作','已达成合作']);
export function isCooperative(status,stages){
 return status==='won'||stages.some(x=>evidence.has(String(x||'').normalize('NFKC').trim()));
}
export function parseProjects(raw){
 const value=JSON.parse(raw||'{}');
 if(!value||Object.getPrototypeOf(value)!==Object.prototype)throw Error('invalid checklist');
 for(const marks of Object.values(value)){
  if(!marks||Object.getPrototypeOf(marks)!==Object.prototype||Object.entries(marks).some(([k,b])=>!ids.has(k)||typeof b!=='boolean'))throw Error('invalid checklist');
 }
 return value;
}
export function getMark(rows,customer,id){
 const value=Object.hasOwn(rows,customer)?rows[customer]?.[id]:undefined;
 return {checked:value??(id==='poverty'),initial:value===undefined};
}
export function setMark(rows,customer,id,checked){
 if(!customer||!ids.has(id)||typeof checked!=='boolean')throw Error('invalid mark');
 return {...rows,[customer]:{...(Object.hasOwn(rows,customer)?rows[customer]:{}),[id]:checked}};
}
