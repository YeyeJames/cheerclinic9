
import React, { useState, useMemo } from 'react';
import { format, addDays, startOfWeek, endOfWeek, eachDayOfInterval, isSameDay, parseISO, isToday, startOfMonth, endOfMonth, isSameMonth } from 'date-fns';
import { zhTW } from 'date-fns/locale';
import { ChevronLeft, ChevronRight, Plus, Pencil, Trash2, DoorOpen, Save, CheckCircle, RotateCcw, Calendar as CalendarIcon, Filter } from 'lucide-react';
import { Appointment, Therapist, Treatment, ScheduleItem, User } from '../types.ts';
import { Modal } from './ui/Modal.tsx';

interface ScheduleViewProps {
  currentUser: User;
  therapists: Therapist[];
  treatments: Treatment[];
  appointments: Appointment[];
  onSave: (appointments: Appointment[], logInfo?: { action: string, details: string }) => void;
}

const CLINIC_ROOMS = ['二診', '3-1', '3-2', '3-3', 'rTMS室'];

export const ScheduleView: React.FC<ScheduleViewProps> = ({ currentUser, therapists, treatments, appointments, onSave }) => {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [viewMode, setViewMode] = useState<'day' | 'week' | 'month'>('day');
  const [filterTherapistId, setFilterTherapistId] = useState<string>(
    (currentUser.role === 'Therapist' && currentUser.linkedTherapistId) ? currentUser.linkedTherapistId : 'all'
  );

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingAppt, setEditingAppt] = useState<Appointment | null>(null);

  const canEdit = currentUser.role !== 'Therapist';

  const getTherapist = (id: string) => therapists.find(t => t.id === id);
  const getTreatment = (id: string) => treatments.find(t => t.id === id);

  const [newAppt, setNewAppt] = useState({
    patientName: '',
    therapistId: '',
    treatmentId: '',
    time: '09:00',
    date: format(new Date(), 'yyyy-MM-dd'),
    room: '3-1',
    notes: ''
  });

  const filteredAppointments = useMemo(() => {
    let filtered = appointments;
    if (filterTherapistId !== 'all') {
      filtered = filtered.filter(a => a.therapistId === filterTherapistId);
    }
    return filtered.sort((a, b) => a.time.localeCompare(b.time));
  }, [appointments, filterTherapistId]);

  const getDailyItems = (date: Date) => {
    const dayAppts = filteredAppointments.filter(a => isSameDay(parseISO(a.date), date));
    const items: ScheduleItem[] = [];
    const processedIds = new Set<string>();

    dayAppts.forEach(appt => {
      if (processedIds.has(appt.id)) return;
      const treatment = getTreatment(appt.treatmentId);
      
      if (treatment?.isGroupTherapy) {
        const members = dayAppts.filter(m => 
          m.time === appt.time && 
          m.therapistId === appt.therapistId && 
          m.treatmentId === appt.treatmentId
        );
        items.push({
          type: 'group',
          time: appt.time,
          therapistId: appt.therapistId,
          treatmentId: appt.treatmentId,
          room: appt.room,
          appointments: members
        });
        members.forEach(m => processedIds.add(m.id));
      } else {
        items.push({ type: 'single', appointment: appt });
        processedIds.add(appt.id);
      }
    });
    return items;
  };

  const dailyItems = useMemo(() => getDailyItems(currentDate), [filteredAppointments, currentDate, treatments]);

  const handleNavigate = (direction: number) => {
    if (viewMode === 'day') setCurrentDate(addDays(currentDate, direction));
    else if (viewMode === 'week') setCurrentDate(addDays(currentDate, direction * 7));
    else setCurrentDate(addDays(currentDate, direction * 30));
  };

  const handleDelete = (id: string) => {
    const appt = appointments.find(a => a.id === id);
    if (window.confirm(`確定要刪除「${appt?.patientName}」的預約紀錄嗎？`)) {
      onSave(appointments.filter(a => a.id !== id), { action: '刪除預約', details: appt?.patientName || '' });
      setIsEditModalOpen(false);
      return true;
    }
    return false;
  };

  const handleEditSave = () => {
    if (!editingAppt) return;
    onSave(appointments.map(a => a.id === editingAppt.id ? editingAppt : a), { action: '修改預約', details: editingAppt.patientName });
    setIsEditModalOpen(false);
  };

  const handleSaveNew = () => {
    const tr = getTreatment(newAppt.treatmentId);
    if (!tr || !newAppt.patientName || !newAppt.therapistId) return;
    const appt: Appointment = {
      id: Date.now().toString(),
      patientName: newAppt.patientName,
      therapistId: newAppt.therapistId,
      treatmentId: newAppt.treatmentId,
      date: newAppt.date,
      time: newAppt.time,
      status: 'Scheduled',
      priceSnapshot: tr.patientPrice,
      wageSnapshot: tr.therapistFee,
      room: newAppt.room,
      notes: newAppt.notes
    };
    onSave([...appointments, appt], { action: '新增預約', details: `${appt.patientName}` });
    setIsAddModalOpen(false);
    setNewAppt(prev => ({ ...prev, patientName: '', notes: '' }));
  };

  const handleStatusChange = (id: string, status: Appointment['status']) => {
    onSave(appointments.map(a => a.id === id ? { ...a, status } : a), { action: '狀態變更', details: `ID ${id} -> ${status}` });
  };

  const StatusBadge = ({ status }: { status: string }) => {
    const styles: any = {
      Scheduled: 'bg-blue-50 text-blue-600 border-blue-100',
      Completed: 'bg-green-50 text-green-600 border-green-100',
      Cancelled: 'bg-red-50 text-red-600 border-red-100',
      NoShow: 'bg-gray-50 text-gray-500 border-gray-100'
    };
    const labels: any = { Scheduled: '預約中', Completed: '已完成', Cancelled: '取消', NoShow: '未到' };
    return <span className={`text-[10px] px-2 py-0.5 rounded-full border font-bold ${styles[status]}`}>{labels[status]}</span>;
  };

  return (
    <div className="space-y-6">
      {/* 頂部控制列 */}
      <div className="flex flex-col lg:flex-row justify-between items-center gap-4 bg-white/80 backdrop-blur-md p-4 rounded-3xl border border-stone-100 shadow-sm sticky top-0 z-20">
        <div className="flex items-center space-x-3">
          <button onClick={() => handleNavigate(-1)} className="p-2 hover:bg-white rounded-xl shadow-sm transition-all"><ChevronLeft className="w-5 h-5"/></button>
          <div className="text-xl font-black w-48 text-center text-stone-800 flex flex-col">
            <span>{format(currentDate, viewMode === 'month' ? 'yyyy / MM' : 'MM/dd (eee)', { locale: zhTW })}</span>
            {isToday(currentDate) && <span className="text-[10px] text-cheer-orange uppercase tracking-widest font-bold">Today</span>}
          </div>
          <button onClick={() => handleNavigate(1)} className="p-2 hover:bg-white rounded-xl shadow-sm transition-all"><ChevronRight className="w-5 h-5"/></button>
        </div>

        <div className="flex items-center space-x-4">
          <div className="bg-stone-100 p-1 rounded-2xl flex">
            {(['day', 'week', 'month'] as const).map(m => (
              <button key={m} onClick={() => setViewMode(m)} className={`px-5 py-2 rounded-xl text-sm font-bold transition-all ${viewMode === m ? 'bg-white text-stone-800 shadow-sm' : 'text-stone-400 hover:text-stone-600'}`}>{m === 'day' ? '日' : m === 'week' ? '週' : '月'}</button>
            ))}
          </div>
          
          <div className="flex items-center bg-white border border-stone-200 px-3 py-2 rounded-2xl shadow-sm">
             <Filter className="w-4 h-4 text-stone-300 mr-2" />
             <select value={filterTherapistId} onChange={e => setFilterTherapistId(e.target.value)} className="bg-transparent font-bold text-stone-600 outline-none text-sm cursor-pointer">
                <option value="all">所有治療師</option>
                {therapists.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
             </select>
          </div>

          {canEdit && (
            <button onClick={() => setIsAddModalOpen(true)} className="bg-stone-800 text-white p-3 rounded-2xl hover:bg-stone-900 shadow-lg active:scale-95 transition-all">
              <Plus className="w-6 h-6" />
            </button>
          )}
        </div>
      </div>

      {/* 視圖內容 */}
      <div className="space-y-4">
        {viewMode === 'day' && (
          <div className="space-y-4">
            {dailyItems.length === 0 && (
              <div className="text-center py-32 bg-stone-50/50 rounded-5xl border-2 border-dashed border-stone-100 italic text-stone-300 font-bold">本日暫無預約</div>
            )}
            {dailyItems.map((item, idx) => (
              <div key={idx} className="bg-white p-5 rounded-[2rem] border border-stone-100 shadow-sm flex flex-col md:flex-row justify-between items-center group hover:border-cheer-yellow transition-all gap-4">
                <div className="flex items-center space-x-6 w-full">
                  <div className="text-2xl font-black text-stone-800 bg-stone-50 p-4 rounded-3xl w-24 text-center shadow-inner border border-stone-100">
                    {item.type === 'single' ? item.appointment.time : item.time}
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center space-x-3 mb-1">
                       <h3 className="text-xl font-bold text-stone-800">{item.type === 'single' ? item.appointment.patientName : `${getTreatment(item.treatmentId)?.name} 團體`}</h3>
                       {item.type === 'single' && <StatusBadge status={item.appointment.status} />}
                    </div>
                    <div className="text-sm text-stone-400 font-medium">
                       {getTherapist(item.type === 'single' ? item.appointment.therapistId : item.therapistId)?.name} • {getTreatment(item.type === 'single' ? item.appointment.treatmentId : item.treatmentId)?.name}
                       {item.room && <span className="ml-3 text-[10px] bg-stone-100 px-2 py-0.5 rounded uppercase font-bold text-stone-500">{item.room}</span>}
                    </div>
                  </div>
                </div>
                <div className="flex space-x-2 md:opacity-0 group-hover:opacity-100 transition-opacity">
                   {item.type === 'single' && (
                     <>
                        <button onClick={() => handleStatusChange(item.appointment.id, 'Completed')} className="p-3 bg-green-50 text-green-600 rounded-2xl hover:bg-green-100 shadow-sm"><CheckCircle className="w-5 h-5"/></button>
                        {canEdit && <button onClick={() => { setEditingAppt(item.appointment); setIsEditModalOpen(true); }} className="p-3 bg-stone-50 text-stone-400 hover:text-stone-800 rounded-2xl"><Pencil className="w-5 h-5"/></button>}
                     </>
                   )}
                </div>
              </div>
            ))}
          </div>
        )}

        {viewMode === 'week' && (
          <div className="grid grid-cols-1 md:grid-cols-7 gap-4">
             {eachDayOfInterval({ start: startOfWeek(currentDate), end: endOfWeek(currentDate) }).map(day => {
               const dayItems = getDailyItems(day);
               return (
                 <div key={day.toString()} className={`bg-white/60 p-4 rounded-3xl border ${isToday(day) ? 'border-cheer-orange bg-white shadow-md' : 'border-stone-100'}`}>
                    <div className={`text-center font-black mb-4 ${isToday(day) ? 'text-cheer-orange' : 'text-stone-400'}`}>
                      <div className="text-xs uppercase">{format(day, 'eee', { locale: zhTW })}</div>
                      <div className="text-xl">{format(day, 'dd')}</div>
                    </div>
                    <div className="space-y-2">
                       {dayItems.map((item: any, i) => (
                         <div key={i} className="text-[10px] bg-stone-800 text-white p-2 rounded-xl font-bold truncate">
                           {item.time || item.appointment?.time} {item.appointment?.patientName || '團體'}
                         </div>
                       ))}
                    </div>
                 </div>
               );
             })}
          </div>
        )}

        {viewMode === 'month' && (
          <div className="bg-white rounded-[2.5rem] border border-stone-100 shadow-sm overflow-hidden p-6">
             <div className="grid grid-cols-7 gap-2">
                {eachDayOfInterval({ start: startOfWeek(startOfMonth(currentDate)), end: endOfWeek(endOfMonth(currentDate)) }).map((day, idx) => {
                  const dayItems = getDailyItems(day);
                  const isCurrentMonth = isSameMonth(day, currentDate);
                  return (
                    <div key={idx} onClick={() => { if(isCurrentMonth) { setCurrentDate(day); setViewMode('day'); } }} className={`min-h-[100px] p-2 rounded-2xl border transition-all cursor-pointer ${isCurrentMonth ? (isToday(day) ? 'border-cheer-orange bg-orange-50/20' : 'border-stone-50 hover:bg-stone-50') : 'opacity-10 pointer-events-none'}`}>
                      <div className={`text-xs font-black mb-1 ${isToday(day) ? 'text-cheer-orange' : 'text-stone-400'}`}>{format(day, 'd')}</div>
                      <div className="flex flex-wrap gap-1">
                        {dayItems.slice(0, 3).map((_, i) => <div key={i} className="w-1.5 h-1.5 rounded-full bg-stone-800" />)}
                      </div>
                    </div>
                  );
                })}
             </div>
          </div>
        )}
      </div>

      {/* 編輯視窗 */}
      <Modal isOpen={isEditModalOpen} onClose={() => setIsEditModalOpen(false)} title="預約編輯">
         {editingAppt && (
             <div className="space-y-6">
                 <div>
                    <label className="text-xs font-bold text-stone-300 uppercase block mb-1">個案姓名</label>
                    <input className="w-full bg-stone-50 border-b-2 border-stone-100 focus:border-cheer-orange p-3 font-bold text-2xl outline-none" value={editingAppt.patientName} onChange={e => setEditingAppt({...editingAppt, patientName: e.target.value})} />
                 </div>
                 <div className="grid grid-cols-2 gap-4">
                    <div>
                        <label className="text-xs font-bold text-stone-300 uppercase block mb-1">治療師</label>
                        <select className="w-full bg-stone-50 p-3 rounded-2xl font-bold" value={editingAppt.therapistId} onChange={e => setEditingAppt({...editingAppt, therapistId: e.target.value})}>
                            {therapists.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                        </select>
                    </div>
                    <div>
                        <label className="text-xs font-bold text-stone-300 uppercase block mb-1">療程</label>
                        <select className="w-full bg-stone-50 p-3 rounded-2xl font-bold" value={editingAppt.treatmentId} onChange={e => setEditingAppt({...editingAppt, treatmentId: e.target.value})}>
                             {treatments.filter(t => t.category === getTherapist(editingAppt.therapistId)?.category).map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                        </select>
                    </div>
                 </div>
                 <div className="grid grid-cols-3 gap-4">
                    <input type="date" className="bg-stone-50 p-3 rounded-2xl font-bold" value={editingAppt.date} onChange={e => setEditingAppt({...editingAppt, date: e.target.value})} />
                    <input type="time" className="bg-stone-50 p-3 rounded-2xl font-bold" value={editingAppt.time} onChange={e => setEditingAppt({...editingAppt, time: e.target.value})} />
                    <select className="bg-stone-50 p-3 rounded-2xl font-bold" value={editingAppt.room || '3-1'} onChange={e => setEditingAppt({...editingAppt, room: e.target.value})}>
                        {CLINIC_ROOMS.map(r => <option key={r} value={r}>{r}</option>)}
                    </select>
                 </div>
                 
                 <div className="flex gap-4 pt-6 border-t border-stone-100">
                    <button onClick={() => handleDelete(editingAppt.id)} className="flex-1 bg-red-50 text-red-500 py-4 rounded-3xl font-black flex items-center justify-center hover:bg-red-100 transition-colors">
                        <Trash2 className="w-5 h-5 mr-2" /> 刪除
                    </button>
                    <button onClick={handleEditSave} className="flex-[2] bg-stone-800 text-white py-4 rounded-3xl font-black flex items-center justify-center hover:bg-stone-900 shadow-xl">
                        <Save className="w-5 h-5 mr-2" /> 儲存變更
                    </button>
                 </div>
             </div>
         )}
      </Modal>

      {/* 新增視窗 */}
      <Modal isOpen={isAddModalOpen} onClose={() => setIsAddModalOpen(false)} title="新增預約">
          <div className="space-y-6">
              <input className="w-full bg-stone-50 p-4 rounded-3xl font-black text-2xl outline-none" placeholder="個案姓名" value={newAppt.patientName} onChange={e => setNewAppt({...newAppt, patientName: e.target.value})} />
              <div className="grid grid-cols-2 gap-4">
                <select className="bg-stone-50 p-4 rounded-3xl font-bold" value={newAppt.therapistId} onChange={e => setNewAppt({...newAppt, therapistId: e.target.value})}>
                    <option value="">選擇治療師</option>
                    {therapists.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
                <select className="bg-stone-50 p-4 rounded-3xl font-bold" value={newAppt.treatmentId} onChange={e => setNewAppt({...newAppt, treatmentId: e.target.value})} disabled={!newAppt.therapistId}>
                    <option value="">選擇療程</option>
                    {treatments.filter(t => t.category === getTherapist(newAppt.therapistId)?.category).map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-3 gap-4">
                 <input type="date" className="bg-stone-50 p-4 rounded-3xl font-bold" value={newAppt.date} onChange={e => setNewAppt({...newAppt, date: e.target.value})} />
                 <input type="time" className="bg-stone-50 p-4 rounded-3xl font-bold" value={newAppt.time} onChange={e => setNewAppt({...newAppt, time: e.target.value})} />
                 <select className="bg-stone-50 p-4 rounded-3xl font-bold" value={newAppt.room} onChange={e => setNewAppt({...newAppt, room: e.target.value})}>
                     {CLINIC_ROOMS.map(r => <option key={r} value={r}>{r}</option>)}
                 </select>
              </div>
              <button onClick={handleSaveNew} className="w-full bg-stone-800 text-white py-5 rounded-4xl font-black text-xl shadow-2xl hover:bg-stone-900 transition-all">確認排入</button>
          </div>
      </Modal>
    </div>
  );
};
