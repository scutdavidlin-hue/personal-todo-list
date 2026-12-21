import {lunarDayInfo} from './calendar-days.mjs';

const termNotes={
 立春:'春天在节气上从这里开始。可以挑个暖和的午后，陪家人出去走走。',
 雨水:'春天雨水渐多。出门顺手带把伞，也给阳台看看有没有新芽。',
 惊蛰:'天气转暖，虫鸣和新芽多了起来。散步时可以和孩子找找春天的动静。',
 春分:'白天和夜晚大致一样长。适合找个公园，和家人晒晒春光。',
 清明:'清明既是节气，也是祭扫、踏青的传统时节。和家人记一件旧事也很好。',
 谷雨:'谷雨是春天最后一个节气。雨水帮庄稼生长，在家种盆小菜也应景。',
 立夏:'节气上入夏，晚饭后天还亮。可以把家里的散步安排到傍晚。',
 小满:'小满的“满”是渐满，还不到收成时。可以和孩子聊聊一粒麦子怎么长大。',
 芒种:'“芒”指麦芒，这个时节常说忙收忙种。带孩子认一认稻、麦也很有意思。',
 夏至:'北半球这天白昼最长。把户外活动放到傍晚，正好一起看晚霞。',
 小暑:'暑气开始上来。给外出的家人准备好水，午后不必赶着出门。',
 大暑:'到了夏天的炎热时节。最晒时在家玩个小游戏，天凉一点再出门。',
 立秋:'节气上入秋，广州未必立刻转凉。看实际天气，再决定给孩子穿什么。',
 处暑:'“处暑”的意思是暑气开始退去。天气合适的话，可以恢复早晚散步。',
 白露:'夜里变凉，清晨的草叶更容易见露。带孩子看看露珠，就是一节自然课。',
 秋分:'昼夜再次大致等长。傍晚变短了，可以早点吃饭，再陪家人走一圈。',
 寒露:'露水带着凉意。早出晚归时可带一件薄外套。',
 霜降:'霜降是秋天最后一个节气，不等于广州当天会下霜。看看预报再决定穿衣。',
 立冬:'节气上入冬。找个周末把家里的薄被和外套翻出来，顺手整理一下。',
 小雪:'小雪是节气名，不是当地降雪预报。可以趁晴天晒晒被子。',
 大雪:'大雪说的是冬意渐深，不是广州会下雪。早晚出门多带一件外套，回家煮碗热汤也应景。',
 冬至:'广府有“冬大过年”的说法。和家人吃顿团圆饭，煮一小碗汤圆，图个团圆。',
 小寒:'小寒到了，早晚更容易觉得冷。出门前多看一眼温度，给家人备件外套。',
 大寒:'大寒是最后一个节气。离春天近了，可以和家人慢慢商量过年的安排。',
};
const familyLead=/^(?:(?:家庭|家人)[：:]\s*|(?:我和)?(?:妈妈|爸爸|母亲|父亲|爷爷|奶奶|外婆|外公|姥姥|姥爷|岳母|岳父|老婆|妻子|老公|丈夫|女儿|儿子|宝宝|孩子|姐姐|哥哥|妹妹|弟弟)(?=[的\s：:生日诞纪]))/;
const work=/客户|公司|同事|项目|部门|团队|员工|上市|品牌|开业|会议|工作|股东|发布会/;
const action=/提醒|购买|买|准备|安排|预订|预约|策划|礼物|蛋糕|派对|聚会|庆祝|参加/;
export function familyTitle(value){
 const t=String(value||'').trim().replace(/[🎂🎉🎊💐🎁🎈]/gu,'').trim();
 if(!t||t.length>40||work.test(t)||action.test(t)||!/(?:生日|诞辰|纪念日|周年纪念)$/.test(t))return '';
 if(!familyLead.test(t)&&!/^(?:我们|我俩)?(?:结婚|领证)纪念日$/.test(t))return '';
 return t.replace(/^(?:家庭|家人)[：:]\s*/,'');
}
export function monthNotes(month,today,entries=[]){
 const [year,number]=String(month).split('-').map(Number);
 if(!/^\d{4}-(?:0[1-9]|1[0-2])$/.test(month))return {terms:[],family:[]};
 const days=new Date(Date.UTC(year,number,0)).getUTCDate(), terms=[];
 for(let d=1;d<=days;d++){
  const date=month+'-'+String(d).padStart(2,'0'), term=lunarDayInfo(date).term;
  if(term)terms.push({date,title:term,note:termNotes[term]||''});
 }
 const hits=new Map();
 for(const e of entries){
  const title=familyTitle(e.title);
  if(!title)continue;
  for(const date of e.dates||[])if(date.startsWith(month+'-')&&/^\d{4}-\d\d-\d\d$/.test(date)&&Number(date.slice(-2))>=1&&Number(date.slice(-2))<=days)hits.set(date+'\0'+title,{date,title});
 }
 const family=[...hits.values()].sort((a,b)=>Number(a.date<today)-Number(b.date<today)||a.date.localeCompare(b.date)||a.title.localeCompare(b.title));
 return {terms,family};
}

// Hong Kong Observatory longitude table: https://www.hko.gov.hk/sc/gts/time/24solarterms.htm
const solarOrder=Object.keys(termNotes);
const highlights={
 大雪:'按节气算，大雪进入了仲冬。',
 冬至:'冬至这天，广州的白昼是一年中最短的。',
 春分:'春分时，太阳直射赤道附近。',
 秋分:'秋分过后，北半球夜晚逐渐比白天长。',
 夏至:'夏至过后，广州的白昼开始慢慢变短。',
};
export function seasonPostcard(term){
 const index=solarOrder.indexOf(term);
 if(index<0)return {scene:'winter',fact:'二十四节气每隔约半个月交替。'};
 const scene=term==='大雪'?'snow':term==='冬至'?'bowl':['spring','summer','autumn','winter'][Math.floor(index/6)];
 return {scene,fact:highlights[term]||'这个节气，太阳到达黄经 '+((315+index*15)%360)+'°。'};
}
