import React from 'react';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { useDroppable } from '@dnd-kit/core';
// CORREÇÃO: 'import type' aqui também
import type { ColumnWithCards, Card as CardType } from '../../types';
import  Card  from './Card';

interface ColumnProps {
  column: ColumnWithCards;
  onCardClick?: (card: CardType) => void;
}

export const Column: React.FC<ColumnProps> = ({ column, onCardClick }) => {
  const { setNodeRef } = useDroppable({
    id: column.id,
    data: {
      type: 'COLUMN',
      column,
    },
  });

  const cardsIds = React.useMemo(() => {
    return column.cards.map((card) => card.id);
  }, [column.cards]);

  return (
    <div className="flex flex-col flex-shrink-0 w-80 max-h-full">
      <div className="flex items-center justify-between mb-3 px-1">
        <div className="flex items-center gap-2">
            <h2 className="font-bold text-[#E0E0E0] text-sm tracking-wide">{column.title}</h2>
            <span className="bg-[#2C2C2C] text-xs font-medium text-gray-400 px-2 py-0.5 rounded-full min-w-[20px] text-center border border-[#333]">
              {column.cards.length}
            </span>
        </div>
      </div>

      <div
        ref={setNodeRef}
        className="bg-[#1A1A1A] rounded-xl p-3 flex-1 overflow-y-auto min-h-[150px] border border-[#262626] shadow-inner scrollbar-thin scrollbar-thumb-[#333] scrollbar-track-transparent"
      >
        <SortableContext items={cardsIds} strategy={verticalListSortingStrategy}>
          <div className="flex flex-col gap-3">
            {column.cards.map((card) => (
              <Card 
                key={card.id} 
                card={card} 
                onClick={onCardClick} 
              />
            ))}
            
            {column.cards.length === 0 && (
                <div className="h-24 border-2 border-dashed border-[#2C2C2C] rounded-lg flex items-center justify-center text-gray-600 text-xs italic">
                    Coluna vazia
                </div>
            )}
          </div>
        </SortableContext>
      </div>
    </div>
  );
};