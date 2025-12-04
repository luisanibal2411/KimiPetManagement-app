
import React, { useState, useEffect } from 'react';
import { Pet } from '../types';
import { DOG_BREEDS, CAT_BREEDS } from '../constants';

interface InventoryProps {
  data: Pet[];
  onEdit: (pet: Pet) => void;
  onDelete: (id: string) => void;
  targetPetId?: string | null;
  onClearTarget?: () => void;
}

const Inventory: React.FC<InventoryProps> = ({ data, onEdit, onDelete, targetPetId, onClearTarget }) => {
  const [filter, setFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('Todos');
  const [breedFilter, setBreedFilter] = useState('Todas');
  const [dateType, setDateType] = useState<'entry' | 'sale'>('entry');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  
  // New Filters
  const [vaccine1Filter, setVaccine1Filter] = useState('Todos');
  const [vaccine2Filter, setVaccine2Filter] = useState('Todos');
  const [minDays, setMinDays] = useState('');
  const [maxDays, setMaxDays] = useState('');

  // Modals State
  const [viewingPet, setViewingPet] = useState<Pet | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteConfirmation, setDeleteConfirmation] = useState('');

  useEffect(() => {
    if (targetPetId) {
      const pet = data.find(p => p.id === targetPetId);
      if (pet) {
        setViewingPet(pet);
        // Clean up the target so it doesn't reopen if closed and re-rendered
        if (onClearTarget) onClearTarget();
      }
    }
  }, [targetPetId, data, onClearTarget]);

  const calculateDaysInVet = (pet: Pet) => {
    if (!pet.entryDate) return 0;
    const start = new Date(pet.entryDate);
    // If sold, use sale date as end, otherwise today
    const end = pet.saleDate ? new Date(pet.saleDate) : new Date();
    const diff = end.getTime() - start.getTime();
    return Math.floor(diff / (1000 * 3600 * 24));
  };

  const getVaccineStatus = (pet: Pet): 'ok' | 'upcoming' | 'overdue' => {
    if (pet.status !== 'Disponible') return 'ok';
    if (pet.vaccine1 && pet.vaccine1Date && !pet.vaccine2) {
       const v1 = new Date(pet.vaccine1Date);
       const next = new Date(v1);
       next.setDate(v1.getDate() + 15);
       next.setHours(0,0,0,0);
       
       const today = new Date();
       today.setHours(0,0,0,0);
       
       const diff = next.getTime() - today.getTime();
       const days = Math.ceil(diff / (1000 * 3600 * 24));

       if (days < -2) return 'overdue'; // More than 2 days late
       if (days <= 3) return 'upcoming'; // Within 3 days (future or immediate past)
    }
    return 'ok';
  };

  const filteredData = data.filter(p => {
    // 1. Text Search
    const matchesText = 
      (p.breed || '').toLowerCase().includes(filter.toLowerCase()) || 
      (p.clientName && p.clientName.toLowerCase().includes(filter.toLowerCase())) ||
      (p.microchip && p.microchip.includes(filter));
    
    // 2. Status
    const matchesStatus = statusFilter === 'Todos' || p.status === statusFilter;

    // 3. Date Range
    let matchesDate = true;
    if (startDate || endDate) {
        const dateStr = dateType === 'entry' ? p.entryDate : p.saleDate;
        if (!dateStr) {
            matchesDate = false; 
        } else {
             if (startDate && dateStr < startDate) matchesDate = false;
             if (endDate && dateStr > endDate) matchesDate = false;
        }
    }

    // 4. Breed Filter
    const matchesBreed = breedFilter === 'Todas' || p.breed === breedFilter;

    // 5. Vaccines
    const matchesVac1 = vaccine1Filter === 'Todos' 
      ? true 
      : vaccine1Filter === 'Si' ? p.vaccine1 : !p.vaccine1;
    
    const matchesVac2 = vaccine2Filter === 'Todos' 
      ? true 
      : vaccine2Filter === 'Si' ? p.vaccine2 : !p.vaccine2;

    // 6. Days in Vet
    let matchesDays = true;
    const days = calculateDaysInVet(p);
    if (minDays && days < Number(minDays)) matchesDays = false;
    if (maxDays && days > Number(maxDays)) matchesDays = false;

    return matchesText && matchesStatus && matchesDate && matchesBreed && matchesVac1 && matchesVac2 && matchesDays;
  });

  const handleExport = (format: 'csv' | 'xlsx', dataToExport: Pet[] = filteredData, filenamePrefix: string = 'kimipet_inventario') => {
    // Prepare Data
    const exportData = dataToExport.map(p => ({
      "ID": p.id,
      "Especie": p.species,
      "Raza": p.breed,
      "Sexo": p.sex,
      "Color": p.color,
      "F.Nacimiento": p.birthDate,
      "F.Ingreso": p.entryDate,
      "F.Venta": p.saleDate || '',
      "Días en Tienda": calculateDaysInVet(p),
      "Estado": p.status,
      "Microchip": p.microchip || '',
      "Costo Compra": p.costPet,
      "Costo Canil": p.costPurchase,
      "Envío KimiPet": p.costShippingStore,
      "Costo Total": p.costTotal.toFixed(2),
      "Precio Venta": p.priceSale,
      "Utilidad": p.utility.toFixed(2),
      "Cliente": p.clientName,
      "Teléfono": p.clientPhone,
      "Ciudad": p.city,
      "Vendedor": p.salesPerson,
      "Vacuna 1": p.vaccine1 ? 'Si' : 'No',
      "Vacuna 2": p.vaccine2 ? 'Si' : 'No'
    }));

    if (exportData.length === 0) {
      alert("No hay datos para exportar.");
      return;
    }

    if (format === 'xlsx') {
      if (typeof (window as any).XLSX !== 'undefined') {
        const wb = (window as any).XLSX.utils.book_new();
        const ws = (window as any).XLSX.utils.json_to_sheet(exportData);
        (window as any).XLSX.utils.book_append_sheet(wb, ws, "Inventario");
        (window as any).XLSX.writeFile(wb, `${filenamePrefix}.xlsx`);
      } else {
        alert("Error: Librería XLSX no cargada.");
      }
    } else {
      // CSV Fallback
      const headers = Object.keys(exportData[0]);
      const csvContent = "data:text/csv;charset=utf-8,\uFEFF" 
        + [headers.join(','), ...exportData.map(row => headers.map(fieldName => {
            const val = (row as any)[fieldName];
            return typeof val === 'string' ? `"${val.replace(/"/g, '""')}"` : val;
        }).join(','))].join('\n');
      
      const encodedUri = encodeURI(csvContent);
      const link = document.createElement("a");
      link.setAttribute("href", encodedUri);
      link.setAttribute("download", `${filenamePrefix}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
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

  const allBreeds = [...DOG_BREEDS, ...CAT_BREEDS].sort();

  return (
    <div className="bg-white rounded-lg shadow p-6 relative">
      
      {/* Filters Section */}
      <div className="flex flex-col gap-4 mb-6">
        
        {/* Row 1: Search, Export */}
        <div className="flex flex-col md:flex-row justify-between items-center gap-4">
             <div className="relative w-full md:w-96">
                <i className="fas fa-search absolute left-3 top-3 text-gray-400"></i>
                <input 
                  type="text" 
                  placeholder="Buscar por cliente, chip..." 
                  value={filter}
                  onChange={e => setFilter(e.target.value)}
                  className="pl-10 border rounded px-4 py-2 w-full focus:ring-2 focus:ring-indigo-500 outline-none"
                />
             </div>
             <div className="flex gap-2 items-center">
                <span className="text-xs font-bold text-gray-500 mr-1">Exportar Filtros:</span>
                <div className="flex rounded-md shadow-sm" role="group">
                  <button onClick={() => handleExport('xlsx')} className="px-4 py-2 text-sm font-medium text-gray-900 bg-white border border-gray-200 rounded-l-lg hover:bg-gray-100 hover:text-blue-700 focus:z-10 focus:ring-2 focus:ring-blue-700 focus:text-blue-700">
                    <i className="fas fa-file-excel text-green-600"></i> Excel
                  </button>
                  <button onClick={() => handleExport('csv')} className="px-4 py-2 text-sm font-medium text-gray-900 bg-white border border-gray-200 rounded-r-lg hover:bg-gray-100 hover:text-blue-700 focus:z-10 focus:ring-2 focus:ring-blue-700 focus:text-blue-700">
                    <i className="fas fa-file-csv text-blue-600"></i> CSV
                  </button>
                </div>
                
                {/* Specific shortcut for available report */}
                <button 
                  onClick={() => {
                     const available = data.filter(p => p.status === 'Disponible');
                     handleExport('xlsx', available, 'kimipet_reporte_disponibles');
                  }} 
                  className="ml-2 bg-yellow-500 text-white px-3 py-2 rounded text-sm hover:bg-yellow-600 shadow-sm"
                  title="Reporte rápido de mascotas disponibles"
                >
                  <i className="fas fa-clipboard-list"></i> Disp.
                </button>
             </div>
        </div>

        {/* Row 2: Advanced Filters Grid */}
        <div className="bg-gray-50 p-4 rounded border border-gray-100 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            
            {/* Group 1: Status & Breed */}
            <div>
               <label className="block text-xs font-bold text-gray-600 mb-1">Estado</label>
               <select 
                 value={statusFilter}
                 onChange={e => setStatusFilter(e.target.value)}
                 className="w-full border rounded px-2 py-1 text-sm focus:ring-1 focus:ring-indigo-500"
               >
                 <option value="Todos">Todos</option>
                 <option value="Disponible">Disponible</option>
                 <option value="Vendido">Vendido</option>
                 <option value="Reservado">Reservado</option>
               </select>
            </div>

            <div>
               <label className="block text-xs font-bold text-gray-600 mb-1">Raza</label>
               <select 
                 value={breedFilter}
                 onChange={e => setBreedFilter(e.target.value)}
                 className="w-full border rounded px-2 py-1 text-sm focus:ring-1 focus:ring-indigo-500"
               >
                 <option value="Todas">Todas</option>
                 {allBreeds.map(b => <option key={b} value={b}>{b}</option>)}
               </select>
            </div>

            {/* Group 2: Vaccines */}
            <div className="flex gap-2">
               <div className="flex-1">
                 <label className="block text-xs font-bold text-gray-600 mb-1">Vacuna I</label>
                 <select value={vaccine1Filter} onChange={e => setVaccine1Filter(e.target.value)} className="w-full border rounded px-2 py-1 text-sm">
                   <option value="Todos">Todas</option>
                   <option value="Si">Si</option>
                   <option value="No">No</option>
                 </select>
               </div>
               <div className="flex-1">
                 <label className="block text-xs font-bold text-gray-600 mb-1">Vacuna II</label>
                 <select value={vaccine2Filter} onChange={e => setVaccine2Filter(e.target.value)} className="w-full border rounded px-2 py-1 text-sm">
                   <option value="Todos">Todas</option>
                   <option value="Si">Si</option>
                   <option value="No">No</option>
                 </select>
               </div>
            </div>

            {/* Group 3: Days in Vet */}
            <div>
               <label className="block text-xs font-bold text-gray-600 mb-1">Días en Veterinaria</label>
               <div className="flex items-center gap-1">
                 <input type="number" placeholder="Min" value={minDays} onChange={e => setMinDays(e.target.value)} className="w-full border rounded px-2 py-1 text-sm" />
                 <span className="text-gray-400">-</span>
                 <input type="number" placeholder="Max" value={maxDays} onChange={e => setMaxDays(e.target.value)} className="w-full border rounded px-2 py-1 text-sm" />
               </div>
            </div>
        </div>

        {/* Row 3: Date Filters */}
        <div className="flex flex-col md:flex-row gap-4 items-center bg-gray-50 p-3 rounded border border-gray-100">
            <div className="flex items-center gap-2 whitespace-nowrap">
                <span className="text-sm font-medium text-gray-700"><i className="far fa-calendar-alt mr-1"></i> Tipo Fecha:</span>
                <select 
                    value={dateType} 
                    onChange={e => setDateType(e.target.value as 'entry' | 'sale')} 
                    className="border rounded px-2 py-1 text-sm bg-white"
                >
                    <option value="entry">Fecha Ingreso</option>
                    <option value="sale">Fecha Venta</option>
                </select>
            </div>
            
            <div className="flex items-center gap-2 w-full md:w-auto">
                <span className="text-sm text-gray-600">Del:</span>
                <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className="border rounded px-2 py-1 text-sm flex-1" />
            </div>

            <div className="flex items-center gap-2 w-full md:w-auto">
                <span className="text-sm text-gray-600">Al:</span>
                <input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} className="border rounded px-2 py-1 text-sm flex-1" />
            </div>
            
            <button 
                onClick={() => { setStartDate(''); setEndDate(''); }}
                className="text-xs text-red-500 hover:text-red-700 underline whitespace-nowrap"
            >
                Limpiar fechas
            </button>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Mascota</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Estado / Días</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Salud</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Costo Total</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Precios/Util.</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Datos Cliente</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Fechas</th>
              <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Acciones</th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {filteredData.map(pet => {
              const days = calculateDaysInVet(pet);
              const vaccineStatus = getVaccineStatus(pet);

              return (
                <tr key={pet.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center">
                      <div className="flex-shrink-0 h-10 w-10">
                        {pet.photoUrl ? (
                          <img className="h-10 w-10 rounded-full object-cover" src={pet.photoUrl} alt="" />
                        ) : (
                          <div className="h-10 w-10 rounded-full bg-gray-200 flex items-center justify-center text-gray-500">
                            <i className="fas fa-paw"></i>
                          </div>
                        )}
                      </div>
                      <div className="ml-4">
                        <div className="text-sm font-medium text-gray-900">{pet.breed}</div>
                        {/* Changed Species to Color */}
                        <div className="text-xs text-gray-500">{pet.color} • {pet.sex}</div>
                        {pet.microchip && <div className="text-xs text-indigo-500">#{pet.microchip}</div>}
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full 
                      ${pet.status === 'Disponible' ? 'bg-green-100 text-green-800' : 
                        pet.status === 'Vendido' ? 'bg-blue-100 text-blue-800' : 'bg-yellow-100 text-yellow-800'}`}>
                      {pet.status}
                    </span>
                    <div className="text-xs text-gray-500 mt-1">
                      {days} días en tienda
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex flex-col gap-1">
                       <span className={`text-xs ${pet.vaccine1 ? 'text-green-600' : 'text-red-400'}`}>
                         <i className={`fas ${pet.vaccine1 ? 'fa-check' : 'fa-times'}`}></i> Vacuna I
                       </span>
                       <span className={`text-xs ${pet.vaccine2 ? 'text-green-600' : 'text-red-400'}`}>
                         <i className={`fas ${pet.vaccine2 ? 'fa-check' : 'fa-times'}`}></i> Vacuna II
                       </span>
                       {vaccineStatus === 'upcoming' && (
                         <span className="text-xs text-yellow-600 font-bold">
                            <i className="fas fa-clock"></i> Vacuna próx.
                         </span>
                       )}
                       {vaccineStatus === 'overdue' && (
                         <span className="text-xs text-red-600 font-bold animate-pulse">
                            <i className="fas fa-exclamation-triangle"></i> Vencida {'>'}2d
                         </span>
                       )}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                     <span className="text-sm font-semibold text-gray-700">S/ {pet.costTotal?.toFixed(2)}</span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm text-gray-900">Venta: S/ {pet.priceSale}</div>
                    <div className={`text-xs ${pet.utility >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                      Utilidad: S/ {pet.utility.toFixed(2)}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                     {pet.clientName ? (
                         <div className="text-sm text-gray-900">
                             <div className="font-medium">{pet.clientName}</div>
                             <div className="text-xs text-gray-500"><i className="fas fa-phone-alt"></i> {pet.clientPhone || '-'}</div>
                             <div className="text-xs text-gray-500"><i className="fas fa-map-marker-alt"></i> {pet.city || '-'}</div>
                         </div>
                     ) : (
                         <span className="text-xs text-gray-400 italic">No asignado</span>
                     )}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-xs text-gray-500">Ing: {pet.entryDate}</div>
                    {pet.saleDate && <div className="text-xs text-gray-900 font-medium">Venta: {pet.saleDate}</div>}
                    {pet.deliveryDate && pet.status === 'Reservado' && <div className="text-xs text-orange-600 font-bold">Entrega: {pet.deliveryDate}</div>}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                    <button onClick={() => setViewingPet(pet)} className="text-gray-500 hover:text-gray-900 mr-3" title="Ver Detalles">
                       <i className="fas fa-eye"></i>
                    </button>
                    <button onClick={() => onEdit(pet)} className="text-indigo-600 hover:text-indigo-900 mr-3" title="Editar">
                      <i className="fas fa-edit"></i>
                    </button>
                    <button onClick={() => initiateDelete(pet.id)} className="text-red-600 hover:text-red-900" title="Eliminar">
                      <i className="fas fa-trash"></i>
                    </button>
                  </td>
                </tr>
              );
            })}
            {filteredData.length === 0 && (
              <tr>
                <td colSpan={8} className="px-6 py-10 text-center text-gray-500">
                  <i className="fas fa-search mb-2 text-2xl text-gray-300"></i>
                  <p>No se encontraron mascotas con los filtros seleccionados.</p>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* --- View Details Modal --- */}
      {viewingPet && (
        <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
             <div className="bg-indigo-700 p-4 text-white flex justify-between items-center rounded-t-lg">
                <h3 className="text-lg font-bold">Detalle Completo: {viewingPet.breed}</h3>
                <button onClick={() => setViewingPet(null)} className="text-white hover:text-gray-200">
                  <i className="fas fa-times text-xl"></i>
                </button>
             </div>
             <div className="p-6 space-y-4">
                <div className="flex gap-4">
                   {viewingPet.photoUrl ? (
                     <img src={viewingPet.photoUrl} alt="Pet" className="w-32 h-32 object-cover rounded-lg border" />
                   ) : (
                     <div className="w-32 h-32 bg-gray-200 rounded-lg flex items-center justify-center"><i className="fas fa-paw text-3xl text-gray-400"></i></div>
                   )}
                   <div className="flex-1">
                      <div className="grid grid-cols-2 gap-2 text-sm">
                         <div><strong>Estado:</strong> {viewingPet.status}</div>
                         <div><strong>Precio Venta:</strong> <span className="font-bold text-green-700">S/ {viewingPet.priceSale}</span></div>
                         <div><strong>Utilidad:</strong> <span className={`font-bold ${viewingPet.utility >= 0 ? 'text-green-600' : 'text-red-600'}`}>S/ {viewingPet.utility.toFixed(2)}</span></div>
                         <div><strong>Sexo:</strong> {viewingPet.sex}</div>
                         <div><strong>Color:</strong> {viewingPet.color}</div>
                         <div><strong>F. Nacimiento:</strong> {viewingPet.birthDate}</div>
                         <div><strong>Chip:</strong> {viewingPet.microchip || 'N/A'}</div>
                         <div><strong>Vendedor:</strong> {viewingPet.salesPerson}</div>
                         <div><strong>Fuente:</strong> {viewingPet.leadSource}</div>
                      </div>
                   </div>
                </div>

                {/* Client Data Section */}
                <div className="bg-blue-50 p-3 rounded text-sm text-gray-700 border border-blue-100">
                   <h4 className="font-bold text-blue-800 border-b border-blue-200 pb-1 mb-2">Datos del Cliente</h4>
                   <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                       <div><span className="text-xs text-gray-500 block">Nombre</span>{viewingPet.clientName || '-'}</div>
                       <div><span className="text-xs text-gray-500 block">Teléfono</span>{viewingPet.clientPhone || '-'}</div>
                       <div><span className="text-xs text-gray-500 block">Ciudad</span>{viewingPet.city || '-'}</div>
                   </div>
                </div>

                <div className="border-t pt-4">
                   <h4 className="font-bold text-gray-700 mb-2">Estructura de Costos</h4>
                   
                   {/* Collapsible Sections */}
                   <details className="group mb-2" open>
                      <summary className="flex justify-between items-center font-medium cursor-pointer list-none bg-gray-100 p-2 rounded hover:bg-gray-200">
                         <span className="text-sm font-bold text-gray-700">Costos Base</span>
                         <span className="transition group-open:rotate-180"><i className="fas fa-chevron-down text-xs"></i></span>
                      </summary>
                      <div className="text-sm bg-gray-50 p-3 mt-1 rounded grid grid-cols-2 md:grid-cols-3 gap-3 border border-gray-100">
                         <div><span className="block text-gray-500 text-xs">Compra Mascota</span> S/ {viewingPet.costPet}</div>
                         <div><span className="block text-gray-500 text-xs">Costo Canil</span> S/ {viewingPet.costPurchase}</div>
                         <div><span className="block text-gray-500 text-xs">Microchip</span> S/ {viewingPet.costMicrochip}</div>
                      </div>
                   </details>

                   <details className="group mb-2">
                      <summary className="flex justify-between items-center font-medium cursor-pointer list-none bg-gray-100 p-2 rounded hover:bg-gray-200">
                         <span className="text-sm font-bold text-gray-700">Costos Logísticos</span>
                         <span className="transition group-open:rotate-180"><i className="fas fa-chevron-down text-xs"></i></span>
                      </summary>
                      <div className="text-sm bg-gray-50 p-3 mt-1 rounded grid grid-cols-2 gap-3 border border-gray-100">
                         <div><span className="block text-gray-500 text-xs">Envío KimiPet</span> S/ {viewingPet.costShippingStore}</div>
                         <div><span className="block text-gray-500 text-xs">Envío Cliente</span> S/ {viewingPet.costShippingClient}</div>
                      </div>
                   </details>

                   <details className="group mb-2">
                      <summary className="flex justify-between items-center font-medium cursor-pointer list-none bg-gray-100 p-2 rounded hover:bg-gray-200">
                         <span className="text-sm font-bold text-gray-700">Costos Médicos y Mantenimiento</span>
                         <span className="transition group-open:rotate-180"><i className="fas fa-chevron-down text-xs"></i></span>
                      </summary>
                      <div className="text-sm bg-gray-50 p-3 mt-1 rounded grid grid-cols-2 gap-3 border border-gray-100">
                         <div><span className="block text-gray-500 text-xs">Vacunas ({viewingPet.vaccine1 ? '1' : '0'} + {viewingPet.vaccine2 ? '1' : '0'})</span> S/ {(viewingPet.vaccine1Cost || 0) + (viewingPet.vaccine2Cost || 0)}</div>
                         <div><span className="block text-gray-500 text-xs">Desparasitación</span> S/ {(viewingPet.deworming1Cost || 0) + (viewingPet.deworming2Cost || 0)}</div>
                         <div><span className="block text-gray-500 text-xs">Comida ({calculateDaysInVet(viewingPet)} días)</span> S/ {viewingPet.costFood.toFixed(2)}</div>
                         <div><span className="block text-gray-500 text-xs">Mantenimiento</span> S/ {viewingPet.costMaintenance.toFixed(2)}</div>
                      </div>
                   </details>
                </div>

                <div className="grid grid-cols-2 gap-4 bg-indigo-50 p-4 rounded text-center">
                    <div>
                        <div className="text-xs text-gray-500 uppercase font-bold">Costo Total</div>
                        <div className="text-xl font-bold text-red-600">S/ {viewingPet.costTotal.toFixed(2)}</div>
                    </div>
                    <div>
                        <div className="text-xs text-gray-500 uppercase font-bold">Utilidad</div>
                        <div className={`text-xl font-bold ${viewingPet.utility >= 0 ? 'text-green-600' : 'text-red-600'}`}>S/ {viewingPet.utility.toFixed(2)}</div>
                    </div>
                </div>
                
                {viewingPet.comments && (
                  <div className="bg-yellow-50 p-3 rounded text-sm text-gray-700 border border-yellow-100">
                     <span className="font-bold block mb-1">Comentarios:</span>
                     {viewingPet.comments}
                  </div>
                )}
             </div>
          </div>
        </div>
      )}

      {/* --- Delete Confirmation Modal --- */}
      {deletingId && (
        <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4">
           <div className="bg-white rounded-lg shadow-xl p-6 max-w-sm w-full">
              <h3 className="text-lg font-bold text-red-600 mb-2">Eliminar Mascota</h3>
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

    </div>
  );
};

export default Inventory;
