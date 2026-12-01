export const dailyChecks=Object.freeze([
 {key:'availability',title:'Check low and out-of-stock shelf items; record physical availability'},
 {key:'replenishment',title:'Review requisitions, open stock orders and expected deliveries'},
 {key:'accuracy',title:'Spot-check physical stock against recorded quantities'},
 {key:'exceptions',title:'Review damaged, misplaced, slow-moving and discrepant stock'}
]);
export const workKinds=['Cycle count','Investigation','Corrective action','Requisition follow-up'];
export const workStatuses=['all','Pending','Submitted','Verified','Cancelled'];
export const sastDay=(date=new Date())=>new Date(date.getTime()+7200000).toISOString().slice(0,10);
export function validDay(v){if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v)||v<'2000-01-01'||v>'2100-12-31')return false;const d=new Date(v+'T00:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===v;}
export function workText(v,min,max){return typeof v==='string'&&v.trim().length>=min&&v.trim().length<=max&&!/[\u0000-\u0008\u000b-\u001f\u007f]/.test(v);}
export function workActions(row,email,manager,write){if(!write)return [];const actor=email.toLowerCase(),assigned=row.assignee.toLowerCase()===actor,submitter=row.submitted_by.toLowerCase()===actor;return row.status==='Pending'?[...(assigned?['submit']:[]),...(manager?['cancel','reassign']:[])]:row.status==='Submitted'&&manager&&!submitter&&!assigned?['verify','reopen']:[];}
export const workInsertSql=`INSERT INTO stock_checker_work(id,branch_name,department,kind,check_key,title,due_date,assignee,created_by,created_at,last_actor,last_at,last_note) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT DO NOTHING`;
// An as-of due-date view, using CURRENT statuses (not historic point-in-time reconstruction).
const scope=`WITH scoped AS (SELECT value branch FROM json_each(?)), work AS (SELECT w.* FROM stock_checker_work w JOIN scoped s ON s.branch=w.branch_name WHERE w.due_date<=? AND (w.due_date=? OR w.status IN ('Pending','Submitted')) AND (?='' OR lower(w.assignee)=lower(?)))`;
export const workRowsSql=scope+` SELECT * FROM work WHERE (?='all' OR status=?) AND (?='' OR instr(lower(department),?)>0) ORDER BY CASE status WHEN 'Pending' THEN 0 WHEN 'Submitted' THEN 1 ELSE 2 END,due_date,department,created_at,id LIMIT 51 OFFSET ?`;
export const workSummarySql=scope+` SELECT s.branch AS branch_name,count(w.id) total,coalesce(sum(w.status='Pending'),0) pending,coalesce(sum(w.status='Submitted'),0) submitted,coalesce(sum(w.status='Verified'),0) verified,coalesce(sum(w.status='Cancelled'),0) cancelled,coalesce(sum(w.due_date<? AND w.status IN ('Pending','Submitted')),0) overdue FROM scoped s LEFT JOIN work w ON w.branch_name=s.branch GROUP BY s.branch ORDER BY s.branch`;
export const workBindings=(branches,day,assignee='')=>[JSON.stringify(branches),day,day,assignee,assignee];
export const workUpdateSql=`UPDATE stock_checker_work SET status=?,assignee=?,last_actor=?,last_at=?,last_note=?,evidence=?,submitted_by=?,version=version+1 WHERE id=? AND branch_name=? AND version=? AND status=?`;
export const cycleEvidenceSql=`SELECT id,reference FROM stock_take_sessions WHERE branch_name=? AND reference=? COLLATE NOCASE AND count_type='Cycle' AND status='Approved' AND department=? COLLATE NOCASE AND julianday(approved_at)>=julianday(?)`;
