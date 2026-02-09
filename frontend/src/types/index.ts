// src/types/index.ts

export type UserRole = 'ADMIN' | 'MEMBER';
export type AuditAction = 'CREATE' | 'UPDATE' | 'DELETE' | 'MOVE';
export type EntityType = 'BOARD' | 'COLUMN' | 'CARD';

export interface ChecklistItem {
  id?: string;
  text: string;
  isChecked: boolean;
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt?: Date;
}

export interface Board {
  id: string;
  title: string;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface Column {
  id: string;
  boardId: string;
  title: string;
  hexColor: string;
  orderIndex: number;
  createdAt?: Date;
}

export interface Card {
  id: string;
  columnId: string;
  title: string;
  description?: string;
  rankPosition: number; // LexoRank
  colorTheme?: string;
  checklist: ChecklistItem[];
  createdBy?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface ChatMessage {
  id: string;
  boardId: string;
  userId: string;
  content: string;
  isPinned: boolean;
  createdAt: Date;
  user?: {
    name: string;
    role: UserRole;
  };
}

// NOVA INTERFACE ADICIONADA:
// Estende a Column original para incluir a lista de Cards, necessária para o Kanban
export interface ColumnWithCards extends Column {
  cards: Card[];
}

// ... (mantenha os tipos anteriores: User, Card, Column, etc)

export interface ColumnWithCards extends Column {
  cards: Card[];
}

// ... (mantenha os tipos anteriores)

export interface ChatUser {
  id: string;
  name: string;
  role: string;
}

export interface ChatMessage {
  id: string;
  content: string;
  createdAt: string; // Vem como string ISO do JSON
  isPinned: boolean;
  user: ChatUser; // Objeto aninhado
  boardId?: string;
}