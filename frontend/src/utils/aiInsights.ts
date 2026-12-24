import type { Bike, Expense, ExpenseCategory, FuelEntry, MaintenanceRecord, MaintenanceReminder, Ride, Budget } from '../types';

const rules: Array<[ExpenseCategory, RegExp, number]> = [
  ['fuel', /\b(fuel|petrol|gas|diesel|shell|bpcl|hpcl|indian oil|bharat petroleum)\b/i, .94],
  ['engine_oil', /\b(engine oil|oil change|lubricant)\b/i, .9],
  ['servicing', /\b(service|servicing|general service|tune.?up)\b/i, .88],
  ['repairs', /\b(repair|mechanic|labor|labour|breakdown)\b/i, .84],
  ['spare_parts', /\b(spare|parts?|filter|spark plug|clutch cable)\b/i, .82],
  ['tyres', /\b(tyre|tire|puncture)\b/i, .9],
  ['battery', /\bbattery\b/i, .91], ['insurance', /\binsurance|premium\b/i, .9],
  ['puc', /\b(puc|pollution certificate|emission test)\b/i, .9],
  ['accessories', /\b(accessor|helmet|phone mount|top box|guard)\b/i, .8],
  ['parking', /\bparking\b/i, .9], ['tolls', /\btoll\b/i, .9], ['washing', /\b(wash|cleaning|polish)\b/i, .85],
];
export function categorizeExpense(description: string, vendor = '') {
  const text = `${description} ${vendor}`;
  for (const [category, pattern, confidence] of rules) if (pattern.test(text)) return { category, confidence };
  return { category: 'other' as ExpenseCategory, confidence: .35 };
}

export function parseGarageEntry(text: string, bikes: Bike[]) {
  const lower = text.toLowerCase();
  const bike = bikes.find((b) => lower.includes(b.name.toLowerCase()) || lower.includes(b.model.toLowerCase())) ?? bikes[0];
  const amount = text.match(/(?:₹|rs\.?\s*)\s*(\d+(?:\.\d+)?)/i) ?? text.match(/\b(\d+(?:\.\d+)?)\s*(?:rupees|rs)\b/i);
  const odo = text.match(/\b(\d+(?:,\d{3})*)\s*(?:km|kms|kilomet(?:er|re)s?)\b/i);
  const litres = text.match(/\b(\d+(?:\.\d+)?)\s*(?:l|lit(?:re|er)s?)\b/i);
  const when = lower.includes('yesterday') ? new Date(Date.now() - 86400000) : new Date();
  const date = when.toISOString().slice(0, 10);
  const category = categorizeExpense(text);
  const vendor = /\b(shell|hp|bharat petroleum|indian oil|reliance)\b/i.exec(text)?.[0];
  if (/remind|needs service|service due/.test(lower)) {
    return { kind: 'reminder' as const, bikeId: bike?.id, title: /oil/.test(lower) ? 'Engine oil service' : 'Motorcycle service', dueOdometer: odo ? Number(odo[1].replaceAll(',', '')) : undefined, dueDate: /next month/.test(lower) ? new Date(new Date().setMonth(new Date().getMonth() + 1)).toISOString().slice(0, 10) : undefined, category: 'general_service' };
  }
  return { kind: 'expense' as const, bikeId: bike?.id, date, amount: amount ? Number(amount[1]) : undefined, odometer: odo ? Number(odo[1].replaceAll(',', '')) : undefined, litres: litres ? Number(litres[1]) : undefined, category: category.category, confidence: category.confidence, vendor, description: text.trim() };
}

export function bikeHealth(bike: Bike, expenses: Expense[], fuel: FuelEntry[], maintenance: MaintenanceRecord[], reminders: MaintenanceReminder[], garage: Bike[] = [bike]) {
  let score = 100; const risks: string[] = []; const recs: string[] = [];
  const start = bike.purchaseDate || bike.registrationDate;
  if (start) { const ageDays = Math.max(0, (Date.now() - new Date(start).getTime()) / 86400000); if (ageDays > 365 * 8) { score -= 8; risks.push('Bike is over eight years old'); recs.push('Inspect age-related wear during the next service.'); } else if (ageDays > 365 * 5) score -= 4; }
  const annualKm = start ? bike.currentOdometer / Math.max(1, (Date.now() - new Date(start).getTime()) / 86400000) * 365 : 0;
  const fleetAnnual = garage.map(b => { const d=b.purchaseDate||b.registrationDate; return d?b.currentOdometer/Math.max(1,(Date.now()-new Date(d).getTime())/86400000)*365:0; }).filter(n=>n>0);
  const fleetAverage = fleetAnnual.length ? fleetAnnual.reduce((a,b)=>a+b,0)/fleetAnnual.length : 0;
  if (fleetAverage && annualKm > fleetAverage * 1.5) { score -= 5; risks.push('Annual mileage is high relative to bikes in this garage'); recs.push('Use shorter service intervals if the motorcycle is ridden heavily.'); }
  const pending = reminders.filter((r) => r.bikeId === bike.id && r.status !== 'completed');
  const overdue = pending.filter((r) => (r.dueOdometer != null && bike.currentOdometer >= r.dueOdometer) || (r.dueDate && r.dueDate < new Date().toISOString().slice(0, 10)));
  score -= Math.min(35, overdue.length * 12); if (overdue.length) { risks.push(`${overdue.length} maintenance reminder(s) overdue`); recs.push('Complete overdue maintenance and update the reminder status.'); }
  const services = maintenance.filter((m) => m.bikeId === bike.id).sort((a,b) => b.date.localeCompare(a.date));
  if (!services.length) { score -= 15; risks.push('No maintenance history recorded'); recs.push('Log the last service to improve maintenance tracking.'); }
  else { const age = (Date.now() - new Date(services[0].date).getTime()) / 86400000; if (age > 365) { score -= 15; risks.push('Last recorded service was over a year ago'); recs.push('Review the service schedule with a mechanic.'); } else if (age > 180) score -= 7; }
  const recentFuel = fuel.filter((f) => f.bikeId === bike.id && f.calculatedMileage && f.calculatedMileage > 0).slice(-5);
  if (recentFuel.length >= 3) { const avg = recentFuel.reduce((s,f)=>s+f.calculatedMileage!,0)/recentFuel.length; if (recentFuel.at(-1)!.calculatedMileage! < avg*.75) { score -= 10; risks.push('Recent fuel efficiency is below its recent average'); recs.push('Check tyre pressure, chain condition, and riding conditions.'); } }
  if (!expenses.some((e)=>e.bikeId===bike.id)) risks.push('Expense history is limited');
  return { score: Math.max(0, Math.min(100, score)), riskFactors: risks, recommendations: recs.length ? recs : ['Keep recording rides and follow the manufacturer service schedule.'] };
}

export function serviceEstimate(bike: Bike, records: MaintenanceRecord[], reminders: MaintenanceReminder[]) {
  const next = records.filter((m)=>m.bikeId===bike.id && m.nextDueOdometer).sort((a,b)=>a.nextDueOdometer!-b.nextDueOdometer!)[0];
  const reminder = reminders.find((r)=>r.bikeId===bike.id && r.status!=='completed' && r.dueOdometer);
  const interval = reminder?.dueOdometer ?? next?.nextDueOdometer;
  if (interval) return { odometer: interval, confidence: .88, reasoning: 'Uses the next service odometer recorded in your maintenance history.' };
  const services=records.filter(m=>m.bikeId===bike.id).sort((a,b)=>a.odometer-b.odometer);
  if (services.length>=2) { const gaps=services.slice(1).map((m,i)=>m.odometer-services[i].odometer).filter(n=>n>0); const avg=gaps.reduce((a,b)=>a+b,0)/gaps.length; return { odometer: Math.round((bike.currentOdometer+avg)/100)*100, confidence: .62, reasoning: `Estimated from ${gaps.length} recorded service interval(s).` }; }
  return { odometer: bike.currentOdometer+3000, confidence: .3, reasoning: 'Default 3,000 km estimate because service history is limited.' };
}

export function monthlyFuelForecast(entries: FuelEntry[], rides: Ride[]) {
  const now=new Date(); const monthly=Array.from({length:6},(_,i)=>{const d=new Date(now.getFullYear(),now.getMonth()-5+i,1);const key=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;return {month:key,cost:entries.filter(e=>e.date.startsWith(key)).reduce((s,e)=>s+e.totalAmount,0),distance:rides.filter(r=>r.date.startsWith(key)).reduce((s,r)=>s+r.distance,0)};});
  const active=monthly.filter(m=>m.cost>0); const forecast=active.length?active.reduce((s,m)=>s+m.cost,0)/active.length:0;
  const efficiency=entries.filter(e=>e.calculatedMileage).map(e=>e.calculatedMileage!); const avg=efficiency.length?efficiency.reduce((a,b)=>a+b,0)/efficiency.length:0;
  return { monthly, forecast, averageEfficiency: avg, anomaly: efficiency.length>=3 && efficiency.at(-1)! < avg*.75 };
}

export function budgetInsights(budgets: Budget[], expenses: Expense[], bikeId: string) {
  const now=new Date(); return budgets.filter(b=>b.bikeId===bikeId&&b.month===now.getMonth()+1&&b.year===now.getFullYear()).map(b=>{const spent=expenses.filter(e=>e.bikeId===bikeId&&e.category===b.category&&e.date.startsWith(`${b.year}-${String(b.month).padStart(2,'0')}`)).reduce((s,e)=>s+e.amount,0);return {category:b.category,budget:b.amount,spent,percent:b.amount?spent/b.amount*100:0};});
}

export function answerGarageQuestion(question: string, bike: Bike | undefined, expenses: Expense[], fuel: FuelEntry[], maintenance: MaintenanceRecord[], reminders: MaintenanceReminder[]) {
  const q=question.toLowerCase(); const now=new Date(); const month=`${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}`;
  if (/fuel.*(spend|cost)|spent.*fuel/.test(q)) return `Fuel spend this month: ₹${fuel.filter(f=>f.bikeId===bike?.id&&f.date.startsWith(month)).reduce((s,f)=>s+f.totalAmount,0).toFixed(2)}.`;
  if (/service|maintenance|due/.test(q)) { const r=reminders.find(x=>x.bikeId===bike?.id&&x.status!=='completed'); const m=maintenance.filter(x=>x.bikeId===bike?.id&&x.nextDueOdometer).sort((a,b)=>a.nextDueOdometer!-b.nextDueOdometer!)[0]; return r?`${r.title} is due${r.dueDate?` on ${r.dueDate}`:''}${r.dueOdometer?` at ${r.dueOdometer.toLocaleString()} km`:''}.`:m?`Next service is due at ${m.nextDueOdometer!.toLocaleString()} km.`:'No upcoming service is recorded yet.'; }
  if (/expense|spend|cost/.test(q)) return `Recorded expenses for ${bike?.name??'this bike'}: ₹${expenses.filter(e=>e.bikeId===bike?.id).reduce((s,e)=>s+e.amount,0).toFixed(2)} lifetime.`;
  return `I can summarize fuel spend, expenses, and upcoming service. Try “fuel spend this month” or “when is my next service due?”`;
}

export function extractDocumentFields(text: string) {
  const dateMatches=[...text.matchAll(/\b(\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|\d{4}-\d{2}-\d{2})\b/g)].map(m=>m[1]);
  const vehicle=text.match(/\b[A-Z]{2}\s?\d{1,2}\s?[A-Z]{1,3}\s?\d{3,4}\b/i)?.[0];
  const number=text.match(/(?:policy|certificate|registration|document)\s*(?:no\.?|number)?\s*[:#-]?\s*([A-Z0-9/-]{6,})/i)?.[1];
  return { vehicleNumber: vehicle?.replace(/\s/g,'').toUpperCase(), documentNumber:number, dates:dateMatches, expiryDate:dateMatches.at(-1) };
}
