import React, { useMemo, useState } from 'react';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { useDroppable } from '@dnd-kit/core';
import type { ColumnWithCards, Card as CardType } from '../../types';
import Card from './Card';

interface ColumnProps {
  column: ColumnWithCards;
  onCreateCard: (columnId: string, title: string) => void;
  onDeleteColumn: (columnId: string) => void; // Novo
  onDeleteCard: (cardId: string) => void;     // Novo
  onEditCard: (cardId: string, newTitle: string) => void; // Novo
  onCardClick?: (card: CardType) => void;
}

const Column: React.FC<ColumnProps> = ({ 
    column, 
    onCreateCard, 
    onDeleteColumn,
    onDeleteCard,
    onEditCard,
    onCardClick 
}) => {
  const [isCreating, setIsCreating] = useState(false);
  const [newCardTitle, setNewCardTitle] = useState('');

  const { setNodeRef } = useDroppable({
    id: column.id,
    data: { type: 'COLUMN', column },
  });

  const cardsIds = useMemo(() => column.cards.map((c) => c.id), [column.cards]);

  const handleSubmit = () => {
    if (!newCardTitle.trim()) {
        setIsCreating(false);
        return;
    }
    onCreateCard(column.id, newCardTitle);
    setNewCardTitle('');
    setIsCreating(false); // <--- FIX UX: Fecha a caixa automaticamente
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        handleSubmit();
    }
    if (e.key === 'Escape') {
        setIsCreating(false);
    }
  };

  const handleDeleteColumn = () => {
      if(confirm(`Excluir a lista "${column.title}" e todos os cartões?`)) {
          onDeleteColumn(column.id);
      }
  }

  return (
    <div className="flex flex-col flex-shrink-0 w-[280px] h-full max-h-full pb-2 group/column">
      <div className="bg-[#101204] border border-[#ffffff10] rounded-xl flex flex-col h-full max-h-full shadow-lg overflow-hidden">
        
        {/* Header */}
        <div className="p-3 flex items-center justify-between cursor-grab active:cursor-grabbing border-b border-[#ffffff05] flex-shrink-0 bg-[#101204]">
          <div className="flex items-center gap-2 overflow-hidden">
             <h3 className="font-bold text-gray-200 text-sm px-1 truncate">{column.title}</h3>
             <span className="text-[10px] font-mono text-gray-500 bg-[#ffffff0a] px-2 py-0.5 rounded-full">
               {column.cards.length}
             </span>
          </div>
          
          {/* Botão Excluir Coluna (Só aparece no Hover da Coluna) */}
          <button 
            onClick={handleDeleteColumn}
            className="text-gray-600 hover:text-red-400 opacity-0 group-hover/column:opacity-100 transition-opacity px-2"
            title="Excluir Lista"
          >
            ✕
          </button>
        </div>

        {/* Zona de Drop */}
        <div 
          ref={setNodeRef}
          className="flex-1 flex-grow overflow-y-auto px-2 py-2 min-h-[100px] scrollbar-thin scrollbar-thumb-[#2C2C2C] scrollbar-track-transparent transition-colors duration-200"
        >
          <SortableContext items={cardsIds} strategy={verticalListSortingStrategy}>
            <div className="flex flex-col gap-2 min-h-full"> 
              {column.cards.map((card) => (
                <Card 
                    key={card.id} 
                    card={card} 
                    onClick={onCardClick}
                    onDelete={onDeleteCard}
                    onEdit={onEditCard}
                />
              ))}
              <div className="h-4 w-full flex-shrink-0" />
            </div>
          </SortableContext>
        </div>

        {/* Footer */}
        <div className="p-2 border-t border-[#ffffff05] flex-shrink-0 bg-[#101204]">
            {isCreating ? (
                <div className="bg-[#1E1E1E] rounded-lg p-2 animate-in fade-in duration-200 border border-[#7E57C2]">
                    <textarea
                        autoFocus
                        placeholder="Título do cartão..."
                        className="w-full bg-transparent text-sm text-gray-200 placeholder-gray-500 resize-none outline-none mb-2"
                        rows={2}
                        value={newCardTitle}
                        onChange={(e) => setNewCardTitle(e.target.value)}
                        onKeyDown={handleKeyDown}
                    />
                    <div className="flex items-center gap-2">
                        <button 
                            onClick={handleSubmit}
                            className="bg-[#7E57C2] hover:bg-[#6846a8] text-white font-medium text-xs px-3 py-1.5 rounded transition-colors"
                        >
                            Adicionar
                        </button>
                        <button 
                            onClick={() => setIsCreating(false)}
                            className="text-gray-400 hover:text-gray-200 p-1.5 rounded hover:bg-[#ffffff10]"
                        >
                            ✕
                        </button>
                    </div>
                </div>
            ) : (
                <button
                    onClick={() => setIsCreating(true)}
                    className="w-full flex items-center gap-2 text-gray-400 hover:text-gray-200 hover:bg-[#ffffff0a] p-2 rounded-lg transition-colors text-sm text-left group"
                >
                    <span className="text-lg leading-none font-light group-hover:scale-110 transition-transform text-[#7E57C2]">+</span>
                    Adicionar cartão
                </button>
            )}
        </div>
      </div>
    </div>
  );
};

export default Column;