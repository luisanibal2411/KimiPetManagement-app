import React, { useState, useEffect } from 'react';
import { Pet, Page, Expense, Appointment } from './types';
import Dashboard from './components/Dashboard';
import Inventory from './components/Inventory';
import PetForm from './components/PetForm';
import AIChat from './components/AIChat';
import Expenses from './components/Expenses';
import Appointments from './components/Appointments';
import { liveApiConnect } from './services/geminiService';
import { subscribeToCollection, saveDocument, deleteDocument } from './services/firebase';

const App: React.FC = () => {
  const [currentPage, setCurrentPage] = useState<Page>('dashboard');
  
  // State is now managed by Firebase subscriptions
  const [pets, setPets] = useState<Pet[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  
  const [editingPet, setEditingPet] = useState<Pet | undefined>(undefined);
  const [isVoiceActive, setIsVoiceActive] = useState(false);
  const [targetPetId, setTargetPetId] = useState<string | null>(null);
  const [targetAppointmentId, setTargetAppointmentId] = useState<string | null>(null);

  // --- Firebase Subscriptions (Real-time Sync) ---
  useEffect(() => {
    // Subscribe to Pets
    const unsubPets = subscribeToCollection('pets', (data) => {
      setPets(data as Pet[]);
    });

    // Subscribe to Expenses
    const unsubExpenses = subscribeToCollection('expenses', (data) => {
      setExpenses(data as Expense[]);
    });

    // Subscribe to Appointments
    const unsubAppointments = subscribeToCollection('appointments', (data) => {
      setAppointments(data as Appointment[]);
    });

    // Cleanup listeners on unmount
    return () => {
      unsubPets();
      unsubExpenses();
      unsubAppointments();
    };
  }, []);

  // --- Handlers (Calling Firebase instead of localStorage) ---

  const handleSavePet = async (pet: Pet) => {
    // Optimistic update not strictly needed as local listener will trigger fast,
    // but we send to DB immediately.
    await saveDocument('pets', pet);
    
    setEditingPet(undefined);
    setCurrentPage('inventory');
  };

  const handleDeletePet = async (id: string) => {
    if (window.confirm('¿Estás seguro de eliminar esta mascota?')) {
      await deleteDocument('pets', id);
    }
  };

  const handleAddExpense = async (expense: Expense) => {
    await saveDocument('expenses', expense);
  };

  const handleUpdateExpense = async (updatedExpense: Expense) => {
    await saveDocument('expenses', updatedExpense);
  };

  const handleDeleteExpense = async (id: string) => {
    if (window.confirm('¿Eliminar este gasto?')) {
      await deleteDocument('expenses', id);
    }
  };

  // Appointment Handlers
  const handleAddAppointment = async (apt: Appointment) => {
    await saveDocument('appointments', apt);
  };
  
  const handleUpdateAppointment = async (updatedApt: Appointment) => {
    await saveDocument('appointments', updatedApt);
  };

  const handleDeleteAppointment = async (id: string) => {
    await deleteDocument('appointments', id);
  };

  const handleStartVoice = async () => {
    if (isVoiceActive) return;
    try {
        const contextData = JSON.stringify(pets.map(p => ({ breed: p.breed, status: p.status, price: p.priceSale })));
        
        await liveApiConnect((audioBuffer) => {
            const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
            const source = ctx.createBufferSource();
            source.buffer = audioBuffer;
            source.connect(ctx.destination);
            source.start();
        }, contextData);
        
        setIsVoiceActive(true);
    } catch (e) {
        console.error("Live connection failed", e);
        alert("No se pudo conectar con el servicio de voz. Verifica tu API Key.");
    }
  };

  const handleNavigateToPet = (id: string) => {
     setTargetPetId(id);
     setCurrentPage('inventory');
  };

  const handleNavigateToAppointment = (id: string) => {
    setTargetAppointmentId(id);
    setCurrentPage('appointments');
  };

  return (
    <div className="min-h-screen bg-gray-100 flex">
      {/* Sidebar */}
      <aside className="w-64 bg-indigo-900 text-white flex flex-col fixed h-full md:relative z-10 hidden md:flex">
        <div className="p-6 text-center border-b border-indigo-800">
           <h1 className="text-2xl font-extrabold tracking-wider">KimiPet</h1>
           <p className="text-indigo-300 text-xs">Manager v2.0 (Cloud)</p>
        </div>
        <nav className="flex-1 p-4 space-y-2">
           <button onClick={() => setCurrentPage('dashboard')} className={`w-full text-left p-3 rounded flex items-center gap-3 hover:bg-indigo-800 ${currentPage === 'dashboard' ? 'bg-indigo-800' : ''}`}>
              <i className="fas fa-chart-line w-6"></i> Dashboard
           </button>
           <button onClick={() => setCurrentPage('inventory')} className={`w-full text-left p-3 rounded flex items-center gap-3 hover:bg-indigo-800 ${currentPage === 'inventory' ? 'bg-indigo-800' : ''}`}>
              <i className="fas fa-paw w-6"></i> Inventario
           </button>
           <button onClick={() => setCurrentPage('add-pet')} className={`w-full text-left p-3 rounded flex items-center gap-3 hover:bg-indigo-800 ${currentPage === 'add-pet' ? 'bg-indigo-800' : ''}`}>
              <i className="fas fa-plus-circle w-6"></i> Nueva Mascota
           </button>
           <button onClick={() => setCurrentPage('appointments')} className={`w-full text-left p-3 rounded flex items-center gap-3 hover:bg-indigo-800 ${currentPage === 'appointments' ? 'bg-indigo-800' : ''}`}>
              <i className="fas fa-calendar-alt w-6"></i> Agendamiento
           </button>
           <button onClick={() => setCurrentPage('expenses')} className={`w-full text-left p-3 rounded flex items-center gap-3 hover:bg-indigo-800 ${currentPage === 'expenses' ? 'bg-indigo-800' : ''}`}>
              <i className="fas fa-money-bill-wave w-6"></i> Otros Gastos
           </button>
           <button onClick={() => setCurrentPage('ai-assistant')} className={`w-full text-left p-3 rounded flex items-center gap-3 hover:bg-indigo-800 ${currentPage === 'ai-assistant' ? 'bg-indigo-800' : ''}`}>
              <i className="fas fa-robot w-6"></i> Asistente AI
           </button>
        </nav>
        
        <div className="p-4 border-t border-indigo-800">
           <button 
             onClick={handleStartVoice}
             className={`w-full py-3 rounded-full flex items-center justify-center gap-2 font-bold shadow-lg transition-all ${isVoiceActive ? 'bg-red-500 animate-pulse' : 'bg-indigo-600 hover:bg-indigo-500'}`}
           >
             <i className="fas fa-microphone"></i>
             {isVoiceActive ? 'En vivo' : 'Voz en Vivo'}
           </button>
        </div>
      </aside>

      {/* Mobile Nav Header */}
      <div className="md:hidden fixed w-full bg-indigo-900 text-white z-20 flex justify-between p-4 items-center">
         <span className="font-bold">KimiPet</span>
         <button onClick={() => setCurrentPage('dashboard')}><i className="fas fa-home"></i></button>
         <button onClick={() => setCurrentPage('inventory')}><i className="fas fa-list"></i></button>
         <button onClick={() => setCurrentPage('appointments')}><i className="fas fa-calendar-alt"></i></button>
         <button onClick={() => setCurrentPage('expenses')}><i className="fas fa-dollar-sign"></i></button>
         <button onClick={() => setCurrentPage('ai-assistant')}><i className="fas fa-robot"></i></button>
      </div>

      {/* Main Content */}
      <main className="flex-1 p-6 md:p-10 pt-20 md:pt-10 overflow-y-auto">
        {editingPet && (
           <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4">
              <PetForm 
                initialData={editingPet} 
                onSave={handleSavePet} 
                onCancel={() => setEditingPet(undefined)} 
              />
           </div>
        )}

        {currentPage === 'add-pet' && !editingPet && (
           <PetForm onSave={handleSavePet} onCancel={() => setCurrentPage('inventory')} />
        )}

        {currentPage === 'dashboard' && (
           <div>
              <Dashboard 
                 data={pets} 
                 expenses={expenses}
                 appointments={appointments}
                 onNavigateToPet={handleNavigateToPet} 
                 onNavigateToAppointment={handleNavigateToAppointment}
              />
           </div>
        )}

        {currentPage === 'inventory' && (
           <div>
              <h2 className="text-3xl font-bold text-gray-800 mb-6">Inventario General</h2>
              <Inventory 
                data={pets} 
                onEdit={(p) => { setEditingPet(p); }} 
                onDelete={handleDeletePet}
                targetPetId={targetPetId}
                onClearTarget={() => setTargetPetId(null)}
              />
           </div>
        )}
        
        {currentPage === 'appointments' && (
           <div>
              <Appointments 
                 appointments={appointments}
                 onAdd={handleAddAppointment}
                 onUpdate={handleUpdateAppointment}
                 onDelete={handleDeleteAppointment}
                 targetAppointmentId={targetAppointmentId}
                 onClearTarget={() => setTargetAppointmentId(null)}
              />
           </div>
        )}

        {currentPage === 'expenses' && (
           <div>
              <h2 className="text-3xl font-bold text-gray-800 mb-6">Otros Gastos y Egresos</h2>
              <Expenses 
                 expenses={expenses} 
                 onAdd={handleAddExpense} 
                 onUpdate={handleUpdateExpense} 
                 onDelete={handleDeleteExpense} 
              />
           </div>
        )}

        {currentPage === 'ai-assistant' && (
           <div className="h-[85vh]">
              <AIChat inventory={pets} />
           </div>
        )}
      </main>
    </div>
  );
};

export default App;