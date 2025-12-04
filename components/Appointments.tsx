
import React, { useState, useMemo, useEffect } from 'react';
import { Appointment, Species } from '../types';
import { DOG_BREEDS, CAT_BREEDS } from '../constants';

interface AppointmentsProps {
  appointments: Appointment[];
  onAdd: (apt: Appointment) => void;
  onUpdate: (apt: Appointment) => void;
  onDelete: (id: string) => void;
  targetAppointmentId?: string | null;
  onClearTarget?: () => void;
}

const Appointments: React.FC<AppointmentsProps> = ({ appointments, onAdd, onUpdate, onDelete, targetAppointmentId, onClearTarget }) => {
  // View State
  const [viewMode, setViewMode] = useState<'day' | 'week' | 'month'>('week');
  const [searchTerm, setSearchTerm] = useState('');
  const [currentDate, setCurrentDate] = useState(new Date());

  // Modal / Form State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [viewingApt, setViewingApt] = useState<Appointment | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  
  // Delete Confirmation State
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteConfirmation, setDeleteConfirmation] = useState('');

  const [formData, setFormData] = useState<Partial<Appointment>>({
    clientName: '',
    clientDni: '',
    clientPhone: '',
    clientCity: '',
    date: new Date().toISOString().split('T')[0],
    time: '10:00',
    type: 'Presencial',
    species: Species.CANINE,
    breed: '',
    sex: 'Macho',
    color: '',
    quotedPrice: 0,
    status: 'Pendiente',
    notes: '',
    reminder: 'none'
  });

  // Handle target navigation
  useEffect(() => {
    if (targetAppointmentId) {
       const apt = appointments.find(a => a.id === targetAppointmentId);
       if (apt) {
          setViewingApt(apt);
          if(onClearTarget) onClearTarget();
       }
    }
  }, [targetAppointmentId, appointments, onClearTarget]);

  // --- Filtering Logic ---
  
  const getStartAndEndDates = () => {
    const start = new Date(currentDate);
    const end = new Date(currentDate);
    
    start.setHours(0,0,0,0);
    end.setHours(23,59,59,999);

    if (viewMode === 'week') {
      const day = start.getDay(); // 0 is Sunday
      const diff = start.getDate() - day + (day === 0 ? -6 : 1); // Adjust when day is Sunday
      start.setDate(diff);
      end.setDate(start.getDate() + 6);
    } else if (viewMode === 'month') {
      start.setDate(1);
      end.setMonth(end.getMonth() + 1);
      end.setDate(0);
    }
    
    return { start, end };
  };

  const filteredAppointments = useMemo(() => {
    const { start, end } = getStartAndEndDates();
    const startStr = start.toISOString().split('T')[0];
    const endStr = end.toISOString().split('T')[0];

    return appointments.filter(apt => {
      // 1. Date Range
      if (apt.date < startStr || apt.date > endStr) return false;

      // 2. Search Term
      if (searchTerm) {
        const lower = searchTerm.toLowerCase();
        const matches = 
          apt.clientName.toLowerCase().includes(lower) || 
          apt.clientPhone.includes(lower) || 
          apt.date.includes(lower);
        if (!matches) return false;
      }

      return true;
    }).sort((a, b) => {
      // Sort by date then time
      if (a.date !== b.date) return a.date.localeCompare(b.date);
      return a.time.localeCompare(b.time);
    });
  }, [appointments, viewMode, currentDate, searchTerm]);

  // --- Alert Logic for Appointments View ---
  const appointmentAlerts = useMemo(() => {
    const today = new Date();
    today.setHours(0,0,0,0);
    const alerts: { apt: Appointment, message: string, type: 'warning' | 'danger' }[] = [];

    appointments.forEach(apt => {
      if (apt.status !== 'Pendiente') return;
      const aptDateParts = apt.date.split('-');
      const aptDate = new Date(Number(aptDateParts[0]), Number(aptDateParts[1]) - 1, Number(aptDateParts[2]));
      
      const diffTime = aptDate.getTime() - today.getTime();
      const daysLeft = Math.ceil(diffTime / (1000 * 3600 * 24));

      if (daysLeft < -2) {
          alerts.push({ apt, message: `Vencida hace ${Math.abs(daysLeft)} días`, type: 'danger' });
      } else if (daysLeft <= 3 && daysLeft >= 0) {
          alerts.push({ apt, message: daysLeft === 0 ? 'Es Hoy' : daysLeft === 1 ? 'Mañana' : `En ${daysLeft} días`, type: 'warning' });
      }
    });
    
    return alerts.sort((a,b) => (a.type === 'danger' ? -1 : 1));
  }, [appointments]);


  // --- Handlers ---

  const handlePrev = () => {
    const newDate = new Date(currentDate);
    if (viewMode === 'day') newDate.setDate(newDate.getDate() - 1);
    if (viewMode === 'week') newDate.setDate(newDate.getDate() - 7);
    if (viewMode === 'month') newDate.setMonth(newDate.getMonth() - 1);
    setCurrentDate(newDate);
  };

  const handleNext = () => {
    const newDate = new Date(currentDate);
    if (viewMode === 'day') newDate.setDate(newDate.getDate() + 1);
    if (viewMode === 'week') newDate.setDate(newDate.getDate() + 7);
    if (viewMode === 'month') newDate.setMonth(newDate.getMonth() + 1);
    setCurrentDate(newDate);
  };

  const openModal = (apt?: Appointment) => {
    if (apt) {
      setEditingId(apt.id);
      setFormData({ ...apt });
    } else {
      setEditingId(null);
      setFormData({
        clientName: '',
        clientDni: '',
        clientPhone: '',
        clientCity: '',
        date: new Date().toISOString().split('T')[0],
        time: '10:00',
        type: 'Presencial',
        species: Species.CANINE,
        breed: '',
        sex: 'Macho',
        color: '',
        quotedPrice: 0,
        status: 'Pendiente',
        notes: '',
        reminder: 'none'
      });
    }
    setIsModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.clientName || !formData.date) return;

    const payload = {
      ...formData,
      id: editingId || crypto.randomUUID(),
    } as Appointment;

    if (editingId) {
      onUpdate(payload);
    } else {
      onAdd(payload);
    }
    setIsModalOpen(false);
  };

  const initiateDelete = (id: string) => {
    setDeletingId(id);
    setDeleteConfirmation('');
  };

  const confirmDelete = () => {
    if (deletingId && deleteConfirmation.toUpperCase() === 'ELIMINAR') {
      onDelete(deletingId);
      setDeletingId(null);
    }
  };

  const getReminderLabel = (val?: string) => {
    switch(val) {
      case '1_hour': return '1 Hora antes';
      case '2_hours': return '2 Horas antes';
      case '1_day': return '1 Día antes';
      case '2_days': return '2 Días antes';
      default: return 'Sin recordatorio';
    }
  };

  const breeds = formData.species === Species.CANINE ? DOG_BREEDS : CAT_BREEDS;

  // View Title Helper
  const getTitle = () => {
    const options: Intl.DateTimeFormatOptions = { year: 'numeric', month: 'long', day: 'numeric' };
    if (viewMode === 'day') return currentDate.toLocaleDateString('es-ES', options);
    if (viewMode === 'month') return currentDate.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' });
    
    const { start, end } = getStartAndEndDates();
    return `Semana del ${start.getDate()} al ${end.toLocaleDateString('es-ES', options)}`;
  };

  return (
    <div className="space-y-6 relative">
      <div className="flex flex-col md:flex-row justify-between items-center gap-4 bg-white p-5 rounded-lg shadow">
         <div>
            <h2 className="text-2xl font-bold text-gray-800">Agendamiento</h2>
            <p className="text-sm text-gray-500">Gestión de citas y visitas</p>
         </div>
         <div className="flex gap-2">
            <button 
              onClick={() => openModal()}
              className="bg-indigo-600 text-white px-4 py-2 rounded font-bold shadow hover:bg-indigo-700 flex items-center gap-2"
            >
               <i className="fas fa-plus"></i> Nueva Cita
            </button>
         </div>
      </div>

      {/* Appointment Alerts Section */}
      {appointmentAlerts.length > 0 && (
         <div className="bg-white p-4 rounded shadow border-l-4 border-yellow-500">
            <h3 className="font-bold text-gray-800 mb-2 flex items-center gap-2">
               <i className="fas fa-bell text-yellow-600"></i> Alertas de Citas Pendientes
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
               {appointmentAlerts.map((alert, idx) => (
                  <div 
                    key={idx} 
                    onClick={() => setViewingApt(alert.apt)}
                    className={`p-3 rounded border flex justify-between items-center cursor-pointer hover:shadow-md transition-all ${alert.type === 'danger' ? 'bg-red-50 border-red-200' : 'bg-yellow-50 border-yellow-200'}`}
                  >
                     <div>
                        <div className="font-bold text-sm text-gray-800">{alert.apt.clientName}</div>
                        <div className={`text-xs font-bold ${alert.type === 'danger' ? 'text-red-700' : 'text-yellow-700'}`}>
                           {alert.message} ({alert.apt.date} {alert.apt.time})
                        </div>
                     </div>
                     <i className={`fas ${alert.type === 'danger' ? 'fa-exclamation-circle text-red-500' : 'fa-clock text-yellow-500'}`}></i>
                  </div>
               ))}
            </div>
         </div>
      )}

      {/* Controls Bar */}
      <div className="bg-white p-4 rounded-lg shadow flex flex-col lg:flex-row justify-between items-center gap-4">
         
         {/* View Toggles */}
         <div className="flex bg-gray-100 rounded p-1">
             <button onClick={() => setViewMode('day')} className={`px-4 py-1 text-sm font-medium rounded ${viewMode === 'day' ? 'bg-white shadow text-indigo-600' : 'text-gray-500'}`}>Día</button>
             <button onClick={() => setViewMode('week')} className={`px-4 py-1 text-sm font-medium rounded ${viewMode === 'week' ? 'bg-white shadow text-indigo-600' : 'text-gray-500'}`}>Semana</button>
             <button onClick={() => setViewMode('month')} className={`px-4 py-1 text-sm font-medium rounded ${viewMode === 'month' ? 'bg-white shadow text-indigo-600' : 'text-gray-500'}`}>Mes</button>
         </div>

         {/* Date Navigation */}
         <div className="flex items-center gap-4">
             <button onClick={handlePrev} className="text-gray-500 hover:text-indigo-600"><i className="fas fa-chevron-left fa-lg"></i></button>
             <span className="font-bold text-gray-800 capitalize min-w-[200px] text-center">{getTitle()}</span>
             <button onClick={handleNext} className="text-gray-500 hover:text-indigo-600"><i className="fas fa-chevron-right fa-lg"></i></button>
         </div>

         {/* Search */}
         <div className="relative w-full lg:w-64">
            <i className="fas fa-search absolute left-3 top-3 text-gray-400"></i>
            <input 
               type="text" 
               placeholder="Buscar cliente, fecha..." 
               value={searchTerm}
               onChange={e => setSearchTerm(e.target.value)}
               className="pl-10 border rounded px-3 py-2 w-full text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
            />
         </div>
      </div>

      {/* Appointments List/Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
         {filteredAppointments.map(apt => (
            <div key={apt.id} className="bg-white rounded-lg shadow border-l-4 border-indigo-500 p-4 hover:shadow-md transition-shadow relative group">
               <div className="flex justify-between items-start mb-2">
                  <div className="font-bold text-lg text-gray-800">{apt.time}</div>
                  <div className={`text-xs px-2 py-1 rounded-full font-bold
                     ${apt.status === 'Pendiente' ? 'bg-yellow-100 text-yellow-800' : 
                       apt.status === 'Completado' ? 'bg-green-100 text-green-800' : 
                       'bg-red-100 text-red-800'}`
                  }>
                     {apt.status}
                  </div>
               </div>
               
               <div className="mb-3">
                  <h3 className="font-bold text-gray-700">{apt.clientName}</h3>
                  <div className="text-sm text-gray-500 flex items-center gap-2">
                     <i className="fas fa-phone-alt text-xs"></i> {apt.clientPhone}
                  </div>
                  {apt.clientCity && (
                     <div className="text-sm text-gray-500 text-xs mt-1">
                        <i className="fas fa-map-marker-alt text-xs"></i> {apt.clientCity}
                     </div>
                  )}
               </div>

               <div className="bg-gray-50 p-2 rounded text-sm mb-3 border border-gray-100">
                  <div className="flex justify-between">
                     <span className="text-gray-500">Tipo:</span>
                     <span className="font-medium">{apt.type}</span>
                  </div>
                  <div className="flex justify-between">
                     <span className="text-gray-500">Interés:</span>
                     <span className="font-medium">{apt.breed}</span>
                  </div>
                  <div className="flex justify-between text-xs text-gray-400 mt-1">
                     <span>{apt.date}</span>
                  </div>
               </div>

               <div className="flex justify-end gap-2 border-t pt-2 mt-2">
                  <button onClick={() => setViewingApt(apt)} className="text-gray-500 hover:text-gray-700 text-sm font-medium flex items-center gap-1">
                     <i className="fas fa-eye"></i> Visualizar
                  </button>
                  <button onClick={() => openModal(apt)} className="text-indigo-600 hover:text-indigo-800 text-sm font-medium flex items-center gap-1">
                     <i className="fas fa-edit"></i> Editar
                  </button>
                  <button onClick={() => initiateDelete(apt.id)} className="text-red-500 hover:text-red-700 text-sm font-medium flex items-center gap-1">
                     <i className="fas fa-trash"></i> Eliminar
                  </button>
               </div>
            </div>
         ))}
         
         {filteredAppointments.length === 0 && (
            <div className="col-span-full py-12 text-center text-gray-400 bg-white rounded-lg border border-dashed border-gray-300">
               <i className="far fa-calendar-times text-4xl mb-3"></i>
               <p>No hay citas agendadas para este periodo.</p>
            </div>
         )}
      </div>

      {/* View Detail Modal */}
      {viewingApt && (
        <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4">
           <div className="bg-white rounded-lg shadow-xl w-full max-w-lg overflow-y-auto max-h-[90vh]">
              <div className="bg-gray-800 p-4 text-white flex justify-between items-center rounded-t-lg">
                 <h3 className="text-lg font-bold">Detalle de Cita</h3>
                 <button onClick={() => setViewingApt(null)} className="text-white hover:text-gray-200"><i className="fas fa-times"></i></button>
              </div>
              <div className="p-6 space-y-4">
                 <div className="flex items-center justify-between border-b pb-2">
                    <span className="text-2xl font-bold text-gray-800">{viewingApt.time}</span>
                    <span className={`px-3 py-1 rounded-full text-sm font-bold ${
                        viewingApt.status === 'Pendiente' ? 'bg-yellow-100 text-yellow-800' :
                        viewingApt.status === 'Completado' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                    }`}>{viewingApt.status}</span>
                 </div>
                 
                 <div>
                    <h4 className="font-bold text-indigo-700 mb-1">Cliente</h4>
                    <p className="text-gray-800"><span className="font-semibold">Nombre:</span> {viewingApt.clientName}</p>
                    <p className="text-gray-600"><span className="font-semibold">Teléfono:</span> {viewingApt.clientPhone}</p>
                    <p className="text-gray-600"><span className="font-semibold">DNI:</span> {viewingApt.clientDni || '-'}</p>
                    <p className="text-gray-600"><span className="font-semibold">Ciudad:</span> {viewingApt.clientCity || '-'}</p>
                 </div>

                 <div className="bg-gray-50 p-3 rounded">
                    <h4 className="font-bold text-indigo-700 mb-1">Interés Mascota</h4>
                    <p className="text-gray-700"><span className="font-semibold">Especie:</span> {viewingApt.species}</p>
                    <p className="text-gray-700"><span className="font-semibold">Raza:</span> {viewingApt.breed}</p>
                    <p className="text-gray-700"><span className="font-semibold">Sexo:</span> {viewingApt.sex}</p>
                    <p className="text-gray-700"><span className="font-semibold">Color:</span> {viewingApt.color || 'No especificado'}</p>
                    <p className="text-gray-700 mt-2"><span className="font-semibold">Precio Cotizado:</span> <span className="text-green-600 font-bold">S/ {viewingApt.quotedPrice}</span></p>
                    <p className="text-gray-500 text-xs mt-2 italic"><span className="font-semibold">Recordatorio:</span> {getReminderLabel(viewingApt.reminder)}</p>
                 </div>

                 {viewingApt.notes && (
                    <div className="bg-yellow-50 p-3 rounded border border-yellow-200">
                       <h4 className="font-bold text-yellow-800 mb-1">Notas Adicionales</h4>
                       <p className="text-sm text-gray-700 whitespace-pre-wrap">{viewingApt.notes}</p>
                    </div>
                 )}
                 
                 <div className="text-xs text-gray-400 text-right mt-4">
                    ID: {viewingApt.id} | Fecha: {viewingApt.date}
                 </div>

                 <div className="flex justify-end gap-2 mt-4">
                     <button onClick={() => { openModal(viewingApt); setViewingApt(null); }} className="px-4 py-2 bg-indigo-600 text-white rounded font-bold hover:bg-indigo-700">Editar</button>
                     <button onClick={() => { initiateDelete(viewingApt.id); setViewingApt(null); }} className="px-4 py-2 bg-red-600 text-white rounded font-bold hover:bg-red-700">Eliminar</button>
                 </div>
              </div>
           </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingId && (
        <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4">
           <div className="bg-white rounded-lg shadow-xl p-6 max-w-sm w-full">
              <h3 className="text-lg font-bold text-red-600 mb-2">Eliminar Cita</h3>
              <p className="text-sm text-gray-600 mb-4">Esta acción no se puede deshacer. Escribe <strong>ELIMINAR</strong> para confirmar.</p>
              <input 
                type="text" 
                value={deleteConfirmation}
                onChange={e => setDeleteConfirmation(e.target.value)}
                className="w-full border rounded px-3 py-2 mb-4 focus:ring-2 focus:ring-red-500 outline-none"
                placeholder="Escribe ELIMINAR"
              />
              <div className="flex justify-end gap-2">
                 <button onClick={() => setDeletingId(null)} className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded">Cancelar</button>
                 <button 
                    onClick={confirmDelete}
                    disabled={deleteConfirmation.toUpperCase() !== 'ELIMINAR'}
                    className="px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700 disabled:opacity-50 font-bold"
                 >
                    Confirmar
                 </button>
              </div>
           </div>
        </div>
      )}

      {/* Add/Edit Form Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4">
           <div className="bg-white rounded-lg shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
              <div className="bg-indigo-700 p-4 text-white flex justify-between items-center">
                 <h3 className="text-lg font-bold">{editingId ? 'Editar Cita' : 'Nueva Cita'}</h3>
                 <button onClick={() => setIsModalOpen(false)} className="text-white hover:text-gray-200"><i className="fas fa-times"></i></button>
              </div>
              
              <form onSubmit={handleSubmit} className="p-6 grid grid-cols-1 md:grid-cols-2 gap-4">
                 
                 <div className="col-span-full border-b pb-2 mb-2 font-bold text-gray-700">Datos Cliente Potencial</div>
                 
                 <div>
                    <label className="label-std">Nombre Cliente</label>
                    <input type="text" required value={formData.clientName} onChange={e => setFormData({...formData, clientName: e.target.value})} className="input-std" />
                 </div>
                 <div>
                    <label className="label-std">DNI</label>
                    <input type="text" value={formData.clientDni} onChange={e => setFormData({...formData, clientDni: e.target.value})} className="input-std" />
                 </div>
                 <div>
                    <label className="label-std">Teléfono</label>
                    <input type="text" required value={formData.clientPhone} onChange={e => setFormData({...formData, clientPhone: e.target.value})} className="input-std" />
                 </div>
                 <div>
                    <label className="label-std">Ciudad</label>
                    <input type="text" value={formData.clientCity} onChange={e => setFormData({...formData, clientCity: e.target.value})} className="input-std" placeholder="Ej. Lima" />
                 </div>

                 <div className="col-span-full border-b pb-2 mb-2 mt-2 font-bold text-gray-700">Detalles Cita</div>

                 <div>
                    <label className="label-std">Fecha Visita</label>
                    <input type="date" required value={formData.date} onChange={e => setFormData({...formData, date: e.target.value})} className="input-std" />
                 </div>
                 <div>
                    <label className="label-std">Hora Visita</label>
                    <input type="time" required value={formData.time} onChange={e => setFormData({...formData, time: e.target.value})} className="input-std" />
                 </div>
                 <div>
                    <label className="label-std">Tipo</label>
                    <select value={formData.type} onChange={e => setFormData({...formData, type: e.target.value as any})} className="input-std">
                       <option value="Presencial">Presencial</option>
                       <option value="Videollamada">Videollamada</option>
                    </select>
                 </div>
                 <div>
                    <label className="label-std">Estado</label>
                    <select value={formData.status} onChange={e => setFormData({...formData, status: e.target.value as any})} className="input-std">
                       <option value="Pendiente">Pendiente</option>
                       <option value="Completado">Completado</option>
                       <option value="Cancelado">Cancelado</option>
                       <option value="No Asistió">No Asistió</option>
                    </select>
                 </div>
                 <div>
                    <label className="label-std">Recordatorio</label>
                    <select value={formData.reminder || 'none'} onChange={e => setFormData({...formData, reminder: e.target.value})} className="input-std">
                       <option value="none">Sin recordatorio</option>
                       <option value="1_hour">1 Hora antes</option>
                       <option value="2_hours">2 Horas antes</option>
                       <option value="1_day">1 Día antes</option>
                       <option value="2_days">2 Días antes</option>
                    </select>
                 </div>

                 <div className="col-span-full border-b pb-2 mb-2 mt-2 font-bold text-gray-700">Interés Mascota</div>
                 
                 <div>
                    <label className="label-std">Especie</label>
                    <select value={formData.species} onChange={e => setFormData({...formData, species: e.target.value as any})} className="input-std">
                       <option value={Species.CANINE}>Canina</option>
                       <option value={Species.FELINE}>Felina</option>
                    </select>
                 </div>
                 <div>
                    <label className="label-std">Raza</label>
                    <select value={formData.breed} onChange={e => setFormData({...formData, breed: e.target.value})} className="input-std">
                       <option value="">Seleccione Raza</option>
                       {breeds.map(b => <option key={b} value={b}>{b}</option>)}
                    </select>
                 </div>
                 <div>
                    <label className="label-std">Sexo</label>
                    <select value={formData.sex} onChange={e => setFormData({...formData, sex: e.target.value as any})} className="input-std">
                       <option value="Macho">Macho</option>
                       <option value="Hembra">Hembra</option>
                    </select>
                 </div>
                 <div>
                    <label className="label-std">Color</label>
                    <input type="text" value={formData.color} onChange={e => setFormData({...formData, color: e.target.value})} className="input-std" placeholder="Ej. Blanco" />
                 </div>
                 <div>
                    <label className="label-std">Precio Indicado (S/)</label>
                    <input type="number" value={formData.quotedPrice} onChange={e => setFormData({...formData, quotedPrice: Number(e.target.value)})} className="input-std" />
                 </div>
                 
                 <div className="col-span-full mt-2">
                    <label className="label-std">Notas Adicionales</label>
                    <textarea 
                      value={formData.notes} 
                      onChange={e => setFormData({...formData, notes: e.target.value})} 
                      className="input-std h-24"
                      placeholder="Detalles sobre preferencias del cliente, preguntas, etc."
                    />
                 </div>
                 
                 <div className="col-span-full mt-4 flex justify-end gap-3">
                    <button type="button" onClick={() => setIsModalOpen(false)} className="px-4 py-2 border rounded hover:bg-gray-100">Cancelar</button>
                    <button type="submit" className="px-6 py-2 bg-indigo-600 text-white rounded font-bold hover:bg-indigo-700">Guardar Cita</button>
                 </div>

              </form>
           </div>
        </div>
      )}
      
      <style>{`
        .label-std { display: block; font-size: 0.75rem; font-weight: 700; color: #4B5563; margin-bottom: 0.25rem; }
        .input-std { width: 100%; border: 1px solid #D1D5DB; border-radius: 0.375rem; padding: 0.5rem; font-size: 0.875rem; outline: none; transition: border-color 0.2s; }
        .input-std:focus { border-color: #4F46E5; box-shadow: 0 0 0 1px #4F46E5; }
      `}</style>
    </div>
  );
};

export default Appointments;