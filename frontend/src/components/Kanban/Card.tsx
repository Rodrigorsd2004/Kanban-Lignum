import React from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

// Definição da Interface do Card
interface CardData {
  id: string;
  title: string;
  description?: string;
  priority?: string;
  hexColor?: string;
  columnId?: string;
  rankPosition?: number;
}

interface CardProps {
  card: CardData;
  onClick?: (card: CardData) => void;
  onDelete?: (cardId: string) => void; // Novo
  onEdit?: (cardId: string, newTitle: string) => void; // Novo
}

const Card: React.FC<CardProps> = ({ card, onClick, onDelete, onEdit }) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: card.id,
    data: {
      type: 'CARD',
      card,
    },
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.3 : 1,
  };

  const handleDelete = (e: React.MouseEvent) => {
    e.stopPropagation(); // Impede abrir o modal ao clicar na lixeira
    if (confirm('Tem certeza que deseja excluir este cartão?')) {
        onDelete?.(card.id);
    }
  };

  const handleEdit = (e: React.MouseEvent) => {
    e.stopPropagation();
    const newTitle = prompt('Editar título do cartão:', card.title);
    if (newTitle && newTitle.trim() !== card.title) {
        onEdit?.(card.id, newTitle);
    }
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      onClick={() => onClick?.(card)}
      className={`
        group relative 
        bg-[#2C2C2C] 
        p-3
        rounded-lg 
        cursor-grab 
        active:cursor-grabbing
        hover:ring-2 hover:ring-[#7E57C2] 
        shadow-sm hover:shadow-md
        transition-all duration-200
        touch-none
        ${isDragging ? 'z-50 ring-2 ring-[#7E57C2]' : ''}
      `}
    >
      {/* Botões de Ação (Só aparecem no Hover) */}
      <div className="absolute top-2 right-2 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
        <button 
            onClick={handleEdit}
            className="p-1 text-gray-400 hover:text-white hover:bg-[#ffffff20] rounded"
            title="Editar"
        >
            ✎
        </button>
        <button 
            onClick={handleDelete}
            className="p-1 text-gray-400 hover:text-red-400 hover:bg-[#ffffff20] rounded"
            title="Excluir"
        >
            ✕
        </button>
      </div>

      {/* Conteúdo do Card */}
      <div className="flex flex-col gap-2">
        <h4 className="text-gray-100 font-medium text-sm leading-snug break-words pr-6">
          {card.title}
        </h4>
        
        {/* Tags / Infos Extras */}
        {(card.hexColor || card.id) && (
           <div className="flex items-center gap-2 mt-1">
             {card.hexColor && (
                <div 
                    className="w-2 h-2 rounded-full" 
                    style={{ backgroundColor: card.hexColor }}
                />
             )}
             <span className="text-[10px] text-gray-600 font-mono">
                #{card.id.slice(0, 4)}
             </span>
           </div>
        )}
      </div>
    </div>
  );
};

export default Card;