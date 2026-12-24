import { useState } from 'react';
import { Gauge, RotateCcw } from 'lucide-react';

interface OdometerClusterProps {
  odometer: number;
  tripDistance: number;
}

/** Motorcycle style digital instrument cluster. ODO is the exact saved total reading. */
export function OdometerCluster({ odometer, tripDistance }: OdometerClusterProps) {
  const [mode, setMode] = useState<'odo' | 'trip'>('odo');
  const value = Math.max(0, Math.floor(mode === 'odo' ? odometer : tripDistance));
  const digits = String(value).padStart(6, '0').slice(-7).split('');

  return (
    <div className="w-full max-w-none rounded-[1.35rem] border border-slate-500/50 bg-gradient-to-b from-slate-700 via-slate-900 to-black p-[5px] shadow-[0_14px_32px_rgba(0,0,0,.4)] sm:max-w-[280px]">
      <div className="relative overflow-hidden rounded-[1.05rem] border border-cyan-100/20 bg-[radial-gradient(ellipse_at_top,#27485a_0%,#102431_48%,#08131a_100%)] px-3.5 py-3 shadow-inner">
        <div className="pointer-events-none absolute inset-0 opacity-20" style={{backgroundImage:'repeating-linear-gradient(0deg,transparent,transparent 3px,rgba(255,255,255,.08) 4px)'}} />
        <div className="relative flex items-center justify-between text-[9px] font-bold uppercase tracking-[.18em] text-cyan-100/65">
          <span className="flex items-center gap-1.5"><Gauge size={12}/> Digital meter</span>
          <span className="flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]"/> Ready</span>
        </div>
        <div className="relative mt-2.5 flex items-end justify-center gap-[3px] rounded-lg border border-cyan-100/15 bg-[#b8e7e8] px-2 py-2.5 shadow-[inset_0_2px_12px_rgba(5,35,43,.5)]">
          {digits.map((digit, index) => <span key={index} className={`inline-flex h-9 min-w-[21px] items-center justify-center rounded-[3px] border border-[#658b8d]/40 bg-gradient-to-b from-[#d4f2ed] to-[#a6d7d9] px-0.5 font-mono text-[26px] font-black leading-none tracking-[-.08em] text-[#102832] shadow-[0_1px_1px_rgba(255,255,255,.65)] transition-all duration-300 hover:-translate-y-0.5 hover:brightness-110 ${index===digits.length-1?'text-[#264550]':''}`}>{digit}</span>)}
          <span className="mb-0.5 ml-1 text-[10px] font-black italic text-[#234c56]">km</span>
        </div>
        <div className="relative mt-2 flex items-center justify-between">
          <div className="flex gap-1 rounded-md border border-white/10 bg-black/25 p-0.5">
            <button type="button" aria-pressed={mode==='odo'} onClick={()=>setMode('odo')} className={`rounded px-2 py-1 text-[9px] font-bold tracking-widest transition-colors ${mode==='odo'?'bg-cyan-200 text-slate-900 shadow':'text-cyan-100/60 hover:text-white'}`}>ODO</button>
            <button type="button" aria-pressed={mode==='trip'} onClick={()=>setMode('trip')} className={`rounded px-2 py-1 text-[9px] font-bold tracking-widest transition-colors ${mode==='trip'?'bg-cyan-200 text-slate-900 shadow':'text-cyan-100/60 hover:text-white'}`}>TRIP A</button>
          </div>
          <span className="flex items-center gap-1 text-[9px] font-semibold uppercase tracking-wider text-cyan-50/55"><RotateCcw size={10}/>{mode==='odo'?'total distance':'this month'}</span>
        </div>
        <div className="relative mt-2 flex items-center justify-center gap-1.5 border-t border-cyan-100/10 pt-2 text-[8px] uppercase tracking-[.2em] text-cyan-100/35"><span className="h-px flex-1 bg-cyan-100/10"/>{mode==='odo'?'Odometer':'Trip meter'}<span className="h-px flex-1 bg-cyan-100/10"/></div>
      </div>
    </div>
  );
}
