import { useMemo, useState } from 'react';
import { Bot, Activity, Wrench, Fuel, FileSearch, Send, WandSparkles } from 'lucide-react';
import { useStore } from '../store/useStore';
import { answerGarageQuestion, bikeHealth, budgetInsights, extractDocumentFields, monthlyFuelForecast, parseGarageEntry, serviceEstimate } from '../utils/aiInsights';
import { Button, SectionHeader } from '../components/ui';
import { expenseCategoryLabel } from '../utils/calculations';

export default function AiGaragePage() {
  const store=useStore(); const bike=store.bikes.find(b=>b.id===store.activeBikeId);
  const [entry,setEntry]=useState(''); const [question,setQuestion]=useState(''); const [answer,setAnswer]=useState(''); const [docText,setDocText]=useState(''); const [extracted,setExtracted]=useState<ReturnType<typeof extractDocumentFields>|null>(null);
  const health=useMemo(()=>bike?bikeHealth(bike,store.expenses,store.fuelEntries,store.maintenanceRecords,store.reminders,store.bikes):null,[bike,store.bikes,store.expenses,store.fuelEntries,store.maintenanceRecords,store.reminders]);
  const service= bike?serviceEstimate(bike,store.maintenanceRecords,store.reminders):null;
  const forecast=monthlyFuelForecast(store.fuelEntries.filter(f=>f.bikeId===bike?.id),store.rides.filter(r=>r.bikeId===bike?.id));
  const budgets=bike?budgetInsights(store.budgets,store.expenses,bike.id):[];
  const parsed=entry.trim()?parseGarageEntry(entry,store.bikes):null;
  const recordParsed=()=>{if(!parsed?.bikeId)return;if(parsed.kind==='reminder'){void store.addReminder({bikeId:parsed.bikeId,title:parsed.title,category:parsed.category as any,dueDate:parsed.dueDate,dueOdometer:parsed.dueOdometer,status:'upcoming'});setEntry('');return;} if(parsed.amount==null){return;} void store.addExpense({bikeId:parsed.bikeId,date:parsed.date,category:parsed.category,amount:parsed.amount,description:parsed.description,vendor:parsed.vendor,odometer:parsed.odometer});setEntry('');};
  const ask=()=>{setAnswer(answerGarageQuestion(question,bike,store.expenses,store.fuelEntries,store.maintenanceRecords,store.reminders));};
  return <div className="page-container space-y-6">
    <div className="mb-5"><SectionHeader title="AI Garage"/><p className="text-sm text-text-secondary">Local, explainable suggestions and insights from your motorcycle records. No external AI service is connected.</p></div>
    {!bike?<div className="rounded-xl border border-border bg-bg-panel p-6 text-text-secondary">Add a motorcycle to see personalized insights.</div>:<>
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Insight icon={<Activity/>} title="Bike health" value={`${health?.score ?? 0}/100`} detail={health?.riskFactors[0]??'No major risks found'} />
        <Insight icon={<Wrench/>} title="Next service estimate" value={`${service?.odometer.toLocaleString()} km`} detail={`${Math.round((service?.confidence??0)*100)}% confidence · ${service?.reasoning}`} />
        <Insight icon={<Fuel/>} title="Monthly fuel forecast" value={`₹${forecast.forecast.toFixed(0)}`} detail={forecast.averageEfficiency?`Average ${forecast.averageEfficiency.toFixed(1)} km/L${forecast.anomaly?' · recent drop detected':''}`:'Add fuel entries to build a forecast'} />
        <Insight icon={<Bot/>} title="Budget status" value={budgets.length?`${budgets.filter(b=>b.percent>100).length} over budget`:'No budget set'} detail={budgets.length?budgets.map(b=>`${expenseCategoryLabel[b.category]??b.category}: ${Math.round(b.percent)}%`).join(' · '):'Set a monthly budget in Settings'} />
      </section>
      <section className="grid gap-5 lg:grid-cols-2">
        <Panel title="Natural language entry" icon={<WandSparkles size={18}/>}>
          <p className="text-sm text-text-secondary">Describe an expense or reminder in plain English.</p>
          <textarea className="form-input mt-3 min-h-24 w-full" value={entry} onChange={e=>setEntry(e.target.value)} placeholder="I spent ₹450 at Shell on fuel yesterday at 10,000 km" />
          {parsed&&<div className="mt-3 rounded-lg bg-bg-elevated p-3 text-sm"><div className="font-semibold">{parsed.kind==='reminder'?`Reminder: ${parsed.title}`:`${parsed.amount==null?'Add an amount to save':`₹${parsed.amount} · ${expenseCategoryLabel[parsed.category]??parsed.category}`}`}</div>{parsed.kind==='expense'&&<div className="mt-1 text-text-secondary">Category confidence: {Math.round(parsed.confidence*100)}% · {parsed.vendor||'Vendor not detected'} · {parsed.odometer?`${parsed.odometer.toLocaleString()} km`:''}</div>}<Button className="mt-3" disabled={!parsed.bikeId||(parsed.kind==='expense'&&parsed.amount==null)} onClick={recordParsed}>Save parsed entry</Button></div>}
        </Panel>
        <Panel title="Ask your garage" icon={<Bot size={18}/>}>
          <p className="text-sm text-text-secondary">Ask questions about this bike’s recorded data.</p>
          <div className="mt-3 flex gap-2"><input className="form-input min-w-0 flex-1" value={question} onChange={e=>setQuestion(e.target.value)} onKeyDown={e=>{if(e.key==='Enter')ask();}} placeholder="What's my fuel spend this month?"/><Button onClick={ask} aria-label="Ask"><Send size={16}/></Button></div>
          {answer&&<div className="mt-3 rounded-lg bg-bg-elevated p-3 text-sm">{answer}</div>}
          <div className="mt-3 flex flex-wrap gap-2">{['Fuel spend this month','When is my next service due?','Total expenses'].map(q=><button key={q} className="rounded-full border border-border px-3 py-1.5 text-xs text-text-secondary" onClick={()=>{setQuestion(q);setAnswer(answerGarageQuestion(q,bike,store.expenses,store.fuelEntries,store.maintenanceRecords,store.reminders));}}>{q}</button>)}</div>
        </Panel>
        <Panel title="Health recommendations" icon={<Activity size={18}/>}>
          <ul className="space-y-2 text-sm">{[...(health?.riskFactors??[]),...(health?.recommendations??[])].map((x,i)=><li key={`${i}-${x}`} className="rounded-lg bg-bg-elevated p-3">{x}</li>)}</ul>
        </Panel>
        <Panel title="Fuel trend · last 6 months" icon={<Fuel size={18}/>}>
          <div className="space-y-2">{forecast.monthly.map(m=><div key={m.month} className="flex items-center gap-3 text-sm"><span className="w-20 text-text-secondary">{m.month}</span><div className="h-2 flex-1 overflow-hidden rounded bg-bg-elevated"><div className="h-full bg-accent-primary" style={{width:`${Math.min(100,forecast.monthly.some(x=>x.cost>0)?m.cost/Math.max(...forecast.monthly.map(x=>x.cost))*100:0)}%`}}/></div><span className="w-20 text-right">₹{m.cost.toFixed(0)}</span></div>)}</div>
          {budgets.filter(b=>b.percent>80).map(b=><p key={b.category} className="mt-2 text-sm text-warn">{expenseCategoryLabel[b.category]??b.category}: spent {Math.round(b.percent)}% of this month’s budget.</p>)}
        </Panel>
        <Panel title="Document field extraction" icon={<FileSearch size={18}/>}>
          <p className="text-sm text-text-secondary">Paste selectable text copied from an RC, insurance, or PUC document. Image-only scans need OCR, which isn’t configured in this app.</p>
          <textarea className="form-input mt-3 min-h-24 w-full" value={docText} onChange={e=>setDocText(e.target.value)} placeholder="Paste document text here…"/><Button className="mt-3" onClick={()=>setExtracted(extractDocumentFields(docText))} disabled={!docText.trim()}>Extract fields</Button>
          {extracted&&<pre className="mt-3 overflow-auto rounded-lg bg-bg-elevated p-3 text-xs">{JSON.stringify(extracted,null,2)}</pre>}
        </Panel>
      </section>
    </>}
  </div>;
}

function Panel({title,icon,children}:{title:string;icon:React.ReactNode;children:React.ReactNode}){return <section className="rounded-xl border border-border bg-bg-panel p-4 sm:p-5"><h2 className="mb-3 flex items-center gap-2 font-semibold">{icon}{title}</h2>{children}</section>}
function Insight({icon,title,value,detail}:{icon:React.ReactNode;title:string;value:string;detail:string}){return <div className="rounded-xl border border-border bg-bg-panel p-4"><div className="flex items-center gap-2 text-xs text-text-secondary">{icon}{title}</div><div className="mt-2 text-xl font-bold">{value}</div><p className="mt-1 line-clamp-2 text-xs text-text-secondary">{detail}</p></div>}
