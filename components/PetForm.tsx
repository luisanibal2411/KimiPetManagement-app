
import React, { useState, useEffect } from 'react';
import { Pet, Species } from '../types';
import { DOG_BREEDS, CAT_BREEDS, FOOD_DAILY_COST, MAINTENANCE_DAILY_COST, VACCINE_COST, DEWORMING_COST, LEAD_SOURCES } from '../constants';
import { speakText } from '../services/geminiService';

interface PetFormProps {
  initialData?: Pet;
  onSave: (pet: Pet) => void;
  onCancel: () => void;
}

const PetForm: React.FC<PetFormProps> = ({ initialData, onSave, onCancel }) => {
  const [formData, setFormData] = useState<Partial<Pet>>(initialData || {
    species: Species.CANINE,
    sex: 'Macho',
    status: 'Disponible',
    entryDate: new Date().toISOString().split('T')[0],
    costPet: 0,
    costPurchase: 0,
    costMicrochip: 0,
    costShippingStore: 0,
    costShippingClient: 0,
    vaccine1: false,
    vaccine1Cost: 0,
    vaccine2: false,
    vaccine2Cost: 0,
    deworming1: false,
    deworming1Cost: 0,
    deworming2: false,
    deworming2Cost: 0,
    priceSale: 0,
    reservationAmount: 0,
    totalSaleAmount: 0,
    microchip: '',
    comments: '',
    clientName: '',
    clientPhone: '',
    city: '',
    salesPerson: 'Vendedor 1',
    leadSource: 'Referido',
    breed: ''
  });

  const [alertMessage, setAlertMessage] = useState<string | null>(null);

  // --- Handlers ---

  const handleChange = (field: keyof Pet, value: any) => {
    setFormData(prev => {
      const updated = { ...prev, [field]: value };
      
      // Auto-update costs based on checkbox logic
      if (field === 'vaccine1') updated.vaccine1Cost = value ? VACCINE_COST : 0;
      if (field === 'vaccine2') updated.vaccine2Cost = value ? VACCINE_COST : 0;
      if (field === 'deworming1') updated.deworming1Cost = value ? DEWORMING_COST : 0;
      if (field === 'deworming2') updated.deworming2Cost = value ? DEWORMING_COST : 0;

      // Logic: If saleDate is set, status -> Vendido
      if (field === 'saleDate' && value) {
        updated.status = 'Vendido';
      }

      // Logic: If status changes to Vendido, and we have a reservation sale amount, auto-fill priceSale
      if (field === 'status' && value === 'Vendido') {
         if (prev.totalSaleAmount && prev.totalSaleAmount > 0) {
            updated.priceSale = prev.totalSaleAmount;
         }
      }

      // Handle Vaccine Alerts
      if (field === 'vaccine1Date' && value) {
        const nextDate = new Date(value);
        nextDate.setDate(nextDate.getDate() + 15);
        const msg = `Alerta: Próxima vacunación el ${nextDate.toLocaleDateString()}`;
        setAlertMessage(msg);
      }

      // Handle Reservation Alert (1 day before delivery)
      if (field === 'deliveryDate' && value) {
        const delivery = new Date(value);
        const today = new Date();
        const diffTime = delivery.getTime() - today.getTime();
        const days = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        
        if (days <= 1 && days >= 0) {
           const msg = `Alerta: Entrega de reserva programada para ${days === 0 ? 'hoy' : 'mañana'}.`;
           setAlertMessage(msg);
           speakText(msg);
        }
      }

      return updated;
    });
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setFormData(prev => ({ ...prev, photoUrl: reader.result as string }));
      };
      reader.readAsDataURL(file);
    }
  };

  const calculateFinancials = () => {
    if (!formData.entryDate) return;

    const entry = new Date(formData.entryDate);
    // If sold, use sale date, else use today
    const end = formData.saleDate ? new Date(formData.saleDate) : new Date();
    
    // Days difference (min 0)
    const diffTime = Math.abs(end.getTime() - entry.getTime());
    const days = Math.ceil(diffTime / (1000 * 60 * 60 * 24)); 
    
    const costFood = days * FOOD_DAILY_COST;
    const costMaintenance = days * MAINTENANCE_DAILY_COST;

    const totalFixedCosts = (formData.costPet || 0) +
                            (formData.costPurchase || 0) + 
                            (formData.costMicrochip || 0) +
                            (formData.costShippingStore || 0) + 
                            (formData.costShippingClient || 0) +
                            (formData.vaccine1Cost || 0) +
                            (formData.vaccine2Cost || 0) +
                            (formData.deworming1Cost || 0) +
                            (formData.deworming2Cost || 0);

    const costTotal = totalFixedCosts + costFood + costMaintenance;
    const utility = (formData.priceSale || 0) - costTotal;

    return { costFood, costMaintenance, costTotal, utility };
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const financials = calculateFinancials();
    
    const finalData = {
      ...formData,
      ...financials,
      id: formData.id || crypto.randomUUID(),
    } as Pet;

    onSave(finalData);
  };

  const breeds = formData.species === Species.CANINE ? DOG_BREEDS : CAT_BREEDS;
  const financials = calculateFinancials();
  const totalVaccinesCost = (formData.vaccine1Cost || 0) + (formData.vaccine2Cost || 0);

  // Reservation Calculations
  const remainingAmount = (formData.totalSaleAmount || 0) - (formData.reservationAmount || 0);

  return (
    <div className="bg-white p-6 rounded-lg shadow-lg max-w-4xl mx-auto overflow-y-auto max-h-[85vh]">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold text-gray-800">
          {initialData ? 'Editar Mascota' : 'Nueva Mascota'}
        </h2>
        <button onClick={onCancel} className="text-gray-500 hover:text-gray-700">
          <i className="fas fa-times text-xl"></i>
        </button>
      </div>

      {alertMessage && (
        <div className="bg-yellow-100 border-l-4 border-yellow-500 text-yellow-700 p-4 mb-4 flex justify-between items-center" role="alert">
          <div>
            <p className="font-bold">Aviso Importante</p>
            <p>{alertMessage}</p>
          </div>
          <button onClick={() => setAlertMessage(null)} className="text-yellow-700 font-bold">X</button>
        </div>
      )}

      <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        
        {/* Basic Info */}
        <div className="col-span-full border-b pb-2 mb-2 font-semibold text-gray-700">Información General</div>
        
        <div>
          <label className="block text-sm font-medium text-gray-700">Especie</label>
          <select 
            value={formData.species} 
            onChange={(e) => handleChange('species', e.target.value)}
            className="mt-1 block w-full rounded-md border-gray-300 shadow-sm border p-2"
          >
            <option value={Species.CANINE}>Canina</option>
            <option value={Species.FELINE}>Felina</option>
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700">Raza</label>
          {formData.species === Species.CANINE ? (
             <input 
               list="dog-breeds" 
               className="mt-1 block w-full rounded-md border-gray-300 shadow-sm border p-2"
               value={formData.breed}
               onChange={(e) => handleChange('breed', e.target.value)}
               placeholder="Seleccione o escriba"
             />
          ) : (
            <select 
              value={formData.breed} 
              onChange={(e) => handleChange('breed', e.target.value)}
              className="mt-1 block w-full rounded-md border-gray-300 shadow-sm border p-2"
            >
              <option value="">Seleccione</option>
              {CAT_BREEDS.map(b => <option key={b} value={b}>{b}</option>)}
            </select>
          )}
          <datalist id="dog-breeds">
            {DOG_BREEDS.map(b => <option key={b} value={b} />)}
          </datalist>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700">Sexo</label>
          <select 
            value={formData.sex} 
            onChange={(e) => handleChange('sex', e.target.value)}
            className="mt-1 block w-full rounded-md border-gray-300 shadow-sm border p-2"
          >
            <option value="Macho">Macho</option>
            <option value="Hembra">Hembra</option>
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700">Color</label>
          <input type="text" value={formData.color} onChange={e => handleChange('color', e.target.value)} className="input-std" />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700">F. Nacimiento</label>
          <input type="date" value={formData.birthDate} onChange={e => handleChange('birthDate', e.target.value)} className="input-std" />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700">F. Ingreso</label>
          <input type="date" value={formData.entryDate} onChange={e => handleChange('entryDate', e.target.value)} className="input-std" />
        </div>

        {/* Costs */}
        <div className="col-span-full border-b pb-2 mb-2 mt-4 font-semibold text-gray-700">Costos Base</div>
        
        <div>
          <label className="block text-sm font-medium text-gray-700">Costo Mascota (S/)</label>
          <input type="number" value={formData.costPet} onChange={e => handleChange('costPet', Number(e.target.value))} className="input-std" placeholder="0.00" />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700">Costo Canil (S/)</label>
          <input type="number" value={formData.costPurchase} onChange={e => handleChange('costPurchase', Number(e.target.value))} className="input-std" placeholder="0.00" />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700">Costo Microchip (S/)</label>
          <input type="number" value={formData.costMicrochip} onChange={e => handleChange('costMicrochip', Number(e.target.value))} className="input-std" placeholder="0.00" />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700">Envío KimiPet (S/)</label>
          <input type="number" value={formData.costShippingStore} onChange={e => handleChange('costShippingStore', Number(e.target.value))} className="input-std" placeholder="0.00" />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700">Envío Cliente (S/)</label>
          <input type="number" value={formData.costShippingClient} onChange={e => handleChange('costShippingClient', Number(e.target.value))} className="input-std" placeholder="0.00" />
        </div>

        {/* Medical */}
        <div className="col-span-full border-b pb-2 mb-2 mt-4 font-semibold text-gray-700">Historial Médico</div>
        
        <div className="bg-gray-50 p-3 rounded">
          <div className="flex items-center mb-2">
            <input type="checkbox" checked={formData.vaccine1} onChange={e => handleChange('vaccine1', e.target.checked)} className="h-4 w-4" />
            <span className="ml-2 text-sm font-medium">Vacuna I (S/25)</span>
          </div>
          {formData.vaccine1 && (
            <input type="date" value={formData.vaccine1Date} onChange={e => handleChange('vaccine1Date', e.target.value)} className="input-std text-sm" />
          )}
        </div>

        <div className="bg-gray-50 p-3 rounded">
          <div className="flex items-center mb-2">
            <input type="checkbox" checked={formData.vaccine2} onChange={e => handleChange('vaccine2', e.target.checked)} className="h-4 w-4" />
            <span className="ml-2 text-sm font-medium">Vacuna II (S/25)</span>
          </div>
          {formData.vaccine2 && (
            <input type="date" value={formData.vaccine2Date} onChange={e => handleChange('vaccine2Date', e.target.value)} className="input-std text-sm" />
          )}
        </div>

        <div className="bg-gray-50 p-3 rounded">
          <div className="flex items-center mb-2">
            <input type="checkbox" checked={formData.deworming1} onChange={e => handleChange('deworming1', e.target.checked)} className="h-4 w-4" />
            <span className="ml-2 text-sm font-medium">Desp. I (S/1)</span>
          </div>
          {formData.deworming1 && (
            <input type="date" value={formData.deworming1Date} onChange={e => handleChange('deworming1Date', e.target.value)} className="input-std text-sm" />
          )}
        </div>

        <div className="bg-gray-50 p-3 rounded">
          <div className="flex items-center mb-2">
            <input type="checkbox" checked={formData.deworming2} onChange={e => handleChange('deworming2', e.target.checked)} className="h-4 w-4" />
            <span className="ml-2 text-sm font-medium">Desp. II (S/1)</span>
          </div>
          {formData.deworming2 && (
             <input type="date" value={formData.deworming2Date} onChange={e => handleChange('deworming2Date', e.target.value)} className="input-std text-sm" />
          )}
        </div>

        {/* Sale Info */}
        <div className="col-span-full border-b pb-2 mb-2 mt-4 font-semibold text-gray-700">Venta y Estado</div>

        <div>
          <label className="block text-sm font-medium text-gray-700">Estado</label>
          <select value={formData.status} onChange={e => handleChange('status', e.target.value)} className="input-std">
            <option value="Disponible">Disponible</option>
            <option value="Vendido">Vendido</option>
            <option value="Reservado">Reservado</option>
          </select>
        </div>

        {formData.status === 'Reservado' && (
           <div className="col-span-2 grid grid-cols-2 md:grid-cols-4 gap-4 bg-orange-50 p-3 rounded border border-orange-200">
              <div className="col-span-full font-bold text-orange-800 border-b border-orange-200 pb-1 mb-1">Detalle Reserva</div>
              <div>
                <label className="block text-xs font-bold text-orange-800">Fecha Entrega</label>
                <input type="date" value={formData.deliveryDate || ''} onChange={e => handleChange('deliveryDate', e.target.value)} className="input-std text-sm" />
              </div>
              <div>
                <label className="block text-xs font-bold text-orange-800">Monto Reserva (S/)</label>
                <input type="number" value={formData.reservationAmount} onChange={e => handleChange('reservationAmount', Number(e.target.value))} className="input-std text-sm" />
              </div>
              <div>
                <label className="block text-xs font-bold text-orange-800">Monto Venta (S/)</label>
                <input type="number" value={formData.totalSaleAmount} onChange={e => handleChange('totalSaleAmount', Number(e.target.value))} className="input-std text-sm" />
              </div>
              <div>
                <label className="block text-xs font-bold text-orange-800">A Completar (S/)</label>
                <input type="number" value={remainingAmount} readOnly className="input-std text-sm bg-orange-100 font-bold" />
              </div>
           </div>
        )}

        <div>
          <label className="block text-sm font-medium text-gray-700">F. Venta</label>
          <input type="date" value={formData.saleDate || ''} onChange={e => handleChange('saleDate', e.target.value)} className="input-std" />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700">Precio Venta (S/)</label>
          <input type="number" value={formData.priceSale} onChange={e => handleChange('priceSale', Number(e.target.value))} className="input-std font-bold text-green-700" />
        </div>

        <div>
           <label className="block text-sm font-medium text-gray-700">Foto</label>
           <input type="file" accept="image/*" onChange={handlePhotoUpload} className="mt-1 block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100"/>
           {formData.photoUrl && <img src={formData.photoUrl} alt="Preview" className="h-20 w-20 object-cover mt-2 rounded" />}
        </div>

        {/* Calculated Fields Display */}
        <div className="col-span-full grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 bg-indigo-50 p-4 rounded-lg mt-2">
          <div>
             <span className="text-xs text-gray-500 block">Costo Mascota</span>
             <span className="font-semibold text-gray-700">S/ {formData.costPet?.toFixed(2)}</span>
          </div>
          <div>
             <span className="text-xs text-gray-500 block">Costo Vacunas</span>
             <span className="font-semibold text-gray-700">S/ {totalVaccinesCost.toFixed(2)}</span>
          </div>
          <div>
             <span className="text-xs text-gray-500 block">Costo Comida</span>
             <span className="font-semibold text-gray-700">S/ {financials?.costFood.toFixed(2)}</span>
          </div>
          <div>
             <span className="text-xs text-gray-500 block">Costo Mant.</span>
             <span className="font-semibold text-gray-700">S/ {financials?.costMaintenance.toFixed(2)}</span>
          </div>
          <div>
             <span className="text-xs text-gray-500 block">COSTO TOTAL</span>
             <span className="font-bold text-red-600">S/ {financials?.costTotal.toFixed(2)}</span>
          </div>
          <div>
             <span className="text-xs text-gray-500 block">UTILIDAD</span>
             <span className={`font-bold ${ (financials?.utility || 0) >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                S/ {financials?.utility.toFixed(2)}
             </span>
          </div>
        </div>

        {/* Client & Additional Info */}
        <div className="col-span-full border-b pb-2 mb-2 mt-4 font-semibold text-gray-700">Datos Adicionales</div>
        
        <input placeholder="Nombre Cliente" value={formData.clientName} onChange={e => handleChange('clientName', e.target.value)} className="input-std" />
        <input placeholder="Teléfono" value={formData.clientPhone} onChange={e => handleChange('clientPhone', e.target.value)} className="input-std" />
        <input placeholder="Ciudad" value={formData.city} onChange={e => handleChange('city', e.target.value)} className="input-std" />
        <input placeholder="Microchip" value={formData.microchip} onChange={e => handleChange('microchip', e.target.value)} className="input-std" />
        
        <select value={formData.salesPerson} onChange={e => handleChange('salesPerson', e.target.value)} className="input-std">
            <option value="Vendedor 1">Vendedor 1</option>
            <option value="Vendedor 2">Vendedor 2</option>
            <option value="Vendedor 3">Vendedor 3</option>
        </select>
        
        <div>
          <label className="block text-xs font-medium text-gray-500">Fuente de Contacto</label>
          <select value={formData.leadSource} onChange={e => handleChange('leadSource', e.target.value)} className="input-std">
            {LEAD_SOURCES.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
        
        <div className="col-span-full">
          <textarea placeholder="Comentarios..." value={formData.comments} onChange={e => handleChange('comments', e.target.value)} className="input-std h-24" />
        </div>

      </form>
      
      <div className="flex justify-end gap-4 mt-6">
         <button type="button" onClick={onCancel} className="px-4 py-2 border rounded hover:bg-gray-100">Cancelar</button>
         <button onClick={handleSubmit} className="px-6 py-2 bg-indigo-600 text-white rounded hover:bg-indigo-700 font-bold shadow">Guardar Mascota</button>
      </div>
    </div>
  );
};

export default PetForm;