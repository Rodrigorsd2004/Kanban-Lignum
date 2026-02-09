import { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { runTransaction } from '../database/connection';

const columnsRoutes: FastifyPluginAsync = async (app) => {
  // LISTAR COLUNAS (E SEUS CARDS)
  // Agora aceita query param ?boardId=...
  app.get('/', { onRequest: [app.authenticate] }, async (request, reply) => {
    const querySchema = z.object({
        boardId: z.string().uuid().optional()
    });
    const { boardId } = querySchema.parse(request.query);
    const userId = request.user.id;

    const result = await runTransaction(async (client) => {
        // Se não passar boardId, tenta pegar o primeiro board existente
        let targetBoardId = boardId;
        if (!targetBoardId) {
            const boardRes = await client.query('SELECT id FROM boards LIMIT 1');
            if (boardRes.rowCount === 0) return []; // Nenhum board existe
            targetBoardId = boardRes.rows[0].id;
        }

        // Busca Colunas
        const columnsRes = await client.query(
            'SELECT * FROM columns WHERE board_id = $1 ORDER BY "order" ASC', 
            [targetBoardId]
        );
        const columns = columnsRes.rows;

        // Busca Cards para essas colunas
        const cardsRes = await client.query(
            'SELECT id, column_id as "columnId", title, description, rank_position as "rankPosition", priority, hex_color as "hexColor" FROM cards WHERE column_id = ANY($1) ORDER BY rank_position ASC',
            [columns.map(c => c.id)]
        );
        const cards = cardsRes.rows;

        // Monta a estrutura aninhada (Colunas -> Cards)
        return columns.map(col => ({
            ...col,
            cards: cards.filter(c => c.columnId === col.id)
        }));
    }, userId);

    return result;
  });

  // CRIAR COLUNA
  app.post('/', { onRequest: [app.authenticate] }, async (request, reply) => {
    const bodySchema = z.object({
        title: z.string().min(1),
        boardId: z.string().uuid()
    });
    const body = bodySchema.parse(request.body);
    const userId = request.user.id;

    const result = await runTransaction(async (client) => {
        // Pega a maior ordem atual para colocar no final
        const orderRes = await client.query('SELECT MAX("order") as max_order FROM columns WHERE board_id = $1', [body.boardId]);
        const newOrder = (orderRes.rows[0].max_order || 0) + 1;

        const insert = `
            INSERT INTO columns (board_id, title, "order", created_by)
            VALUES ($1, $2, $3, $4)
            RETURNING *, id as id; 
        `;
        const res = await client.query(insert, [body.boardId, body.title, newOrder, userId]);
        return { ...res.rows[0], cards: [] };
    }, userId);

    return reply.code(201).send(result);
  });

  // DELETAR COLUNA
  app.delete('/:columnId', { onRequest: [app.authenticate] }, async (request, reply) => {
     const params = z.object({ columnId: z.string().uuid() }).parse(request.params);
     const userId = request.user.id;
     await runTransaction(async (client) => {
         // Cards são deletados via CASCADE no banco (se configurado) ou manualmente
         await client.query('DELETE FROM cards WHERE column_id = $1', [params.columnId]);
         await client.query('DELETE FROM columns WHERE id = $1', [params.columnId]);
     }, userId);
     return reply.code(204).send();
  });
};

export default columnsRoutes;