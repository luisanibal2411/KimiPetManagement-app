
import React, { useState, useEffect } from 'react';
import { Expense } from '../types';

interface ExpensesProps {
  expenses: Expense[];
  onAdd: (expense: Expense) => void;
  onUpdate: (expense: Expense) => void;
  onDelete: (id: string) => void;
}

const Expenses: React.FC<ExpensesProps> = ({ expenses, onAdd, onUpdate, onDelete }) => {
  const [formData, setFormData] = useState<Partial<Expense>>({
    name: '',
    amount: 0,
    comment: '',
    invoiceNumber: '',
    date: new Date().toISOString().split('T')[0],
  });
  
  const [editingId, setEditingId] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name || !formData.amount) return;

    if (editingId) {
      // Update existing
      const updatedExpense: Expense = {
        id: editingId,
        name: formData.name,
        amount: Number(formData.amount),
        comment: formData.comment || '',
        invoiceNumber: formData.invoiceNumber || '',
        date: formData.date || new Date().toISOString().split('T')[0],
      };
      onUpdate(updatedExpense);
      setEditingId(null);
    } else {
      // Add new
      const newExpense: Expense = {
        id: crypto.randomUUID(),
        name: formData.name,
        amount: Number(formData.amount),
        comment: formData.comment || '',
        invoiceNumber: formData.invoiceNumber || '',
        date: formData.date || new Date().toISOString().split('T')[0],
      };
      onAdd(newExpense);
    }

    // Reset Form
    setFormData({
      name: '',
      amount: 0,
      comment: '',
      invoiceNumber: '',
      date: new Date().toISOString().split('T')[0],
    });
  };

  const handleEdit = (expense: Expense) => {
    setEditingId(expense.id);
    setFormData({
      name: expense.name,
      amount: expense.amount,
      comment: expense.comment,
      invoiceNumber: expense.invoiceNumber,
      date: expense.date,
    });
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setFormData({
      name: '',
      amount: 0,
      comment: '',
      invoiceNumber: '',
      date: new Date().toISOString().split('T')[0],
    });
  };

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-lg shadow">
        <div className="flex justify-between items-center mb-4">
           <h3 className="text-lg font-bold text-gray-800">{editingId ? 'Editar Gasto' : 'Registrar Nuevo Gasto'}</h3>
           {editingId && (
             <button onClick={handleCancelEdit} className="text-sm text-gray-500 hover:text-gray-700 underline">Cancelar Edición</button>
           )}
        </div>
        <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4 items-end">
          <div>
            <label className="block text-xs font-bold text-gray-500 mb-1">Nombre Compras</label>
            <input 
              type="text" 
              required
              value={formData.name}
              onChange={e => setFormData({...formData, name: e.target.value})}
              className="border rounded px-3 py-2 w-full text-sm"
              placeholder="Ej. Artículos Limpieza"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-500 mb-1">Costo Compra (S/)</label>
            <input 
              type="number" 
              required
              value={formData.amount}
              onChange={e => setFormData({...formData, amount: Number(e.target.value)})}
              className="border rounded px-3 py-2 w-full text-sm"
              placeholder="0.00"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-500 mb-1">Fecha</label>
            <input 
              type="date" 
              required
              value={formData.date}
              onChange={e => setFormData({...formData, date: e.target.value})}
              className="border rounded px-3 py-2 w-full text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-500 mb-1">N° Factura</label>
            <input 
              type="text" 
              value={formData.invoiceNumber}
              onChange={e => setFormData({...formData, invoiceNumber: e.target.value})}
              className="border rounded px-3 py-2 w-full text-sm"
              placeholder="F001-123"
            />
          </div>
          <div className="lg:col-span-1">
             <button type="submit" className={`w-full text-white px-4 py-2 rounded font-bold transition-colors ${editingId ? 'bg-orange-600 hover:bg-orange-700' : 'bg-indigo-600 hover:bg-indigo-700'}`}>
               {editingId ? 'Actualizar' : 'Agregar'}
             </button>
          </div>
          <div className="md:col-span-2 lg:col-span-5">
             <label className="block text-xs font-bold text-gray-500 mb-1">Comentario</label>
             <input 
              type="text" 
              value={formData.comment}
              onChange={e => setFormData({...formData, comment: e.target.value})}
              className="border rounded px-3 py-2 w-full text-sm"
              placeholder="Detalle para qué se usó..."
             />
          </div>
        </form>
      </div>

      <div className="bg-white rounded-lg shadow overflow-hidden">
        <div className="p-4 border-b font-bold text-gray-700">Historial de Gastos</div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 uppercase">Fecha</th>
                <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 uppercase">Concepto</th>
                <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 uppercase">Factura</th>
                <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 uppercase">Comentario</th>
                <th className="px-6 py-3 text-right text-xs font-bold text-gray-500 uppercase">Monto</th>
                <th className="px-6 py-3 text-right text-xs font-bold text-gray-500 uppercase">Acciones</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {expenses.sort((a,b) => b.date.localeCompare(a.date)).map(exp => (
                <tr key={exp.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">{exp.date}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{exp.name}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{exp.invoiceNumber || '-'}</td>
                  <td className="px-6 py-4 text-sm text-gray-500 truncate max-w-xs">{exp.comment}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-right font-bold text-red-600">S/ {exp.amount.toFixed(2)}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm">
                    <button onClick={() => handleEdit(exp)} className="text-indigo-600 hover:text-indigo-900 mr-3">
                      <i className="fas fa-edit"></i>
                    </button>
                    <button onClick={() => onDelete(exp.id)} className="text-red-500 hover:text-red-700">
                      <i className="fas fa-trash"></i>
                    </button>
                  </td>
                </tr>
              ))}
              {expenses.length === 0 && (
                 <tr><td colSpan={6} className="text-center py-6 text-gray-500">No hay gastos registrados</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default Expenses;
