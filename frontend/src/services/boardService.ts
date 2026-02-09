import { api } from './api';
import type { ColumnWithCards, Card } from '../types';

export const boardService = {
  getColumns: async (boardId: string): Promise<ColumnWithCards[]> => {
    const { data } = await api.get<ColumnWithCards[]>(`/columns/${boardId}`);
    return data;
  },

  moveCard: async (
    cardId: string, 
    newColumnId: string, 
    newRankPosition: number
  ): Promise<void> => {
    await api.patch(`/cards/${cardId}/move`, {
      newColumnId,
      newRankPosition
    });
  },

  createCard: async (columnId: string, title: string): Promise<Card> => {
    const { data } = await api.post<Card>('/cards', {
      columnId,
      title
    });
    return data;
  },

  // --- NOVOS MÉTODOS ---

  updateCard: async (cardId: string, data: { title?: string; description?: string }): Promise<Card> => {
    const { data: updatedCard } = await api.put<Card>(`/cards/${cardId}`, data);
    return updatedCard;
  },

  deleteCard: async (cardId: string): Promise<void> => {
    await api.delete(`/cards/${cardId}`);
  }
};