import {plans} from './core.js';
export {plans};
export const today=()=>new Date().toISOString().slice(0,10);
export const round=n=>Math.round((n+Number.EPSILON)*100)/100;
const qround=n=>Math.round((n+Number.EPSILON)*1000)/1000;
const sum=(a,f)=>round(a.reduce((n,x)=>n+f(x),0));
const fail=m=>{throw Error(m)};
const num=(v,min=0)=>{if(typeof v!=='number'||!Number.isFinite(v)||v<min)fail('راجع القيمة المدخلة');return v};
const clean=v=>String(v??'').trim();
const dateOK=d=>/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
const checkDate=(s,d)=>{if(!dateOK(d)||d>today()||s.closedThrough&&d<=s.closedThrough)fail('تاريخ غير صالح أو فترة مقفلة')};
const uid=()=>crypto.randomUUID();
export const cashBalance=(s,id)=>round((s.cash.find(c=>c.id===id)?.opening||0)+sum(s.cashMoves.filter(m=>m.cashId===id),m=>m.amount));
export const partyBalance=(s,id)=>sum(s.partyMoves.filter(x=>x.partyId===id),x=>x.amount);
export const remaining=i=>round(i.total-i.returned-i.paid);
export const lineRemaining=l=>qround(l.qty-l.returnQty);
export function base(){
 return {schema:3,seq:0,items:[],parties:[],cash:[{id:'cash',code:'CSH-01',name:'الخزينة الرئيسية',opening:30000},{id:'bank',code:'BNK-01',name:'الحساب البنكي',opening:30000},{id:'wallet',code:'WLT-01',name:'محفظة إلكترونية',opening:2000}],invoices:[],partyMoves:[],cashMoves:[],stockMoves:[],expenses:[],documents:[],audit:[],closedThrough:null};
}
function atom(s,fn){const d=structuredClone(s);const result=fn(d);Object.assign(s,d);return result}
const seq=(s,p)=>p+'-'+String(++s.seq).padStart(5,'0');
function audit(s,type,ref,date){s.audit.push({type,ref,date})}
function postParty(s,partyId,date,ref,label,amount){s.partyMoves.push({id:uid(),partyId,date,ref,label,amount:round(amount)})}
function postCash(s,cashId,date,ref,label,amount){if(!s.cash.some(c=>c.id===cashId))fail('اختر الخزينة');if(cashBalance(s,cashId)+amount < -0.005)fail('رصيد الخزينة لا يكفي');s.cashMoves.push({id:uid(),cashId,date,ref,label,amount:round(amount)})}
function stock(s,item,date,ref,label,qty,cost){s.stockMoves.push({id:uid(),itemId:item.id,date,ref,label,qty,cost:round(cost),balance:item.stock})}
export function addItem(s,data){
 const name=clean(data.name),code=clean(data.code)||seq(s,'ITM');if(!name||s.items.some(i=>i.code.toLowerCase()===code.toLowerCase()))fail('الاسم والكود الفريد مطلوبان');
 const i={id:uid(),code,name,unit:clean(data.unit),category:clean(data.category)||'دهانات',stock:num(data.stock),cost:num(data.cost),price:num(data.price),min:num(data.min??0)};
 checkDate(s,today());s.items.push(i);if(i.stock)stock(s,i,today(),code,'رصيد افتتاحي',i.stock,i.cost*i.stock);return i.id
}
export function addParty(s,data){
 const name=clean(data.name),type=data.type,code=clean(data.code)||seq(s,type==='customer'?'CUS':'SUP');
 if(!name||!['customer','supplier'].includes(type)||s.parties.some(p=>p.code.toLowerCase()===code.toLowerCase()))fail('الاسم والكود الفريد مطلوبان');
 const p={id:uid(),type,code,name,phone:clean(data.phone),address:clean(data.address)};
 const opening=num(data.opening??0);checkDate(s,today());s.parties.push(p);if(opening)postParty(s,p.id,today(),code,'رصيد افتتاحي',opening);return p.id
}
export function addCash(s,{name,code,opening=0}){name=clean(name);code=clean(code)||seq(s,'CSH');if(!name||s.cash.some(c=>c.code===code))fail('راجع الاسم والكود');checkDate(s,today());const id=uid();s.cash.push({id,name,code,opening:num(opening)});return id}
export function makeInvoice(s,{type,partyId,date=today(),due=date,lines,paid=0,cashId='cash',method='نقدي',discount=0,notes=''}){
 return atom(s,d=>{
  checkDate(d,date);if(!dateOK(due)||due<date)fail('راجع تاريخ الاستحقاق');
  const party=d.parties.find(p=>p.id===partyId&&p.type===(type==='sale'?'customer':'supplier'));if(!party||!['sale','buy'].includes(type)||!Array.isArray(lines)||!lines.length)fail('اختر الحساب والأصناف');
  const gross=sum(lines,l=>round(num(l.qty,0.001)*num(l.price)));discount=round(num(discount));if(discount>gross)fail('الخصم أكبر من الإجمالي');const total=round(gross-discount);paid=round(num(paid));if(paid>total)fail('المدفوع أكبر من الفاتورة');
  const inv={id:uid(),ref:seq(d,type==='sale'?'INV':'PUR'),type,partyId,date,due,lines:[],gross,discount,total,paid,returned:0,method,notes:clean(notes)};
  let allocated=0,cumulativeGross=0;lines.forEach((l,k)=>{
    const i=d.items.find(x=>x.id===l.itemId);if(!i)fail('اختر الصنف');const qty=num(l.qty,0.001),price=num(l.price),lineGross=round(qty*price);
    cumulativeGross=round(cumulativeGross+lineGross);const disc=k===lines.length-1?round(discount-allocated):round((gross?round(discount*cumulativeGross/gross):0)-allocated);allocated=round(allocated+disc);const net=round(lineGross-disc);const cost=type==='sale'?i.cost:net/qty;
    if(type==='sale'&&qty>i.stock)fail('الرصيد لا يكفي: '+i.name);
    if(type==='buy'){i.cost=(i.stock*i.cost+net)/(i.stock+qty);i.stock=qround(i.stock+qty)}else i.stock=qround(i.stock-qty);
    const line={id:uid(),itemId:i.id,code:i.code,name:i.name,unit:i.unit,qty,price,net,cost,returnQty:0,returnValue:0};inv.lines.push(line);stock(d,i,date,inv.ref,type==='sale'?'بيع':'شراء',type==='sale'?-qty:qty,qty*cost);
  });
  d.invoices.push(inv);postParty(d,partyId,date,inv.ref,type==='sale'?'فاتورة بيع':'فاتورة شراء',total);
  if(paid){postParty(d,partyId,date,inv.ref,type==='sale'?'قبض':'سداد',-paid);postCash(d,cashId,date,inv.ref,method,type==='sale'?paid:-paid)}
  audit(d,'اعتماد فاتورة',inv.ref,date);return inv.id;
 })
}
export function payInvoice(s,id,{amount,cashId='cash',date=today(),method='نقدي'}){
 return atom(s,d=>{checkDate(d,date);const i=d.invoices.find(x=>x.id===id);amount=round(num(amount,0.01));if(!i||amount>remaining(i)||date<i.date)fail('الدفعة غير صالحة');const ref=seq(d,i.type==='sale'?'REC':'PAY');i.paid=round(i.paid+amount);postParty(d,i.partyId,date,ref,(i.type==='sale'?'قبض ':'سداد ')+i.ref,-amount);postCash(d,cashId,date,ref,method,i.type==='sale'?amount:-amount);audit(d,'دفعة',ref,date);return ref})
}
export function returnLine(s,id,lineId,{qty,cashId='cash',date=today()}){
 return atom(s,d=>{checkDate(d,date);const i=d.invoices.find(x=>x.id===id),l=i?.lines.find(x=>x.id===lineId),item=d.items.find(x=>x.id===l?.itemId);qty=num(qty,0.001);if(!i||!l||!item||date<i.date||qty>lineRemaining(l)||i.type==='buy'&&qty>item.stock)fail('كمية مرتجع غير صالحة');
 const value=qty===lineRemaining(l)?round(l.net-l.returnValue):round(l.net*qty/l.qty),ref=seq(d,'RET');const cost=qty*l.cost;
 if(i.type==='sale'){item.cost=(item.stock*item.cost+cost)/(item.stock+qty);item.stock=qround(item.stock+qty)}else{const v=item.stock*item.cost-cost;if(v<-.01)fail('قيمة المخزون لا تسمح بالمرتجع');item.stock=qround(item.stock-qty);item.cost=item.stock?Math.max(0,v/item.stock):0}
 l.returnQty=qround(l.returnQty+qty);l.returnValue=round(l.returnValue+value);i.returned=round(i.returned+value);stock(d,item,date,ref,i.type==='sale'?'مرتجع بيع':'مرتجع شراء',i.type==='sale'?qty:-qty,cost);postParty(d,i.partyId,date,ref,'مرتجع '+i.ref,-value);
 const refund=Math.max(0,-remaining(i));if(refund){i.paid=round(i.paid-refund);postParty(d,i.partyId,date,ref,'رد مبلغ '+i.ref,refund);postCash(d,cashId,date,ref,'رد مبلغ',i.type==='sale'?-refund:refund)}
 audit(d,'مرتجع',ref,date);return ref})
}
export function expense(s,{name,category,cashId,amount,date=today(),notes=''}){return atom(s,d=>{checkDate(d,date);name=clean(name);if(!name)fail('أدخل البيان');amount=round(num(amount,.01));const ref=seq(d,'EXP');postCash(d,cashId,date,ref,name,-amount);d.expenses.push({ref,date,name,category:clean(category)||'تشغيل',cashId,amount,notes:clean(notes)});audit(d,'مصروف',ref,date);return ref})}
export function transfer(s,{from,to,amount,date=today()}){return atom(s,d=>{checkDate(d,date);if(from===to)fail('اختر خزائن مختلفة');amount=round(num(amount,.01));const ref=seq(d,'TRF');postCash(d,from,date,ref,'تحويل داخلي',-amount);postCash(d,to,date,ref,'تحويل داخلي',amount);audit(d,'تحويل',ref,date);return ref})}
export function count(s,id,qty){return atom(s,d=>{checkDate(d,today());const i=d.items.find(x=>x.id===id);if(!i)fail('صنف غير موجود');qty=num(qty);const delta=qround(qty-i.stock);i.stock=qty;const ref=seq(d,'CNT');stock(d,i,today(),ref,'جرد',delta,Math.abs(delta)*i.cost);audit(d,'جرد',ref,today())})}
export function close(s,date){checkDate(s,date);s.closedThrough=date;audit(s,'إقفال فترة',date,today())}
export function createDocument(s,{partyId,lines,date=today()}){checkDate(s,date);if(!s.parties.some(p=>p.id===partyId&&p.type==='customer')||!lines.length||lines.some(l=>!s.items.some(i=>i.id===l.itemId)||!Number.isFinite(l.qty)||l.qty<=0||!Number.isFinite(l.price)||l.price<0))fail('راجع المستند');const id=uid();s.documents.push({id,ref:seq(s,'QUO'),partyId,lines:structuredClone(lines),date,kind:'quote',status:'open'});return id}
export function advance(s,id){return atom(s,d=>{const doc=d.documents.find(x=>x.id===id);if(!doc||doc.status!=='open')fail('المستند تم تحويله');if(doc.kind==='quote'){d.documents.push({...structuredClone(doc),id:uid(),ref:seq(d,'ORD'),kind:'order'});doc.status='converted'}else{makeInvoice(d,{type:'sale',partyId:doc.partyId,lines:doc.lines});d.documents.find(x=>x.id===id).status='converted'}})}
export function stats(s){const sales=s.invoices.filter(i=>i.type==='sale'),buys=s.invoices.filter(i=>i.type==='buy');const revenue=sum(sales,i=>i.total-i.returned),cost=sum(sales,i=>sum(i.lines,l=>(l.qty-l.returnQty)*l.cost)),expenses=sum(s.expenses,e=>e.amount);return {sales:revenue,purchases:sum(buys,i=>i.total-i.returned),gross:round(revenue-cost),profit:round(revenue-cost-expenses),cost,expenses,stock:sum(s.items,i=>i.stock*i.cost),debt:sum(s.parties.filter(p=>p.type==='customer'),p=>partyBalance(s,p.id)),owed:sum(s.parties.filter(p=>p.type==='supplier'),p=>partyBalance(s,p.id)),cash:sum(s.cash,c=>cashBalance(s,c.id))}}
export function lastPrice(s,type,partyId,itemId){return [...s.invoices].reverse().filter(i=>i.type===type&&i.partyId===partyId).sort((a,b)=>b.date.localeCompare(a.date)).flatMap(i=>i.lines).find(l=>l.itemId===itemId)?.price}
export function demo(level=3){const s=base();if(level===1)s.cash=s.cash.slice(0,1);const data=[['9005','أسود مط',180,100,145,25],['9016','أبيض ناصع',140,110,155,25],['7035','رمادي فاتح',28,95,140,85],['9006','فضي معدني',95,125,180,20],['8017','بني شوكولاتة',75,105,150,20],['6005','أخضر داكن',60,99,145,15]];data.forEach(([code,name,stock,cost,price,min])=>addItem(s,{code,name,stock,cost,price,min,unit:'كجم'}));['الصفوة للألومنيوم','المصرية للصناعات المعدنية','الأمل للتشطيبات','الرواد للأبواب'].forEach((name,j)=>addParty(s,{type:'customer',code:'CUS-00'+(j+1),name,phone:'0100000000'+j}));['النور للكيماويات','الشركة المتحدة للخامات'].forEach((name,j)=>addParty(s,{type:'supplier',code:'SUP-00'+(j+1),name}));for(let j=0;j<12;j++){const date=new Date(Date.now()-([45,35,25,8,7,6,5,4,3,2,1,0][j])*86400000).toISOString().slice(0,10);const a=s.items[j%6],b=s.items[(j+1)%6];makeInvoice(s,{type:'buy',partyId:s.parties[4+j%2].id,date,lines:[{itemId:a.id,qty:35,price:a.cost}],paid:1500,cashId:level===1?'cash':'bank'});makeInvoice(s,{type:'sale',partyId:s.parties[j%4].id,date,due:new Date(Date.parse(date)+7*86400000).toISOString().slice(0,10),lines:[{itemId:a.id,qty:16+j,price:a.price},{itemId:b.id,qty:5,price:b.price}],paid:1500})}for(const m of s.stockMoves.filter(m=>m.label==='رصيد افتتاحي'))m.date=new Date(Date.now()-46*86400000).toISOString().slice(0,10);expense(s,{name:'نقل وتسليم',category:'نقل',cashId:'cash',amount:850});expense(s,{name:'كهرباء المخزن',category:'تشغيل',cashId:'cash',amount:1200});return s}
export function restore(raw){let x;try{x=JSON.parse(raw)}catch{fail('ملف غير صالح')}if(!x||x.schema!==3||!['items','parties','cash','invoices','partyMoves','cashMoves','stockMoves','expenses','documents','audit'].every(k=>Array.isArray(x[k]))||!Number.isSafeInteger(x.seq))fail('هيكل النسخة غير صالح');const ids=(a)=>new Set(a.map(i=>i.id));if(ids(x.items).size!==x.items.length||ids(x.parties).size!==x.parties.length||ids(x.cash).size!==x.cash.length)fail('تكرار معرفات');for(const i of x.items){num(i.stock);num(i.cost);num(i.price);if(!clean(i.code)||!clean(i.name))fail('صنف غير صالح')}for(const c of x.cash)num(c.opening);for(const i of x.invoices){if(!x.parties.some(p=>p.id===i.partyId)||!Array.isArray(i.lines)||!dateOK(i.date)||!dateOK(i.due))fail('فاتورة غير صالحة');num(i.total);num(i.paid);num(i.returned);if(remaining(i)<0||i.lines.some(l=>!x.items.some(z=>z.id===l.itemId)||!Number.isFinite(l.qty)||l.qty<=0))fail('بنود غير صالحة')}for(const m of [...x.cashMoves,...x.partyMoves])if(!Number.isFinite(m.amount)||!dateOK(m.date))fail('حركة غير صالحة');for(const c of x.cash)if(cashBalance(x,c.id)<0)fail('رصيد غير صالح');return x}

export function editItem(s,id,data){return atom(s,d=>{checkDate(d,today());const i=d.items.find(x=>x.id===id),code=clean(data.code),name=clean(data.name);if(!i||!code||!name||d.items.some(x=>x.id!==id&&x.code.toLowerCase()===code.toLowerCase()))fail('راجع الكود والاسم');Object.assign(i,{code,name,unit:clean(data.unit),category:clean(data.category),price:num(data.price),min:num(data.min)});audit(d,'تعديل صنف',code,today())})}
export function editParty(s,id,data){return atom(s,d=>{checkDate(d,today());const p=d.parties.find(x=>x.id===id),code=clean(data.code),name=clean(data.name);if(!p||!code||!name||d.parties.some(x=>x.id!==id&&x.code.toLowerCase()===code.toLowerCase()))fail('راجع الكود والاسم');Object.assign(p,{code,name,phone:clean(data.phone),address:clean(data.address)});audit(d,'تعديل حساب',code,today())})}
