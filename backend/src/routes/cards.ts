import { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { runTransaction } from '../database/connection';
import { getIO } from '../lib/socket';

const createCardBodySchema = z.object({
  columnId: z.string().uuid(),
  title: z.string().min(1, "O título é obrigatório"),
  description: z.string().optional(),
});

const moveCardParamsSchema = z.object({
  cardId: z.string().uuid(),
});

const moveCardBodySchema = z.object({
  newColumnId: z.string().uuid(),
  newRankPosition: z.number(), 
});

const updateCardParamsSchema = z.object({
  cardId: z.string().uuid(),
});

const updateCardBodySchema = z.object({
  title: z.string().min(1).optional(),
  description: z.string().optional(),
  // Removido colorTheme para evitar erro de coluna inexistente
});

const deleteCardParamsSchema = z.object({
  cardId: z.string().uuid(),
});

const cardsRoutes: FastifyPluginAsync = async (app) => {

  // --- CRIAR CARD ---
  app.post('/', { onRequest: [app.authenticate] }, async (request, reply) => {
    const body = createCardBodySchema.parse(request.body);

    try {
      const userId = request.user.id;

      const result = await runTransaction(async (client) => {
        const colRes = await client.query('SELECT board_id FROM columns WHERE id = $1', [body.columnId]);
        if (colRes.rowCount === 0) throw new Error('Column not found');
        const boardId = colRes.rows[0].board_id;

        const rankRes = await client.query('SELECT MAX(rank_position) as max_rank FROM cards WHERE column_id = $1', [body.columnId]);
        const currentMax = rankRes.rows[0].max_rank || 0;
        const newRank = currentMax + 1000;

        // CORREÇÃO: Removido 'priority' e 'hex_color' que não existem no seu banco
        const insertSql = `
          INSERT INTO cards (column_id, title, description, rank_position, created_by)
          VALUES ($1, $2, $3, $4, $5)
          RETURNING id, column_id as "columnId", title, description, rank_position as "rankPosition";
        `;
        
        const cardRes = await client.query(insertSql, [body.columnId, body.title, body.description || '', newRank, userId]);

        // Injetamos valores padrão no objeto de retorno para o Frontend não quebrar
        const newCard = {
            ...cardRes.rows[0],
            priority: 'Média',
            hexColor: '#2C2C2C'
        };

        return { card: newCard, boardId };
      }, userId);

      getIO().to(result.boardId).emit('card_created', result.card);
      return reply.code(201).send(result.card);

    } catch (error: any) {
      request.log.error(error);
      if (error.message === 'Column not found') return reply.code(400).send({ error: 'Coluna não encontrada.' });
      return reply.code(500).send({ error: 'Erro ao criar card.' });
    }
  });

  // --- MOVER CARD ---
  app.patch('/:cardId/move', { onRequest: [app.authenticate] }, async (request, reply) => {
    const params = moveCardParamsSchema.parse(request.params);
    const body = moveCardBodySchema.parse(request.body);

    try {
      const userId = request.user.id;

      const result = await runTransaction(async (client) => {
        const colRes = await client.query('SELECT board_id FROM columns WHERE id = $1', [body.newColumnId]);
        if (colRes.rowCount === 0) throw new Error('Column not found');
        const boardId = colRes.rows[0].board_id;

        // CORREÇÃO: Removido 'priority' e 'hex_color' do RETURNING
        const updateSql = `
          UPDATE cards 
          SET column_id = $1, rank_position = $2, updated_at = NOW()
          WHERE id = $3
          RETURNING id, column_id as "columnId", title, description, rank_position as "rankPosition";
        `;
        const cardRes = await client.query(updateSql, [body.newColumnId, body.newRankPosition, params.cardId]);
        if (cardRes.rowCount === 0) throw new Error('Card not found');

        const movedCard = {
            ...cardRes.rows[0],
            priority: 'Média',
            hexColor: '#2C2C2C'
        };

        return { card: movedCard, boardId };
      }, userId);

      getIO().to(result.boardId).emit('card_moved', {
        cardId: params.cardId,
        newColumnId: body.newColumnId,
        newRankPosition: body.newRankPosition,
        actorId: userId
      });
      
      return reply.code(200).send(result.card);

    } catch (error: any) {
      request.log.error(error);
      if (error.message === 'Card not found') return reply.code(404).send({ error: 'Card não encontrado.' });
      return reply.code(500).send({ error: 'Erro ao mover card.' });
    }
  });

  // --- EDITAR CARD (PUT) ---
  app.put('/:cardId', { onRequest: [app.authenticate] }, async (request, reply) => {
    const params = updateCardParamsSchema.parse(request.params);
    const body = updateCardBodySchema.parse(request.body);

    try {
      const userId = request.user.id;

      const result = await runTransaction(async (client) => {
        const findSql = `
            SELECT c.board_id 
            FROM cards k 
            JOIN columns c ON k.column_id = c.id 
            WHERE k.id = $1
        `;
        const findRes = await client.query(findSql, [params.cardId]);
        
        if (findRes.rowCount === 0) throw new Error('Card not found');
        const boardId = findRes.rows[0].board_id;

        // CORREÇÃO: Removido 'hex_color' do UPDATE e RETURNING
        const updateSql = `
          UPDATE cards 
          SET 
            title = COALESCE($1, title),
            description = COALESCE($2, description),
            updated_at = NOW()
          WHERE id = $3
          RETURNING 
            id, column_id as "columnId", title, description, 
            rank_position as "rankPosition";
        `;

        const cardRes = await client.query(updateSql, [
            body.title ?? null, 
            body.description ?? null, 
            params.cardId
        ]);

        const updatedCard = {
            ...cardRes.rows[0],
            priority: 'Média', 
            hexColor: '#2C2C2C'
        };

        return { card: updatedCard, boardId };
      }, userId);

      getIO().to(result.boardId).emit('card_updated', result.card);

      return reply.code(200).send(result.card);

    } catch (error: any) {
      request.log.error(error);
      if (error.message === 'Card not found') return reply.code(404).send({ error: 'Card não encontrado.' });
      return reply.code(500).send({ error: 'Erro ao atualizar card.' });
    }
  });

  // --- DELETE ---
  app.delete('/:cardId', { onRequest: [app.authenticate] }, async (request, reply) => {
    const params = deleteCardParamsSchema.parse(request.params);
    try {
      const userId = request.user.id;
      const result = await runTransaction(async (client) => {
        const findSql = `
            SELECT c.board_id 
            FROM cards k 
            JOIN columns c ON k.column_id = c.id 
            WHERE k.id = $1
        `;
        const findRes = await client.query(findSql, [params.cardId]);
        if (findRes.rowCount === 0) throw new Error('Card not found');
        const boardId = findRes.rows[0].board_id;

        await client.query('DELETE FROM cards WHERE id = $1', [params.cardId]);
        return { boardId };
      }, userId);

      getIO().to(result.boardId).emit('card_deleted', { cardId: params.cardId });
      return reply.code(204).send();
    } catch (error: any) {
      request.log.error(error);
      if (error.message === 'Card not found') return reply.code(404).send({ error: 'Card não encontrado.' });
      return reply.code(500).send({ error: 'Erro ao deletar card.' });
    }
  });
};

export default cardsRoutes;