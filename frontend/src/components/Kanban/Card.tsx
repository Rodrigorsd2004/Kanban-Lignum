import React from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

// Definição da Interface do Card (ajuste conforme seu schema se tiver mais campos)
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
}

const Card: React.FC<CardProps> = ({ card, onClick }) => {
  // Hook do dnd-kit para tornar o elemento arrastável
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: card.id,
    // --- O FIX CRÍTICO ESTÁ AQUI ---
    // Injetamos os metadados para que o customCollisionDetection do Board
    // saiba que isto é um CARD e não uma Coluna.
    data: {
      type: 'CARD',
      card,
    },
    // -------------------------------
  });

  // Estilos dinâmicos para o drag & drop
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.3 : 1, // Fica meio transparente ao arrastar
  };

  // Cores dinâmicas ou padrão
  const priorityColor = card.hexColor || '#2C2C2C'; 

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
        p-4 
        rounded-lg 
        cursor-grab 
        active:cursor-grabbing
        hover:ring-2 hover:ring-[#7E57C2] 
        shadow-sm hover:shadow-md
        transition-all duration-200
        touch-none /* Importante para dispositivos touch/mobile */
        ${isDragging ? 'z-50 ring-2 ring-[#7E57C2]' : ''}
      `}
    >
      {/* Cabeçalho do Card: Título e Indicador de Cor */}
      <div className="flex justify-between items-start gap-2 mb-2">
        <h4 className="text-gray-100 font-medium text-sm leading-snug break-words w-full">
          {card.title}
        </h4>
        
        {/* Indicador visual de prioridade/cor */}
        {card.hexColor && (
           <div 
             className="w-2 h-2 rounded-full mt-1.5 flex-shrink-0" 
             style={{ backgroundColor: card.hexColor }}
           />
        )}
      </div>

      {/* ID Visual (Opcional - útil para debug como visto nos prints) */}
      <div className="flex items-center justify-between mt-3">
         <span className="text-[10px] text-gray-500 font-mono bg-[#1E1E1E] px-1.5 py-0.5 rounded">
            #{card.id.slice(0, 4)}
         </span>
         
         {/* Ícone de documento se houver descrição (simulado) */}
         {card.description && (
           <span className="text-gray-500 text-xs">
             📄
           </span>
         )}
      </div>
    </div>
  );
};

export default Card;