
import React, { useMemo, useState, useEffect } from 'react';
import { Pet, Expense, Appointment } from '../types';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';

interface DashboardProps {
  data: Pet[];
  expenses: Expense[];
  appointments: Appointment[];
  onNavigateToPet: (id: string) => void;
  onNavigateToAppointment: (id: string) => void;
}

const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884d8', '#82ca9d', '#ffc658', '#8dd1e1', '#a4de6c', '#d0ed57'];

const Dashboard: React.FC<DashboardProps> = ({ data, expenses, appointments, onNavigateToPet, onNavigateToAppointment }) => {
  // Global Dashboard Filters - Defaults to Current Month
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  // Alert Preferences
  const [alertPrefs, setAlertPrefs] = useState<{vaccines: boolean; reservations: boolean}>({
    vaccines: true,
    reservations: true
  });
  const [showSettings, setShowSettings] = useState(false);

  useEffect(() => {
    // Set default to current month
    const date = new Date();
    const firstDay = new Date(date.getFullYear(), date.getMonth(), 1);
    const lastDay = new Date(date.getFullYear(), date.getMonth() + 1, 0);
    setStartDate(firstDay.toISOString().split('T')[0]);
    setEndDate(lastDay.toISOString().split('T')[0]);
    
    // Request Notification Permission
    if ('Notification' in window && Notification.permission !== 'granted') {
      Notification.requestPermission();
    }

    // Load prefs
    const savedPrefs = localStorage.getItem('kimipet_alert_prefs');
    if (savedPrefs) {
      setAlertPrefs(JSON.parse(savedPrefs));
    }
  }, []);

  const toggleAlertPref = (key: 'vaccines' | 'reservations') => {
    setAlertPrefs(prev => {
      const next = { ...prev, [key]: !prev[key] };
      localStorage.setItem('kimipet_alert_prefs', JSON.stringify(next));
      return next;
    });
  };

  // Filter Data based on Global Dates
  const filteredPets = useMemo(() => {
    if (!startDate || !endDate) return data;
    return data.filter(p => {
       // Only filter sold pets by saleDate for stats, but we keep all for other logic if needed?
       // For dashboard stats we usually care about what happened in the period.
       // However, this memo is not used directly for all stats, 'stats' memo handles its own filtering.
       return true; 
    });
  }, [data, startDate, endDate]);

  const filteredExpenses = useMemo(() => {
    if (!startDate || !endDate) return expenses;
    return expenses.filter(e => e.date >= startDate && e.date <= endDate);
  }, [expenses, startDate, endDate]);

  const stats = useMemo(() => {
    // 1. Filtered Lists for specific metrics
    const soldInPeriod = data.filter(p => p.status === 'Vendido' && p.saleDate && p.saleDate >= startDate && p.saleDate <= endDate);
    
    // Sales Revenue
    const totalSoldPeriod = soldInPeriod.length;
    const totalSalesPeriod = soldInPeriod.reduce((acc, curr) => acc + (curr.priceSale || 0), 0);
    
    // NEW METRICS
    const totalCostPetPeriod = soldInPeriod.reduce((acc, curr) => acc + (curr.costPet || 0), 0);
    const totalShippingStorePeriod = soldInPeriod.reduce((acc, curr) => acc + (curr.costShippingStore || 0), 0);
    
    // Cost of Goods Sold (COGS) - Direct cost of the pets sold
    const costOfGoodsSold = soldInPeriod.reduce((acc, curr) => acc + (curr.costTotal || 0), 0);
    
    // Operating Expenses (Other Expenses)
    const totalOtherExpenses = filteredExpenses.reduce((acc, curr) => acc + curr.amount, 0);

    // Total Costs (For visual aggregation)
    const totalCostsPeriod = costOfGoodsSold + totalOtherExpenses;

    // Gross Utility (Utilidad Bruta) = Sales - Direct Costs of Pets
    const grossUtility = totalSalesPeriod - costOfGoodsSold;

    // Net Utility (Utilidad Neta) = Gross Utility - Other Expenses
    const netUtility = grossUtility - totalOtherExpenses;

    // Reservations (Snapshot, but useful)
    const reservedPets = data.filter(p => p.status === 'Reservado');
    const reservedCount = reservedPets.length;
    // Use reservationAmount for the sum, not priceSale
    const reservedAmount = reservedPets.reduce((acc, curr) => acc + (curr.reservationAmount || 0), 0);

    // Appointments Stats (In Period)
    const appointmentsInPeriod = appointments.filter(a => a.date >= startDate && a.date <= endDate);
    const totalAppointments = appointmentsInPeriod.length;
    const totalPresencial = appointmentsInPeriod.filter(a => a.type === 'Presencial').length;
    const totalVirtual = appointmentsInPeriod.filter(a => a.type === 'Videollamada').length;

    // Average Days in Store
    let totalDays = 0;
    let countDays = 0;

    // Days for sold pets in period
    soldInPeriod.forEach(p => {
        if (p.entryDate && p.saleDate) {
            const start = new Date(p.entryDate);
            const end = new Date(p.saleDate);
            const diff = Math.floor((end.getTime() - start.getTime()) / (1000 * 3600 * 24));
            totalDays += diff;
            countDays++;
        }
    });
    // Add available pets
    data.filter(p => p.status === 'Disponible').forEach(p => {
         if (p.entryDate) {
            const start = new Date(p.entryDate);
            const end = new Date(); // Today
            const diff = Math.floor((end.getTime() - start.getTime()) / (1000 * 3600 * 24));
            totalDays += diff;
            countDays++;
         }
    });

    const avgDays = countDays > 0 ? Math.round(totalDays / countDays) : 0;

    // --- Charts Data ---

    // 1. Sales by Day
    const salesByDayMap: Record<string, number> = {};
    soldInPeriod.forEach(p => {
        const d = p.saleDate!; 
        salesByDayMap[d] = (salesByDayMap[d] || 0) + p.priceSale;
    });
    const salesByDay = Object.keys(salesByDayMap).sort().map(date => ({
        date: date.substring(5), // MM-DD
        amount: salesByDayMap[date]
    }));

    // 2. Costs Breakdown by Day (COGS vs Expenses)
    const costsByDayMap: Record<string, { cogs: number, expenses: number }> = {};
    
    // Add COGS (Sold Pets)
    soldInPeriod.forEach(p => {
        const d = p.saleDate!;
        if (!costsByDayMap[d]) costsByDayMap[d] = { cogs: 0, expenses: 0 };
        costsByDayMap[d].cogs += p.costTotal;
    });

    // Add Other Expenses
    filteredExpenses.forEach(e => {
        const d = e.date;
        if (!costsByDayMap[d]) costsByDayMap[d] = { cogs: 0, expenses: 0 };
        costsByDayMap[d].expenses += e.amount;
    });

    const costsByDay = Object.keys(costsByDayMap).sort().map(date => ({
        date: date.substring(5), // MM-DD
        cogs: costsByDayMap[date].cogs,
        expenses: costsByDayMap[date].expenses,
        total: costsByDayMap[date].cogs + costsByDayMap[date].expenses
    }));

    // Breed Stats
    const breedStats: Record<string, any> = {};
    
    // Init with available snapshot
    data.forEach(p => {
        const breed = p.breed || 'Otro';
        if (!breedStats[breed]) breedStats[breed] = { name: breed, sold: 0, available: 0, reserved: 0, sales: 0, utility: 0, costPet: 0 };
        if (p.status === 'Disponible') breedStats[breed].available++;
        if (p.status === 'Reservado') breedStats[breed].reserved++;
    });

    // Add period sales data
    soldInPeriod.forEach(p => {
        const breed = p.breed || 'Otro';
        if (!breedStats[breed]) breedStats[breed] = { name: breed, sold: 0, available: 0, reserved: 0, sales: 0, utility: 0, costPet: 0 };
        breedStats[breed].sold++;
        breedStats[breed].sales += p.priceSale;
        breedStats[breed].utility += p.utility;
        breedStats[breed].costPet += p.costPet || 0;
    });

    const breedData = Object.values(breedStats).filter((b:any) => b.sold > 0 || b.available > 0 || b.reserved > 0).sort((a:any,b:any) => b.sales - a.sales);

    // City & Source
    const cityCount: Record<string, number> = {};
    const sourceCount: Record<string, number> = {};
    soldInPeriod.forEach(p => {
        if(p.city) cityCount[p.city] = (cityCount[p.city] || 0) + 1;
        if(p.leadSource) sourceCount[p.leadSource] = (sourceCount[p.leadSource] || 0) + 1;
    });

    const cityData = Object.keys(cityCount).map(k => ({ name: k, value: cityCount[k] }));
    const sourceData = Object.keys(sourceCount).map(k => ({ name: k, value: sourceCount[k] }));

    // Global counts (Snapshot)
    const currentAvailable = data.filter(p => p.status === 'Disponible').length;
    const currentReserved = data.filter(p => p.status === 'Reservado').length;

    return {
        totalSoldPeriod,
        totalSalesPeriod,
        costOfGoodsSold,
        totalOtherExpenses,
        totalCostsPeriod,
        grossUtility,
        netUtility,
        avgDays,
        salesByDay,
        costsByDay,
        breedData,
        cityData,
        sourceData,
        currentAvailable,
        currentReserved,
        totalCostPetPeriod,
        totalShippingStorePeriod,
        reservedCount,
        reservedAmount,
        totalAppointments,
        totalPresencial,
        totalVirtual,
        soldInPeriod // Expose for reports
    };

  }, [data, filteredExpenses, appointments, startDate, endDate]);

  // --- Alert Logic ---
  const systemAlerts = useMemo(() => {
    const today = new Date();
    // Reset time for accurate day comparison
    today.setHours(0,0,0,0);

    interface Alert {
      id: string;
      title: string;
      message: string;
      type: 'warning' | 'danger';
      daysLeft: number;
      action: () => void;
    }

    const alerts: Alert[] = [];

    // 1. Vaccine & Delivery Alerts (Pets)
    data.forEach(pet => {
      // Dynamic logic: Alert disappears if status changes to Sold
      if (pet.status !== 'Disponible' && pet.status !== 'Reservado') return;

      // Vaccine Logic
      if (alertPrefs.vaccines && pet.vaccine1 && pet.vaccine1Date && !pet.vaccine2) {
        const v1Date = new Date(pet.vaccine1Date);
        const nextDate = new Date(v1Date);
        nextDate.setDate(v1Date.getDate() + 15);
        nextDate.setHours(0,0,0,0);
        
        const diffTime = nextDate.getTime() - today.getTime();
        const daysLeft = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

        // Alert conditions
        if (daysLeft <= 3 && daysLeft >= 0) {
           alerts.push({
             id: pet.id,
             title: `${pet.breed} (${pet.color})`,
             message: `Próxima Vacuna II (${nextDate.toLocaleDateString()})`,
             type: 'warning',
             daysLeft,
             action: () => onNavigateToPet(pet.id)
           });
        }
        else if (daysLeft < -2) {
           alerts.push({
             id: pet.id,
             title: `${pet.breed} (${pet.color})`,
             message: `Vacuna II VENCIDA (${Math.abs(daysLeft)} días)`,
             type: 'danger',
             daysLeft,
             action: () => onNavigateToPet(pet.id)
           });
        }
      }
      
      // Reservation Delivery Logic (Pet Status)
      if (alertPrefs.reservations && pet.status === 'Reservado' && pet.deliveryDate) {
         const delivery = new Date(pet.deliveryDate);
         delivery.setHours(0,0,0,0);
         const diffTime = delivery.getTime() - today.getTime();
         const daysLeft = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
         if (daysLeft <= 1 && daysLeft >= 0) {
             alerts.push({
                 id: pet.id,
                 title: `${pet.breed} (Entrega)`,
                 message: `Entrega Programada (${pet.deliveryDate})`,
                 type: 'warning',
                 daysLeft,
                 action: () => onNavigateToPet(pet.id)
             });
         }
      }
    });

    // 2. Appointment Alerts (Reservations/Citas)
    if (alertPrefs.reservations) {
      appointments.forEach(apt => {
        if (apt.status !== 'Pendiente') return;

        // Construct date object from string YYYY-MM-DD
        const aptDateParts = apt.date.split('-');
        const aptDate = new Date(Number(aptDateParts[0]), Number(aptDateParts[1]) - 1, Number(aptDateParts[2]));
        
        const diffTime = aptDate.getTime() - today.getTime();
        const daysLeft = Math.ceil(diffTime / (1000 * 3600 * 24));

        // Overdue (>2 days late)
        if (daysLeft < -2) {
           alerts.push({
             id: apt.id,
             title: `Cita: ${apt.clientName}`,
             message: `Cita VENCIDA (${Math.abs(daysLeft)} días) - ${apt.date} ${apt.time}`,
             type: 'danger',
             daysLeft,
             action: () => onNavigateToAppointment(apt.id)
           });
        }
        // Upcoming (<=3 days)
        else if (daysLeft <= 3 && daysLeft >= 0) {
           alerts.push({
             id: apt.id,
             title: `Cita: ${apt.clientName}`,
             message: `Cita Próxima (${apt.date} ${apt.time})`,
             type: 'warning',
             daysLeft,
             action: () => onNavigateToAppointment(apt.id)
           });
        }
      });
    }

    // Sort: Danger first, then by days
    return alerts.sort((a, b) => {
        if (a.type === 'danger' && b.type !== 'danger') return -1;
        if (b.type === 'danger' && a.type !== 'danger') return 1;
        return a.daysLeft - b.daysLeft;
    });
  }, [data, appointments, alertPrefs]);

  // Trigger Notification when alerts change and count > 0
  useEffect(() => {
    if (systemAlerts.length > 0 && 'Notification' in window && Notification.permission === 'granted') {
       // Only notify the summary to avoid spam
       // const count = systemAlerts.length;
       // new Notification('KimiPet Alerta', { body: `Tienes ${count} alertas pendientes.`, icon: '/icon.png' });
    }
  }, [systemAlerts.length]);
  
  // --- Report Generation ---
  const generateSalesReport = (format: 'csv' | 'xlsx') => {
    // Flatten data for export
    const reportData = stats.soldInPeriod.map(p => {
      // Calculate days in vet for the report
      let days = 0;
      if (p.entryDate && p.saleDate) {
        const start = new Date(p.entryDate);
        const end = new Date(p.saleDate);
        days = Math.floor((end.getTime() - start.getTime()) / (1000 * 3600 * 24));
      }

      return {
        'ID': p.id,
        'Fecha Ingreso': p.entryDate,
        'Fecha Venta': p.saleDate,
        'Días en Tienda': days,
        'Estado': p.status,
        'Especie': p.species,
        'Raza': p.breed,
        'Sexo': p.sex,
        'Color': p.color,
        'Microchip': p.microchip || 'N/A',
        'Cliente': p.clientName || 'Sin Nombre',
        'Teléfono': p.clientPhone || '',
        'Ciudad': p.city || '',
        'Vendedor': p.salesPerson,
        'Fuente Contacto': p.leadSource,
        'PRECIO VENTA': p.priceSale,
        'Es Reserva': p.reservationAmount ? 'Si' : 'No',
        'Monto Reserva': p.reservationAmount || 0,
        'Saldo a Completar': (p.totalSaleAmount || 0) - (p.reservationAmount || 0),
        'Costo Mascota (Compra)': p.costPet,
        'Costo Canil': p.costPurchase,
        'Costo Microchip': p.costMicrochip,
        'Envío KimiPet': p.costShippingStore,
        'Envío Cliente': p.costShippingClient,
        'Costo Vacunas': (p.vaccine1Cost || 0) + (p.vaccine2Cost || 0),
        'Costo Desparasitación': (p.deworming1Cost || 0) + (p.deworming2Cost || 0),
        'Costo Comida': p.costFood.toFixed(2),
        'Costo Mantenimiento': p.costMaintenance.toFixed(2),
        'COSTO TOTAL': p.costTotal.toFixed(2),
        'UTILIDAD': p.utility.toFixed(2),
        'Comentarios': p.comments
      };
    });

    if (reportData.length === 0) {
      alert("No hay ventas en el rango de fechas seleccionado para generar el reporte.");
      return;
    }

    if (format === 'xlsx') {
      // Use SheetJS
      if (typeof (window as any).XLSX !== 'undefined') {
        const wb = (window as any).XLSX.utils.book_new();
        const ws = (window as any).XLSX.utils.json_to_sheet(reportData);
        (window as any).XLSX.utils.book_append_sheet(wb, ws, "Reporte Ventas");
        (window as any).XLSX.writeFile(wb, `Reporte_Ventas_${startDate}_${endDate}.xlsx`);
      } else {
        alert("Librería de Excel no cargada. Intente de nuevo o use CSV.");
      }
    } else {
      // Simple CSV fallback
      const headers = Object.keys(reportData[0]);
      const csvContent = "data:text/csv;charset=utf-8,\uFEFF" 
        + [headers.join(','), ...reportData.map(row => headers.map(fieldName => {
            const val = (row as any)[fieldName];
            return typeof val === 'string' ? `"${val.replace(/"/g, '""')}"` : val;
        }).join(','))].join('\n');
      
      const encodedUri = encodeURI(csvContent);
      const link = document.createElement("a");
      link.setAttribute("href", encodedUri);
      link.setAttribute("download", `Reporte_Ventas_${startDate}_${endDate}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  };

  return (
    <div className="space-y-6 pb-10">
      
      {/* --- Filter & Header --- */}
      <div className="bg-white p-5 rounded-lg shadow flex flex-col md:flex-row justify-between items-end md:items-center gap-4">
         <div>
            <h2 className="text-xl font-bold text-gray-800">Panel de Control</h2>
            <p className="text-sm text-gray-500">Métricas clave y rendimiento financiero</p>
         </div>
         <div className="flex flex-col md:flex-row items-center gap-4">
             {/* Report Generator */}
             <div className="flex gap-2">
                <button 
                   onClick={() => generateSalesReport('xlsx')}
                   className="bg-green-600 text-white px-3 py-2 rounded text-xs font-bold shadow hover:bg-green-700 flex items-center gap-2"
                   title="Exportar Reporte Detallado Excel"
                >
                   <i className="fas fa-file-excel"></i> Reporte Ventas (.xlsx)
                </button>
                <button 
                   onClick={() => generateSalesReport('csv')}
                   className="bg-blue-600 text-white px-3 py-2 rounded text-xs font-bold shadow hover:bg-blue-700 flex items-center gap-2"
                   title="Exportar Reporte Detallado CSV"
                >
                   <i className="fas fa-file-csv"></i> (.csv)
                </button>
             </div>

             <div className="flex items-center gap-2 bg-gray-50 p-2 rounded border">
                <div className="flex flex-col">
                  <label className="text-xs font-bold text-gray-500">Desde</label>
                  <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className="bg-white border rounded px-2 py-1 text-sm"/>
                </div>
                <div className="flex flex-col">
                  <label className="text-xs font-bold text-gray-500">Hasta</label>
                  <input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} className="bg-white border rounded px-2 py-1 text-sm"/>
                </div>
             </div>
         </div>
      </div>

      {/* --- Alert Section --- */}
      {systemAlerts.length > 0 && (
        <div className="bg-white p-4 rounded shadow border-l-4 border-red-500 relative">
          <div className="flex justify-between items-center mb-3">
             <h3 className="text-gray-800 font-bold flex items-center gap-2">
                <i className="fas fa-bell text-red-500"></i> Alertas del Sistema
             </h3>
             <button onClick={() => setShowSettings(true)} className="text-gray-400 hover:text-gray-600">
                <i className="fas fa-cog"></i> Configurar
             </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {systemAlerts.map((alert, idx) => (
              <div 
                 key={idx} 
                 onClick={alert.action}
                 className={`p-3 rounded border text-sm flex justify-between items-center shadow-sm cursor-pointer transition-colors ${alert.type === 'danger' ? 'bg-red-50 border-red-200 hover:bg-red-100' : 'bg-yellow-50 border-yellow-200 hover:bg-yellow-100'}`}
                 title="Clic para ver detalle"
              >
                <div>
                    <span className="font-bold block text-gray-700">{alert.title}</span>
                    <span className={`text-xs ${alert.type === 'danger' ? 'text-red-700 font-bold' : 'text-yellow-700'}`}>{alert.message}</span>
                </div>
                {alert.type === 'danger' ? (
                   <i className="fas fa-exclamation-circle text-red-600 text-lg"></i>
                ) : (
                   <i className="fas fa-clock text-yellow-600 text-lg"></i>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Settings Modal */}
      {showSettings && (
         <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-lg shadow-xl p-6 w-full max-w-sm">
               <div className="flex justify-between items-center mb-4">
                  <h3 className="text-lg font-bold">Configuración de Alertas</h3>
                  <button onClick={() => setShowSettings(false)} className="text-gray-500 hover:text-gray-700"><i className="fas fa-times"></i></button>
               </div>
               <div className="space-y-3">
                  <div className="flex items-center justify-between">
                     <span className="text-sm font-medium">Alertas de Vacunas</span>
                     <button 
                       onClick={() => toggleAlertPref('vaccines')}
                       className={`w-10 h-5 rounded-full flex items-center transition-colors px-1 ${alertPrefs.vaccines ? 'bg-indigo-600' : 'bg-gray-300'}`}
                     >
                       <div className={`w-3 h-3 bg-white rounded-full transition-transform ${alertPrefs.vaccines ? 'translate-x-5' : ''}`}></div>
                     </button>
                  </div>
                  <div className="flex items-center justify-between">
                     <span className="text-sm font-medium">Alertas de Reservas/Citas</span>
                     <button 
                       onClick={() => toggleAlertPref('reservations')}
                       className={`w-10 h-5 rounded-full flex items-center transition-colors px-1 ${alertPrefs.reservations ? 'bg-indigo-600' : 'bg-gray-300'}`}
                     >
                       <div className={`w-3 h-3 bg-white rounded-full transition-transform ${alertPrefs.reservations ? 'translate-x-5' : ''}`}></div>
                     </button>
                  </div>
               </div>
               <div className="mt-6 text-right">
                  <button onClick={() => setShowSettings(false)} className="bg-indigo-600 text-white px-4 py-2 rounded text-sm font-bold">Cerrar</button>
               </div>
            </div>
         </div>
      )}

      {/* --- KPI Cards --- */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
        <div className="bg-white p-3 rounded shadow border-l-4 border-indigo-600">
           <div className="text-xs text-gray-500 font-bold uppercase">Ventas</div>
           <div className="text-lg font-bold">S/ {stats.totalSalesPeriod.toLocaleString()}</div>
        </div>

        <div className="bg-white p-3 rounded shadow border-l-4 border-green-600">
           <div className="text-xs text-gray-500 font-bold uppercase">Utilidad Neta</div>
           <div className={`text-lg font-bold ${stats.netUtility >= 0 ? 'text-green-700' : 'text-red-600'}`}>
             S/ {stats.netUtility.toLocaleString()}
           </div>
        </div>
        
        <div className="bg-white p-3 rounded shadow border-l-4 border-orange-400">
           <div className="text-xs text-gray-500 font-bold uppercase">Otros Gastos</div>
           <div className="text-lg font-bold text-orange-600">S/ {stats.totalOtherExpenses.toLocaleString()}</div>
        </div>

        <div className="bg-white p-3 rounded shadow border-l-4 border-red-400">
           <div className="text-xs text-gray-500 font-bold uppercase">Costos Totales</div>
           <div className="text-lg font-bold text-red-600">S/ {stats.totalCostsPeriod.toLocaleString()}</div>
        </div>

        <div className="bg-white p-3 rounded shadow border-l-4 border-purple-400">
           <div className="text-xs text-gray-500 font-bold uppercase">Costo Mascotas</div>
           <div className="text-xs text-gray-400 mb-1">(Compra Total)</div>
           <div className="text-lg font-bold text-purple-700">S/ {stats.totalCostPetPeriod.toLocaleString()}</div>
        </div>
        
        <div className="bg-white p-3 rounded shadow border-l-4 border-blue-400">
           <div className="text-xs text-gray-500 font-bold uppercase">Envío KimiPet</div>
           <div className="text-lg font-bold text-blue-700">S/ {stats.totalShippingStorePeriod.toLocaleString()}</div>
        </div>

        {/* --- New separate Reservation Cards --- */}
        <div className="bg-white p-3 rounded shadow border-l-4 border-yellow-500">
           <div className="text-xs text-gray-500 font-bold uppercase">Reservas (Cant.)</div>
           <div className="text-lg font-bold text-yellow-700">{stats.reservedCount}</div>
        </div>

        <div className="bg-white p-3 rounded shadow border-l-4 border-yellow-600">
           <div className="text-xs text-gray-500 font-bold uppercase">Reservas (Monto)</div>
           <div className="text-lg font-bold text-yellow-700">S/ {stats.reservedAmount.toLocaleString()}</div>
        </div>
        
        <div className="bg-white p-3 rounded shadow border-l-4 border-yellow-300">
           <div className="text-xs text-gray-500 font-bold uppercase">Disponibles</div>
           <div className="text-lg font-bold text-yellow-600">{stats.currentAvailable}</div>
        </div>

        <div className="bg-white p-3 rounded shadow border-l-4 border-blue-500">
           <div className="text-xs text-gray-500 font-bold uppercase">Vendidos</div>
           <div className="text-lg font-bold">{stats.totalSoldPeriod}</div>
        </div>
        <div className="bg-white p-3 rounded shadow border-l-4 border-gray-500">
           <div className="text-xs text-gray-500 font-bold uppercase">Días Prom.</div>
           <div className="text-lg font-bold">{stats.avgDays}</div>
        </div>
      </div>
      
      {/* Appointment KPIs */}
      <h3 className="text-md font-bold text-gray-700 mt-6 mb-2">Resumen de Agendamiento (Periodo)</h3>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="bg-white p-3 rounded shadow border-l-4 border-teal-500">
                <div className="text-xs text-gray-500 font-bold uppercase">Citas Totales</div>
                <div className="text-lg font-bold text-teal-700">{stats.totalAppointments}</div>
            </div>
            <div className="bg-white p-3 rounded shadow border-l-4 border-teal-400">
                <div className="text-xs text-gray-500 font-bold uppercase">Presenciales</div>
                <div className="text-lg font-bold text-teal-600">{stats.totalPresencial}</div>
            </div>
            <div className="bg-white p-3 rounded shadow border-l-4 border-cyan-400">
                <div className="text-xs text-gray-500 font-bold uppercase">Videollamadas</div>
                <div className="text-lg font-bold text-cyan-600">{stats.totalVirtual}</div>
            </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
         {/* Chart: Sales by Day */}
         <div className="bg-white p-5 rounded-lg shadow h-80">
            <h3 className="text-md font-bold mb-4 text-gray-700 border-b pb-2">Ventas Diarias (Periodo)</h3>
            <ResponsiveContainer width="100%" height="100%">
               <BarChart data={stats.salesByDay}>
                 <CartesianGrid strokeDasharray="3 3" vertical={false} />
                 <XAxis dataKey="date" label={{ value: 'Día', position: 'insideBottom', offset: -5 }} />
                 <YAxis />
                 <Tooltip formatter={(value: number) => `S/ ${value}`} />
                 <Bar dataKey="amount" fill="#4F46E5" name="Ventas (S/)" radius={[4, 4, 0, 0]} />
               </BarChart>
            </ResponsiveContainer>
         </div>

         {/* Chart: Costs Breakdown by Day */}
         <div className="bg-white p-5 rounded-lg shadow h-80">
            <h3 className="text-md font-bold mb-4 text-gray-700 border-b pb-2">Evolución de Costos (Periodo)</h3>
            <ResponsiveContainer width="100%" height="100%">
               <BarChart data={stats.costsByDay}>
                 <CartesianGrid strokeDasharray="3 3" vertical={false} />
                 <XAxis dataKey="date" />
                 <YAxis />
                 <Tooltip formatter={(value: number) => `S/ ${value}`} />
                 <Legend />
                 <Bar dataKey="cogs" stackId="a" fill="#F87171" name="Costo Mascotas" />
                 <Bar dataKey="expenses" stackId="a" fill="#FB923C" name="Otros Gastos" />
               </BarChart>
            </ResponsiveContainer>
         </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Chart: Inventory Status by Breed */}
          <div className="lg:col-span-1 bg-white p-5 rounded-lg shadow h-96">
             <h3 className="text-md font-bold mb-4 text-gray-700 border-b pb-2">Desglose por Raza</h3>
             <ResponsiveContainer width="100%" height="100%">
               <BarChart data={stats.breedData} layout="vertical" margin={{ left: 40, right: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false}/>
                  <XAxis type="number" />
                  <YAxis dataKey="name" type="category" width={100} tick={{fontSize: 11}} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="available" stackId="a" fill="#FFBB28" name="Disponibles" />
                  <Bar dataKey="reserved" stackId="a" fill="#FF8042" name="Reservados" />
                  <Bar dataKey="sold" stackId="a" fill="#0088FE" name="Vendidos" />
               </BarChart>
             </ResponsiveContainer>
          </div>

          {/* Chart: City Distribution */}
          <div className="bg-white p-5 rounded-lg shadow h-96 flex flex-col">
             <h3 className="text-md font-bold mb-4 text-gray-700 border-b pb-2">Ciudad de Compra</h3>
             <div className="flex-1 min-h-0">
             <ResponsiveContainer width="100%" height="100%">
               <PieChart>
                 <Pie
                   data={stats.cityData}
                   innerRadius={60}
                   outerRadius={90}
                   paddingAngle={5}
                   dataKey="value"
                 >
                   {stats.cityData.map((entry, index) => (
                     <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                   ))}
                 </Pie>
                 <Tooltip />
                 <Legend wrapperStyle={{fontSize: '11px'}} />
               </PieChart>
             </ResponsiveContainer>
             </div>
          </div>
          
           {/* Chart: Source Distribution */}
          <div className="bg-white p-5 rounded-lg shadow h-96 flex flex-col">
             <h3 className="text-md font-bold mb-4 text-gray-700 border-b pb-2">Fuente de Contacto</h3>
             <div className="flex-1 min-h-0">
             <ResponsiveContainer width="100%" height="100%">
               <PieChart>
                 <Pie
                   data={stats.sourceData}
                   innerRadius={60}
                   outerRadius={90}
                   paddingAngle={5}
                   dataKey="value"
                 >
                   {stats.sourceData.map((entry, index) => (
                     <Cell key={`cell-${index}`} fill={COLORS[(index + 5) % COLORS.length]} />
                   ))}
                 </Pie>
                 <Tooltip />
                 <Legend wrapperStyle={{fontSize: '11px'}} />
               </PieChart>
             </ResponsiveContainer>
             </div>
          </div>
      </div>

      {/* Detailed Table by Breed */}
      <div className="bg-white rounded-lg shadow overflow-hidden">
        <div className="p-4 border-b bg-gray-50 font-bold text-gray-700">
          Resumen Financiero por Raza (Ventas del Periodo)
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-100">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 uppercase">Raza</th>
                <th className="px-6 py-3 text-center text-xs font-bold text-gray-500 uppercase">Disponibles</th>
                <th className="px-6 py-3 text-center text-xs font-bold text-gray-500 uppercase">Vendidos</th>
                <th className="px-6 py-3 text-right text-xs font-bold text-gray-500 uppercase">Ventas</th>
                <th className="px-6 py-3 text-right text-xs font-bold text-gray-500 uppercase">Costo Mascota</th>
                <th className="px-6 py-3 text-right text-xs font-bold text-gray-500 uppercase">Utilidad Neta</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {stats.breedData.map((row: any) => (
                <tr key={row.name} className="hover:bg-gray-50">
                  <td className="px-6 py-3 whitespace-nowrap text-sm font-medium text-gray-900">{row.name}</td>
                  <td className="px-6 py-3 whitespace-nowrap text-sm text-center text-yellow-600 font-bold">{row.available}</td>
                  <td className="px-6 py-3 whitespace-nowrap text-sm text-center text-blue-600 font-bold">{row.sold}</td>
                  <td className="px-6 py-3 whitespace-nowrap text-sm text-right text-gray-900">S/ {row.sales.toLocaleString()}</td>
                  <td className="px-6 py-3 whitespace-nowrap text-sm text-right text-purple-700">S/ {row.costPet.toLocaleString()}</td>
                  <td className={`px-6 py-3 whitespace-nowrap text-sm text-right font-bold ${row.utility >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                    S/ {row.utility.toLocaleString()}
                  </td>
                </tr>
              ))}
              {/* Totals Row */}
              <tr className="bg-gray-100 font-bold">
                 <td className="px-6 py-3">TOTALES</td>
                 <td className="px-6 py-3 text-center">{stats.currentAvailable}</td>
                 <td className="px-6 py-3 text-center">{stats.totalSoldPeriod}</td>
                 <td className="px-6 py-3 text-right">S/ {stats.totalSalesPeriod.toLocaleString()}</td>
                 <td className="px-6 py-3 text-right text-purple-700">S/ {stats.totalCostPetPeriod.toLocaleString()}</td>
                 <td className="px-6 py-3 text-right text-green-700">
                   S/ {stats.grossUtility.toLocaleString()}
                 </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

    </div>
  );
};

export default Dashboard;
