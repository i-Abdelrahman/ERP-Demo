export const plans={asas:{name:'أساس',price:2500,days:10,warranty:45,monthly:300,level:1},pro:{name:'احتراف',price:3700,days:20,warranty:75,monthly:200,level:2},premium:{name:'ريادة',price:4500,days:25,warranty:90,monthly:100,level:3}};
export const seed=()=>({items:[{id:1,name:'أسود مط 9005',stock:120,cost:100,price:145,unit:'كجم'},{id:2,name:'أبيض 9016',stock:85,cost:110,price:155,unit:'كجم'},{id:3,name:'رمادي 7035',stock:12,cost:95,price:140,unit:'كجم'}],tx:[],people:[],expenses:[]});
export function trade(s,t){assertOpen(s);const i=s.items.find(x=>x.id===t.id);if(!i||!['sale','buy'].includes(t.type)||!Number.isFinite(t.qty)||t.qty<=0||!Number.isFinite(t.price)||t.price<0||!Number.isFinite(t.paid)||t.paid<0||t.paid>t.qty*t.price||t.type==='sale'&&t.qty>i.stock)throw Error('راجع الكمية والسعر والرصيد');const cost=i.cost;if(t.type==='buy'){i.cost=(i.stock*i.cost+t.qty*t.price)/(i.stock+t.qty);i.stock+=t.qty}else i.stock-=t.qty;s.tx.push({...t,cost,name:i.name,total:t.qty*t.price,ref:Math.max(Date.now(),...s.tx.map(x=>x.ref+1)),date:new Date().toISOString()});}
export function totals(s){const sales=s.tx.filter(t=>t.type==='sale');const sum=(a,f)=>a.reduce((n,x)=>n+f(x),0);return {sales:sum(sales,t=>t.total),profit:sum(sales,t=>t.total-(t.qty-(t.returned||0))*t.cost)-sum(s.expenses,e=>e.amount),stock:sum(s.items,i=>i.stock),debt:sum(sales,t=>t.total-t.paid),expenses:sum(s.expenses,e=>e.amount)}}

export function adjust(s,id,qty){assertOpen(s);const i=s.items.find(x=>x.id===id);if(!i||!Number.isFinite(qty)||qty<0)throw Error('رصيد غير صالح');(s.audit??=[]).push({type:'جرد',id,before:i.stock,after:qty,date:new Date().toISOString()});i.stock=qty}
export function returnTrade(s,ref,qty){assertOpen(s);const t=s.tx.find(x=>x.ref===ref),i=t&&s.items.find(x=>x.id===t.id);if(!i||!Number.isFinite(qty)||qty<=0||qty>t.qty-(t.returned||0)||t.type==='buy'&&qty>i.stock)throw Error('كمية مرتجع غير صالحة');assertOpen(s,t.date);const value=qty*t.price;if(t.type==='sale'){i.cost=(i.stock*i.cost+qty*t.cost)/(i.stock+qty);i.stock+=qty}else{i.stock-=qty}t.returned=(t.returned||0)+qty;t.total-=value;t.refund=(t.refund||0)+Math.max(0,t.paid-t.total);t.paid=Math.min(t.paid,t.total);(s.audit??=[]).push({type:'مرتجع',ref,qty,date:new Date().toISOString()})}

export function invoice(s,{type,party,lines,paid=0}){if(!party?.trim()||!Array.isArray(lines)||!lines.length||!Number.isFinite(paid)||paid<0)throw Error('راجع الفاتورة');const total=lines.reduce((a,l)=>a+l.qty*l.price,0);if(!Number.isFinite(total)||paid>total)throw Error('راجع المدفوع');const d=structuredClone(s);let remaining=paid;const invoiceId=crypto.randomUUID();for(const l of lines){const payment=Math.min(remaining,l.qty*l.price);trade(d,{...l,type,party,paid:payment,invoiceId});remaining-=payment}Object.assign(s,d);return invoiceId}
export function documentCreate(s,{kind,party,lines}){if(!['quote','order'].includes(kind)||!party?.trim()||!lines.length||lines.some(l=>!s.items.some(i=>i.id===l.id)||!Number.isFinite(l.qty)||l.qty<=0||!Number.isFinite(l.price)||l.price<0))throw Error('راجع المستند');const doc={id:crypto.randomUUID(),kind,party,lines:structuredClone(lines),status:'open',date:new Date().toISOString()};(s.documents??=[]).push(doc);return doc.id}
export function documentAdvance(s,id){const d=structuredClone(s),doc=d.documents?.find(x=>x.id===id);if(!doc||doc.status!=='open')throw Error('المستند غير متاح');if(doc.kind==='quote'){doc.next=documentCreate(d,{...doc,kind:'order'})}else{doc.next=invoice(d,{type:'sale',party:doc.party,lines:doc.lines,paid:0})}const current=d.documents.find(x=>x.id===id);current.next=doc.next;current.status='converted';Object.assign(s,d)}

// All financial controls in this demo are local to the browser.
export const businessDate=()=>new Date().toISOString().slice(0,10);
export function assertOpen(s,date=businessDate()){
  if(s.closedThrough&&String(date).slice(0,10)<=s.closedThrough)throw Error('الفترة المالية مقفلة');
}
export function closePeriod(s,date){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date||date>businessDate()||date<=(s.closedThrough||''))throw Error('اختر تاريخ إقفال صحيح بعد آخر فترة مقفلة');
  s.closedThrough=date;
  (s.audit??=[]).push({type:'إقفال فترة',date:new Date().toISOString(),through:date});
}
export function invoiceGroups(s,type){
  const groups=new Map();
  for(const t of s.tx){
    if(type&&t.type!==type)continue;
    const key=t.invoiceId||String(t.ref);
    if(!groups.has(key))groups.set(key,{id:key,type:t.type,party:t.party||'غير محدد',date:t.date,lines:[],total:0,paid:0});
    const g=groups.get(key);g.lines.push(t);g.total+=t.total;g.paid+=t.paid;
  }
  return [...groups.values()];
}
export function settle(s,id,amount){
  assertOpen(s);
  const g=invoiceGroups(s).find(x=>x.id===id);
  if(!g||!Number.isFinite(amount)||amount<=0||amount>g.total-g.paid)throw Error('قيمة الدفعة غير صالحة');
  assertOpen(s,g.date);
  let remain=amount;
  for(const t of g.lines){const n=Math.min(remain,t.total-t.paid);t.paid+=n;remain-=n;}
  (s.audit??=[]).push({type:'تسوية دفعة',id,amount,date:new Date().toISOString()});
}
export function addExpense(s,name,amount){
  assertOpen(s);
  if(!name?.trim()||!Number.isFinite(amount)||amount<=0)throw Error('راجع بيانات المصروف');
  s.expenses.push({name:name.trim(),amount,date:new Date().toISOString()});
}
export function reportPreview(s){
  const t=totals(s);
  return ['ملخص Crystal ERP — معاينة تجريبية', 'المبيعات: '+t.sales.toFixed(2)+' ج','صافي الربح: '+t.profit.toFixed(2)+' ج','مستحقات العملاء: '+t.debt.toFixed(2)+' ج','المصروفات: '+t.expenses.toFixed(2)+' ج','لا يتم إرسال بريد فعلي.'].join('\n');
}
export function backupRestore(raw){
  let d;try{d=JSON.parse(raw)}catch{throw Error('ملف JSON غير صالح')}
  const fail=()=>{throw Error('بيانات النسخة الاحتياطية غير صالحة')};
  const num=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0;
  const str=x=>typeof x==='string'&&x.length>0;
  const date=x=>str(x)&&Number.isFinite(Date.parse(x));
  const record=x=>x&&typeof x==='object'&&!Array.isArray(x);
  if(!record(d)||!['items','tx','people','expenses'].every(k=>Array.isArray(d[k]))||!d.items.length)fail();
  if(d.items.some(i=>!record(i)||!Number.isSafeInteger(i.id)||!str(i.name)||!str(i.unit)||![i.stock,i.cost,i.price].every(num))||new Set(d.items.map(i=>i.id)).size!==d.items.length)fail();
  const ids=new Set(d.items.map(i=>i.id)), refs=new Set();
  for(const t of d.tx){
    if(!record(t)||!ids.has(t.id)||!Number.isSafeInteger(t.ref)||refs.has(t.ref)||!['sale','buy'].includes(t.type)||!str(t.name)||!date(t.date)||![t.qty,t.price,t.cost,t.total,t.paid,t.returned??0,t.refund??0].every(num)||t.qty<=0||(t.returned??0)>t.qty||t.paid>t.total||Math.abs(t.total-(t.qty-(t.returned??0))*t.price)>0.01||t.invoiceId!==undefined&&!str(t.invoiceId))fail();
    refs.add(t.ref);
  }
  const validLine=l=>record(l)&&ids.has(l.id)&&num(l.qty)&&l.qty>0&&num(l.price);
  if(d.expenses.some(e=>!record(e)||!str(e.name)||!num(e.amount)))fail();
  if(d.documents!==undefined&&(!Array.isArray(d.documents)||d.documents.some(x=>!record(x)||!str(x.id)||!str(x.party)||!['quote','order'].includes(x.kind)||!['open','converted'].includes(x.status)||!date(x.date)||!Array.isArray(x.lines)||!x.lines.length||!x.lines.every(validLine))))fail();
  if(d.audit!==undefined&&(!Array.isArray(d.audit)||d.audit.some(a=>!record(a)||!str(a.type)||!date(a.date))))fail();
  if(d.closedThrough!==undefined&&(!str(d.closedThrough)||!/^\d{4}-\d{2}-\d{2}$/.test(d.closedThrough)||!date(d.closedThrough)||d.closedThrough>businessDate()))fail();
  // Return only supported schema keys; no mutation until all validation succeeded.
  return Object.fromEntries(['items','tx','people','expenses','documents','audit','closedThrough'].filter(k=>Object.hasOwn(d,k)).map(k=>[k,d[k]]));
}
