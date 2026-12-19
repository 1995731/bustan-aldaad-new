export function speechFor(q) {
  if (typeof q==='string') return q;
  if (q.audio && q.type==="fill") return "استمع إلى الكلمة ثم اكتبها.";
  let prompt=q.prompt.replace("ا_ْقَهْوَةُ","الكلمة المعروضة").replace(/_+/g," فراغ ");
  const list=items=>items.join("، ")+".";
  if(q.pairs) return prompt+" الكلمات. "+list(q.pairs.map(p=>p[0]))+" الخيارات. "+list([...new Set(q.pairs.map(p=>p[1]))].sort((a,b)=>a.localeCompare(b,"ar")));
  return q.answers ? prompt+" "+list(q.answers) : prompt;
}
export const written=task=>"اكتب بخطّ النّسخ، "+({"جـ":"الجيم في أول الكلمة","حـ":"الحاء في أول الكلمة","ج":"حرف الجيم","ح":"حرف الحاء"}[task] || task);
export const blanks=book=>"أكمل النّص. "+book.segments.join(" فراغ ")+" اختر من الكلمات الآتية. "+book.bank.join("، ")+".";
