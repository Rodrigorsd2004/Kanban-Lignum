import React, { useState, useEffect } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { boardService } from '../../services/boardService';
import type { Card } from '../../types';

interface CardModalProps {
  card: Card | null;
  isOpen: boolean;
  onClose: () => void;
  boardId: string;
}

export const CardModal: React.FC<CardModalProps> = ({ card, isOpen, onClose, boardId }) => {
  const queryClient = useQueryClient();
  
  // CORREÇÃO CRÍTICA: Inicialize sempre com string vazia.
  // Nunca use 'card.title' aqui, pois 'card' pode ser null no primeiro render.
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');

  // Sincroniza o estado apenas quando 'card' existe
  useEffect(() => {
    if (card) {
      setTitle(card.title || '');
      setDescription(card.description || '');
    } else {
      // Limpa os campos se fechar
      setTitle('');
      setDescription('');
    }
  }, [card]);

  const updateMutation = useMutation({
    mutationFn: (data: { title: string; description: string }) => 
      // O '!' em card!.id é seguro aqui porque o botão Salvar só aparece se o modal estiver aberto (card existe)
      boardService.updateCard(card!.id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['columns', boardId] });
      onClose();
    },
    onError: () => alert('Erro ao atualizar card.')
  });

  const deleteMutation = useMutation({
    mutationFn: () => boardService.deleteCard(card!.id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['columns', boardId] });
      onClose();
    },
    onError: () => alert('Erro ao excluir card.')
  });

  // Se não estiver aberto ou card for nulo, não renderiza nada VISUALMENTE,
  // mas os hooks acima já rodaram (Regra dos Hooks do React).
  if (!isOpen || !card) return null;

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div 
        className="w-full max-w-lg bg-[#2C2C2C] border border-[#333] rounded-xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-[#1A1A1A] px-6 py-4 border-b border-[#333] flex justify-between items-center">
          <h2 className="text-[#E0E0E0] font-bold text-lg">Detalhes do Card</h2>
          <button 
            onClick={onClose}
            className="text-gray-400 hover:text-white transition-colors p-1 rounded hover:bg-[#333]"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
            </svg>
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5">
          <div className="space-y-2">
            <label className="text-xs font-bold text-[#A0A0A0] uppercase tracking-wider">
              Título
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full bg-[#161616] border border-[#333] rounded-md p-3 text-[#E0E0E0] focus:ring-2 focus:ring-[#64B5F6] focus:border-transparent outline-none transition-all font-medium"
            />
          </div>

          <div className="space-y-2">
            <label className="text-xs font-bold text-[#A0A0A0] uppercase tracking-wider">
              Descrição
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={6}
              className="w-full bg-[#161616] border border-[#333] rounded-md p-3 text-[#E0E0E0] focus:ring-2 focus:ring-[#64B5F6] focus:border-transparent outline-none transition-all resize-none leading-relaxed scrollbar-thin scrollbar-thumb-gray-700"
              placeholder="Adicione detalhes..."
            />
          </div>
        </div>

        {/* Footer */}
        <div className="bg-[#1A1A1A] px-6 py-4 border-t border-[#333] flex justify-between items-center">
          <button
            onClick={() => {
              if (window.confirm('Excluir este card?')) deleteMutation.mutate();
            }}
            className="flex items-center gap-2 text-red-400 hover:text-red-300 hover:bg-red-900/20 px-3 py-2 rounded transition-colors text-sm font-medium"
            disabled={deleteMutation.isPending}
          >
            Excluir
          </button>

          <div className="flex gap-3">
            <button
              onClick={onClose}
              className="px-4 py-2 text-[#A0A0A0] hover:text-[#E0E0E0] hover:bg-[#333] rounded transition-colors text-sm font-medium"
            >
              Cancelar
            </button>
            <button
              onClick={() => updateMutation.mutate({ title, description })}
              disabled={updateMutation.isPending || !title.trim()}
              className="px-4 py-2 bg-[#E0E0E0] text-black hover:bg-white rounded font-medium text-sm transition-colors disabled:opacity-50 shadow-sm"
            >
              {updateMutation.isPending ? 'Salvando...' : 'Salvar Alterações'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};