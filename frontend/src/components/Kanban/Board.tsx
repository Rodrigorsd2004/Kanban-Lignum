import React, { useState, useCallback, useEffect } from 'react';
import { 
  DndContext, 
  DragOverlay, 
  closestCenter, 
  pointerWithin, 
  useSensor,
  useSensors,
  PointerSensor,
  KeyboardSensor
} from '@dnd-kit/core';

import type { 
  CollisionDetection, 
  DragEndEvent, 
  DragStartEvent 
} from '@dnd-kit/core';

import { arrayMove, sortableKeyboardCoordinates } from '@dnd-kit/sortable';
import Column from './Column'; 
import Card from './Card'; 
import type { ColumnWithCards, Card as CardType } from '../../types';
import { api } from '../../services/api';

export const Board: React.FC = () => {
  // --- ESTADO GLOBAL ---
  const [columns, setColumns] = useState<ColumnWithCards[]>([]);
  const [activeCard, setActiveCard] = useState<CardType | null>(null);
  const [activeColumn, setActiveColumn] = useState<ColumnWithCards | null>(null);
  const [currentBoardId, setCurrentBoardId] = useState<string | null>(null);

  // --- SENSORES ---
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 5, 
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  // --- CARREGAMENTO DE DADOS (LÓGICA DE BOARD ÚNICO) ---
  const fetchBoardData = useCallback(async () => {
      try {
          // 1. Se já temos um ID, buscamos as colunas dele
          let url = '/columns';
          if (currentBoardId) {
             url += `?boardId=${currentBoardId}`;
          }

          const response = await api.get(url);
          
          if (response.data && response.data.length > 0) {
              setColumns(response.data);
              // Se descobrimos o boardId pelas colunas, salvamos
              if (!currentBoardId) setCurrentBoardId(response.data[0].board_id);
          } else {
              // 2. Se não veio nada, verificamos se existe ALGUM board no sistema
              if (!currentBoardId) {
                  const boardsRes = await api.get('/boards');
                  if (boardsRes.data.length > 0) {
                      // Usa o primeiro board que encontrar
                      setCurrentBoardId(boardsRes.data[0].id);
                      // Recarrega as colunas desse board
                      const colRes = await api.get(`/columns?boardId=${boardsRes.data[0].id}`);
                      setColumns(colRes.data);
                  } else {
                      // 3. Caso extremo: Sistema vazio. Cria o primeiro board.
                      console.log("Nenhum board encontrado. Criando padrão...");
                      const newBoard = await api.post('/boards', { title: 'Meu Quadro' });
                      setCurrentBoardId(newBoard.data.id);
                  }
              }
          }
      } catch (error) {
          console.error("Erro ao carregar board:", error);
      }
  }, [currentBoardId]);

  useEffect(() => {
    fetchBoardData();
  }, [fetchBoardData]); 

  // --- COLISÃO ---
  const customCollisionDetection: CollisionDetection = useCallback((args) => {
    const pointerCollisions = pointerWithin(args);
    if (pointerCollisions.length === 0) return [];

    const geometricCollisions = closestCenter(args);
    const foundItem = geometricCollisions.find((c) => c.data?.current?.type === 'CARD');
    if (foundItem) return geometricCollisions;

    return pointerCollisions;
  }, []);

  // --- HANDLERS DND ---
  const handleDragStart = (event: DragStartEvent) => {
    if (event.active.data.current?.type === 'COLUMN') {
      setActiveColumn(event.active.data.current.column);
      return;
    }
    if (event.active.data.current?.type === 'CARD') {
      setActiveCard(event.active.data.current.card);
    }
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveCard(null);
    setActiveColumn(null);

    if (!over) return;
    if (active.id === over.id) return;

    const activeId = active.id;
    const overId = over.id;

    const sourceColumn = columns.find(col => col.cards.some(c => c.id === activeId));
    let destColumn = columns.find(col => col.cards.some(c => c.id === overId));
    
    if (!destColumn) {
      destColumn = columns.find(col => col.id === overId);
    }

    if (!sourceColumn || !destColumn) return;

    const sourceIndex = sourceColumn.cards.findIndex(c => c.id === activeId);
    const overIndex = destColumn.cards.findIndex(c => c.id === overId);
    
    if (sourceColumn.id === destColumn.id && sourceIndex === overIndex) return;

    // Update Otimista
    setColumns(prevColumns => {
        const newColumns = prevColumns.map(col => ({
            ...col,
            cards: [...col.cards] 
        }));
        const sCol = newColumns.find(c => c.id === sourceColumn.id)!;
        const dCol = newColumns.find(c => c.id === destColumn!.id)!;
        const cardToMove = sCol.cards[sourceIndex];

        sCol.cards.splice(sourceIndex, 1);

        let newIndex;
        if (over.data.current?.type === 'COLUMN') {
            newIndex = dCol.cards.length;
        } else {
            const isBelowOverItem = over && active.rect.current.translated && 
                active.rect.current.translated.top > over.rect.top + over.rect.height;
            const modifier = isBelowOverItem ? 1 : 0;
            newIndex = overIndex >= 0 ? overIndex + modifier : dCol.cards.length;
        }
        
        dCol.cards.splice(newIndex, 0, { ...cardToMove, columnId: dCol.id });
        return newColumns;
    });

    // API Call
    try {
        await api.patch(`/cards/${activeId}/move`, {
            newColumnId: destColumn.id,
            newRankPosition: 1000 // Simplificado
        });
    } catch (error) {
        console.error("Erro ao mover card", error);
        fetchBoardData(); // Reverte em erro
    }
  };

  // --- ACTIONS ---

  const handleCreateCard = async (columnId: string, title: string) => {
    const tempId = Math.random().toString(36).substr(2, 9);
    const newCard: CardType = {
        id: tempId,
        title,
        columnId,
        description: '',
        priority: 'Média',
        rankPosition: 0 
    };

    setColumns(prev => prev.map(col => {
        if (col.id === columnId) {
            return { ...col, cards: [...col.cards, newCard] };
        }
        return col;
    }));

    try {
        const response = await api.post('/cards', { columnId, title });
        setColumns(prev => prev.map(col => {
            if (col.id === columnId) {
                return { 
                    ...col, 
                    cards: col.cards.map(c => c.id === tempId ? response.data : c) 
                };
            }
            return col;
        }));
    } catch (error) {
        console.error("Erro ao criar card", error);
        fetchBoardData();
    }
  };

  const handleCreateColumn = async () => {
    const title = prompt("Nome da nova coluna:");
    if (!title) return;

    if (!currentBoardId) {
        alert("Aguarde o carregamento do quadro...");
        return;
    }

    try {
        const response = await api.post('/columns', { title, boardId: currentBoardId });
        setColumns(prev => [...prev, response.data]);
    } catch (error) {
        console.error("Erro ao criar coluna", error);
    }
  };

  const handleDeleteColumn = async (columnId: string) => {
      setColumns(prev => prev.filter(col => col.id !== columnId));
      try {
          await api.delete(`/columns/${columnId}`);
      } catch (error) {
          console.error("Erro ao deletar coluna", error);
          fetchBoardData();
      }
  }

  const handleDeleteCard = async (cardId: string) => {
      setColumns(prev => prev.map(col => ({
          ...col,
          cards: col.cards.filter(c => c.id !== cardId)
      })));

      try {
          await api.delete(`/cards/${cardId}`);
      } catch (error) {
          console.error("Erro ao deletar card", error);
          fetchBoardData();
      }
  }

  const handleEditCard = async (cardId: string, newTitle: string) => {
      setColumns(prev => prev.map(col => ({
          ...col,
          cards: col.cards.map(c => c.id === cardId ? { ...c, title: newTitle } : c)
      })));

      try {
          await api.put(`/cards/${cardId}`, { title: newTitle });
      } catch (error) {
          console.error("Erro ao editar card", error);
          fetchBoardData();
      }
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={customCollisionDetection}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
    >
      <div className="flex h-full w-full overflow-x-auto overflow-y-hidden px-6 pb-4 pt-10 gap-6 scrollbar-thin scrollbar-thumb-gray-700">
        {columns.map((col) => (
          <Column 
            key={col.id} 
            column={col} 
            onCreateCard={handleCreateCard}
            onDeleteColumn={handleDeleteColumn}
            onDeleteCard={handleDeleteCard}
            onEditCard={handleEditCard}
          />
        ))}

        <button
            onClick={handleCreateColumn}
            className="
                min-w-[280px] h-[50px] flex-shrink-0
                bg-[#ffffff0a] hover:bg-[#ffffff14] 
                rounded-xl 
                flex items-center gap-2 px-4 
                text-gray-400 hover:text-white 
                transition-colors duration-200
                border border-transparent hover:border-[#ffffff20]
            "
        >
            <span className="text-xl">+</span>
            <span className="font-medium">Adicionar outra lista</span>
        </button>
      </div>

      <DragOverlay>
        {activeCard ? <Card card={activeCard} /> : null}
      </DragOverlay>
    </DndContext>
  );
};