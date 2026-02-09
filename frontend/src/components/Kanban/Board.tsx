import React, { useState, useCallback } from 'react';

import { 
  DndContext, 
  DragOverlay, 
  closestCenter, 
  KeyboardSensor, 
  PointerSensor, 
  useSensor, 
  useSensors, 
  pointerWithin,
  defaultDropAnimationSideEffects,
  // DropAnimation e Eventos removidos daqui pois são Tipos
} from '@dnd-kit/core';

// IMPORTS DE TIPOS SEPARADOS (Correção do Erro)
import type { 
  DragEndEvent, 
  DragStartEvent, 
  DragOverEvent,
  CollisionDetection, 
  DropAnimation 
} from '@dnd-kit/core';

import { arrayMove, sortableKeyboardCoordinates } from '@dnd-kit/sortable';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

import { boardService } from '../../services/boardService';
import { useBoardSocket } from '../../hooks/useBoardSocket'; 

import { Column } from './Column';
import  Card  from './Card';
import type { Card as CardType } from '../../types';
import { api } from '../../services/api'; 

interface BoardProps {
  boardId: string;
}

export const Board: React.FC<BoardProps> = ({ boardId }) => {
  const queryClient = useQueryClient();
  const [activeCard, setActiveCard] = useState<CardType | null>(null);

  // --- ATIVAÇÃO DO TEMPO REAL ---
  useBoardSocket(boardId);

  // --- CONFIGURAÇÃO DE SENSORES ---
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 5 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );
  // --- INÍCIO DO CÓDIGO NOVO ---
  
 // Algoritmo V5: "Safety First" (Corrige bug de sair da tela e swap)
  const customCollisionDetection: CollisionDetection = useCallback((args) => {
    const pointerCollisions = pointerWithin(args);
    
    if (pointerCollisions.length === 0) {
      return [];
    }


    const geometricCollisions = closestCenter(args);

    
    const foundItem = geometricCollisions.find(
      (c) => c.data?.current?.type === 'CARD'
    );

    if (foundItem) {
      return geometricCollisions;
    }

   
    return pointerCollisions;
  }, []);
  // --- FIM DO CÓDIGO NOVO ---

  // --- QUERIES ---
  const { data: columns = [], isLoading } = useQuery({
    queryKey: ['columns', boardId],
    queryFn: () => boardService.getColumns(boardId),
    refetchOnWindowFocus: false,
  });

  // --- MUTATIONS ---
  
  // 1. Mover Card
  const moveCardMutation = useMutation({
    mutationFn: (vars: { cardId: string, columnId: string, rank: number }) => 
      boardService.moveCard(vars.cardId, vars.columnId, vars.rank),
    onError: (err) => {
      console.error("Erro ao mover card:", err);
      queryClient.invalidateQueries({ queryKey: ['columns', boardId] });
    }
  });

  // 2. Criar Coluna
  const createColumnMutation = useMutation({
    mutationFn: async (title: string) => {
        const { data } = await api.post('/columns', { boardId, title });
        return data;
    },
    onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ['columns', boardId] });
    },
    onError: () => alert("Erro ao criar coluna.")
  });

  // --- HANDLERS ---

  const handleAddColumn = () => {
    const title = window.prompt("Nome da nova coluna:");
    if (title && title.trim().length > 0) {
        createColumnMutation.mutate(title);
    }
  };

  const handleDragStart = (event: DragStartEvent) => {
    if (event.active.data.current?.type === 'CARD') {
      setActiveCard(event.active.data.current.card);
    }
  };

  const handleDragOver = (event: DragOverEvent) => {
    const { active, over } = event;
    if (!over) return;
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveCard(null);

    if (!over) {
      setActiveCard(null); // Limpa o card visual
      return; 
    }

    const activeId = active.id as string;
    const overId = over.id as string;

    const sourceColumn = columns.find(col => col.cards.some(c => c.id === activeId));
    
    let destColumn = columns.find(col => col.cards.some(c => c.id === overId));
    
    if (!destColumn) {
        destColumn = columns.find(col => col.id === overId);
    }

    if (!sourceColumn || !destColumn) return;

    const sourceCards = [...sourceColumn.cards];
    const destCards = sourceColumn.id === destColumn.id ? sourceCards : [...destColumn.cards];
    const activeCardData = sourceCards.find(c => c.id === activeId)!;
    
    if (sourceColumn.id !== destColumn.id) {
        const sourceIndex = sourceCards.findIndex(c => c.id === activeId);
        sourceCards.splice(sourceIndex, 1);
    }

    let newIndex: number;
    
    if (over.data.current?.type === 'COLUMN') {
        newIndex = destCards.length;
    } else {
        const overIndex = destCards.findIndex(c => c.id === overId);
        
        if (sourceColumn.id === destColumn.id) {
             newIndex = overIndex;
        } else {
             const isBelowOverItem = over && active.rect.current.translated && active.rect.current.translated.top > over.rect.top + over.rect.height;
             const modifier = isBelowOverItem ? 1 : 0;
             newIndex = overIndex >= 0 ? overIndex + modifier : destCards.length;
        }
    }

    let finalDestCards = [...destCards];
    
    if (sourceColumn.id === destColumn.id) {
        finalDestCards = arrayMove(finalDestCards, finalDestCards.findIndex(c => c.id === activeId), newIndex);
    } else {
        finalDestCards.splice(newIndex, 0, activeCardData);
    }

    let newRank: number;
    
    const prevCard = finalDestCards[newIndex - 1];
    const nextCard = finalDestCards[newIndex + 1];

    if (finalDestCards.length <= 1) {
        newRank = 1000;
    } else if (!prevCard) {
        newRank = nextCard ? nextCard.rankPosition / 2 : 1000;
    } else if (!nextCard) {
        newRank = prevCard.rankPosition + 1000;
    } else {
        newRank = (prevCard.rankPosition + nextCard.rankPosition) / 2;
    }

    if (isNaN(newRank)) newRank = 1000;

    const newColumns = columns.map(col => {
        if (col.id === sourceColumn.id) {
            return { ...col, cards: sourceCards.filter(c => c.id !== activeId) };
        }
        if (col.id === destColumn!.id) {
             if (sourceColumn.id === destColumn!.id) {
                 const updatedCards = finalDestCards.map(c => 
                    c.id === activeId ? { ...c, rankPosition: newRank } : c
                 );
                 return { ...col, cards: updatedCards };
             } else {
                 const updatedCards = finalDestCards.map(c => 
                    c.id === activeId ? { ...c, rankPosition: newRank, columnId: destColumn!.id } : c
                 );
                 return { ...col, cards: updatedCards };
             }
        }
        return col;
    });

    queryClient.setQueryData(['columns', boardId], newColumns);

    moveCardMutation.mutate({
        cardId: activeId,
        columnId: destColumn!.id,
        rank: newRank
    });
  };

  const dropAnimation: DropAnimation = {
    sideEffects: defaultDropAnimationSideEffects({
      styles: {
        active: { opacity: '0.5' },
      },
    }),
  };

  if (isLoading) {
      return (
        <div className="flex items-center justify-center h-full text-lignum-text-primary">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-white"></div>
        </div>
      );
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={customCollisionDetection}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragEnd={handleDragEnd}
    >
      <div className="h-full w-full flex gap-4 overflow-x-auto p-6 pb-4 items-start">
        {columns.map((column) => (
          <Column key={column.id} column={column} />
        ))}
        
        <button 
            onClick={handleAddColumn}
            className="flex-shrink-0 w-80 h-12 bg-transparent border border-gray-700 rounded-xl flex items-center justify-center text-gray-500 hover:text-lignum-text-primary hover:bg-lignum-card transition-colors cursor-pointer border-dashed outline-none focus:ring-2 focus:ring-lignum-accent-blue"
        >
            {createColumnMutation.isPending ? 'Criando...' : '+ Adicionar Coluna'}
        </button>
      </div>

      <DragOverlay dropAnimation={dropAnimation}>
        {activeCard ? <Card card={activeCard} /> : null}
      </DragOverlay>
    </DndContext>
  );
};