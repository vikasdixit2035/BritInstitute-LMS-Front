import { useEffect, useRef, useState } from 'react';
import api from '../api';

type Entry = {
  _id: string; student: string; batch: string; liveClass: string; markedAt?: string;
  status: string; attendanceSource?: string; isManualOverride?: boolean;
};
type Named = { _id: string; name?: string; username?: string; topic?: string; classNumber?: string };
const lookup = (items: Named[]) => new Map(items.map(item => [item._id, item]));
const pageSize = 50;

export default function AtlasPreview() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [rows, setRows] = useState<{id: string; cells: string[]}[]>([]);
  const [message, setMessage] = useState('Loading saved attendance…');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    const read = (url: string) => api.get(url, {signal: controller.signal});
    setMessage('Loading saved attendance…');
    Promise.all([read('/preview/attendance'), read('/admin/users'), read('/admin/batches'), read('/live-classes')])
      .then(([entries, students, batches, classes]) => {
        if (controller.signal.aborted) return;
        const users = lookup(students.data.users);
        const groups = lookup(batches.data.batches);
        const lessons = lookup(classes.data.liveClasses);
        setRows(entries.data.attendance.map((entry: Entry) => {
          const user = users.get(entry.student);
          const lesson = lessons.get(entry.liveClass);
          return { id: entry._id, cells: [
            user ? [user.name, user.username].filter(Boolean).join(' · ') : entry.student,
            groups.get(entry.batch)?.name || entry.batch,
            lesson ? [lesson.classNumber, lesson.topic].filter(Boolean).join(' · ') : 'Missing class · ' + entry.liveClass,
            entry.status.trim(), entry.isManualOverride ? 'manual' : entry.attendanceSource || 'legacy',
            entry.markedAt ? new Date(entry.markedAt).toLocaleString() : '—',
          ] };
        }));
        setMessage('');
      }).catch(() => { if (!controller.signal.aborted) setMessage('Unable to read attendance. Check your preview session.'); });
    return () => controller.abort();
  }, [open]);
  const matches = query ? rows.filter(row => row.cells.join(' ').toLowerCase().includes(query.trim().toLowerCase())) : rows;
  return <>
    <button type="button" style={{pointerEvents:'auto', marginLeft:10, color:'white', textDecoration:'underline', background:'transparent', border:0, cursor:'pointer'}}
      onClick={() => { setOpen(true); dialog.current?.showModal(); }}>All attendance</button>
    <dialog ref={dialog} onClose={() => { setOpen(false); setRows([]); setPage(0); setQuery(''); }}
      style={{pointerEvents:'auto', margin:'auto', width:'94vw', maxWidth:1200, border:0, borderRadius:14, padding:22, color:'#143548', background:'white'}}>
      <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:12,flexWrap:'wrap'}}>
        <strong style={{fontSize:18}}>Saved attendance · Read only</strong>
        <input type="search" aria-label="Filter attendance" placeholder="Learner, batch, class or status" value={query}
          style={{padding:8,minWidth:235}} onChange={e=>{setQuery(e.target.value); setPage(0);}}/>
        <button className="btn" onClick={()=>dialog.current?.close()}>Close</button>
      </div>
      {message ? <p>{message}</p> : <>
        <div style={{maxHeight:'62vh',overflow:'auto',marginBlock:16}}>
          <table style={{width:'100%',textAlign:'left',fontSize:13,borderCollapse:'collapse'}}>
            <thead><tr>{['Learner','Batch','Class','Status','Source','Marked'].map(label=>
              <th key={label} style={{position:'sticky',top:0,background:'#e6f4f1',padding:10}}>{label}</th>)}</tr></thead>
            <tbody>{matches.slice(page*pageSize,(page+1)*pageSize).map(row=><tr key={row.id}>
              {row.cells.map((cell,i)=><td key={i} style={{padding:10,borderBottom:'1px solid #e5ebef'}}>{cell}</td>)}
            </tr>)}</tbody>
          </table>
        </div>
        <div style={{display:'flex',alignItems:'center',gap:12}}>
          <span>{matches.length.toLocaleString()} records · Page {page+1} of {Math.max(1,Math.ceil(matches.length/pageSize))}</span>
          <button className="btn" disabled={!page} onClick={()=>setPage(page-1)}>Previous</button>
          <button className="btn" disabled={(page+1)*pageSize>=matches.length} onClick={()=>setPage(page+1)}>Next</button>
        </div>
      </>}
    </dialog>
  </>;
}
