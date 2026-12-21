export function toggleGoalPin(pinnedId,id){
 if(typeof id!=='string'||!id)return pinnedId;
 return pinnedId===id?'':id;
}
export function orderPinnedGoals(goals,pinnedId){
 const i=pinnedId?goals.findIndex(g=>g.id===pinnedId):-1;
 return i>0?[goals[i],...goals.slice(0,i),...goals.slice(i+1)]:goals;
}
